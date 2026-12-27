// Shared claim matching. Authenticated GitHub identity only; never trust a typed handle.
import { username, triageIssue, linkedIssue, validateChanges, validateProfile } from "./rules.mjs";

export function eligibleClaim(issue, owner, prCreatedAt) {
  const labels=(issue.labels || []).map(x=>typeof x==="string"?x:x.name);
  const created=Date.parse(issue.created_at), submitted=Date.parse(prCreatedAt);
  return !issue.pull_request && issue.state==="open" && Number.isSafeInteger(issue.number) &&
    username(issue.user?.login)===owner && issue.user?.type!=="Bot" &&
    labels.includes("portfolio") && labels.includes("beginner") &&
    !labels.includes("needs-info") && !labels.includes("duplicate") &&
    triageIssue(issue).label==="portfolio" &&
    Number.isFinite(created) && Number.isFinite(submitted) && created<=submitted;
}

export const closingMentions = body => (body || "").match(/\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)(?:\s*:\s*|\s+)(?:(?:[\w.-]+\/[\w.-]+)?#|https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/)/ig) || [];
export function matchClaim(pr, issues) {
  const owner=username(pr?.user?.login);
  if (!owner || pr.user?.type==="Bot") return {error:"Could not verify the PR author's identity."};
  const body=pr.body || "";
  const directives=closingMentions(body);
  const explicit=linkedIssue(body);
  // A malformed or conflicting explicit reference must not silently fall back.
  if (directives.length && (directives.length!==1 || !explicit))
    return {error:"Remove conflicting closing keywords, or use one standalone Closes #issue-number line."};
  const eligible=issues.filter(i=>eligibleClaim(i,owner,pr.created_at));
  if (explicit) {
    const found=eligible.find(i=>i.number===explicit);
    return found ? {issue:found, explicit:true} : {error:"The referenced issue is not your open, triaged claim created before this PR."};
  }
  if (eligible.length!==1) return {error:eligible.length ?
    "More than one open portfolio claim matches your account. Ask the instructor which claim to use, then add one Closes #issue-number line." :
    "No eligible open portfolio claim found. Open the portfolio issue and wait for Checker Buddy to prepare your folder before starting a PR."};
  return {issue:eligible[0],explicit:false};
}

export const completionMarker = number => `<!-- checker-buddy:completed-pr:${number} -->`;
export function isTrustedBuddy(comment) {
  return ["github-actions[bot]","devverse-checker-buddy[bot]"].includes(comment?.user?.login);
}
export function isCompletionComment(comment,number) {
  return isTrustedBuddy(comment) &&
    comment.body?.split(/\r?\n/,1)[0] === completionMarker(number);
}

export function isStudentMerge(pr, repo, sha) {
  const owner=username(pr?.user?.login);
  return !!owner && pr.user?.type!=="Bot" && pr.state==="closed" &&
    pr.merged===true && !!pr.merged_at && pr.merge_commit_sha===sha &&
    pr.base?.ref==="main" && pr.base?.repo?.full_name===repo &&
    !(pr.head?.repo?.full_name===repo && /^(starter|maintainer)\//.test(pr.head?.ref || ""));
}

// This function receives only PRs associated with verified main commits.
// It never writes a branch or a PR, and ignores missing/ambiguous/reopened claims.
export async function completeClaim({pr,repo,sha,api,verifyProfile,header=""}) {
  if (!isStudentMerge(pr,repo,sha)) return {state:"ignored"};
  const owner=username(pr.user.login);
  const changed=await api("GET",`pulls/${pr.number}/files?per_page=100`,undefined,true);
  if (changed.length!==pr.changed_files || validateChanges(changed,owner).length)
    return {state:"ignored",reason:"PR did not exclusively change its author's own allowed files."};
  const profile=await verifyProfile(sha,owner);
  if (!profile || validateProfile(profile,owner).length)
    return {state:"ignored",reason:"Merged portfolio is incomplete or invalid."};
  const issues=await api("GET",`issues?state=open&creator=${encodeURIComponent(owner)}&per_page=100`,undefined,true);
  const match=matchClaim(pr,issues);
  if (!match.issue) return {state:"ignored",reason:match.error};
  const number=match.issue.number;
  // Re-fetch before writing: a stale/closed/relabeled issue is not a claim.
  const current=await api("GET",`issues/${number}`);
  if (!eligibleClaim(current,owner,pr.created_at)) return {state:"ignored",reason:"Claim became ineligible."};
  const comments=await api("GET",`issues/${number}/comments?per_page=100`,undefined,true);
  // Never automatically close a claim an instructor reopened after our notification.
  if (comments.some(c=>isCompletionComment(c,pr.number))) return {state:"ignored",reason:"Completion already recorded."};
  const url=`https://github.com/${repo}/pull/${pr.number}`;
  await api("POST",`issues/${number}/comments`,{body:completionMarker(pr.number)+"\n"+header+
    `✅ Solved! Your completed portfolio [PR #${pr.number}](${url}) was merged into main. Checker Buddy is closing this claim as Completed. The live website updates after the Pages deployment succeeds.`});
  const fresh=await api("GET",`issues/${number}`);
  if (!eligibleClaim(fresh,owner,pr.created_at)) return {state:"ignored",reason:"Claim changed before closure."};
  const closed=await api("PATCH",`issues/${number}`,{state:"closed",state_reason:"completed"});
  if (closed.state!=="closed" || closed.state_reason!=="completed") throw Error("GitHub did not confirm Completed closure.");
  return {state:"completed",issue:number,pr:pr.number};
}
