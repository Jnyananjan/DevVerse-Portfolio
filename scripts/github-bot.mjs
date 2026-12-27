// Only run from a trusted committed branch. Never execute contributor code.
import { readFileSync, appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { files, maxFileBytes, validateProfile, validateChanges, triageIssue, linkedIssue, username } from "./rules.mjs";

function gh(...args) {
  return execFileSync("gh", args, { encoding:"utf8", maxBuffer:10 * 1024 * 1024 });
}
function api(endpoint, ...args) { return JSON.parse(gh("api",endpoint,...args)); }
function paged(endpoint) { return api(endpoint,"--paginate","--slurp").flat(); }
function comment(repo, number, marker, body) {
  const items = paged(`repos/${repo}/issues/${number}/comments?per_page=100`);
  const existing = items.find(item => item.user?.login === "github-actions[bot]" && item.body?.includes(marker));
  const message = marker + "\n" + body;
  if (existing) gh("api",`repos/${repo}/issues/comments/${existing.id}`,"--method","PATCH","-f","body="+message);
  else gh("api",`repos/${repo}/issues/${number}/comments`,"--method","POST","-f","body="+message);
}

const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,"utf8"));
const repo = process.env.GITHUB_REPOSITORY;
if (event.repository?.private !== false) {
  console.log("GitSensei disabled on private demo repositories.");
  process.exit(0);
}
if (process.argv[2] === "issue") {
  const issue = event.issue;
  const owner = username(issue?.user?.login);
  if (!owner) process.exit(0);
  const open = paged(`repos/${repo}/issues?state=open&creator=${encodeURIComponent(owner)}&per_page=100`);
  const duplicate = open.some(x => x.number < issue.number && !x.pull_request && /^\[Portfolio\]/i.test(x.title));
  const result = triageIssue(issue, duplicate);
  if (result.skip) process.exit(0);
  const labels = [
    ["portfolio","76D1AB","Student portfolio contribution"],
    ["beginner","C6E5FF","Suitable for first contributors"],
    ["needs-info","E4C331","Missing required issue details"],
    ["duplicate","CFD3D7","Existing portfolio issue already open"]
  ];
  for (const [name,color,description] of labels) {
    gh("label","create",name,"--color",color,"--description",description,"--force","--repo",repo);
  }
  const all = ["portfolio","beginner","needs-info","duplicate"];
  const wanted = result.label === "portfolio" ? ["portfolio","beginner"] : [result.label];
  // Do not remove labels an instructor added for other purposes.
  const remove = (issue.labels || []).map(x=>x.name).filter(x=>all.includes(x)&&!wanted.includes(x));
  for (const label of remove) gh("api",`repos/${repo}/issues/${issue.number}/labels/${label}`,"--method","DELETE");
  gh("issue","edit",String(issue.number),"--repo",repo,"--add-label",wanted.join(","));
  const extra = result.label === "portfolio"
    ? `\n\n[Open starter template](https://github.com/${repo}/tree/${process.env.GITHUB_SHA}/template). Follow the starter README. The avatar and GitHub link are automatic; change the visible text and project URLs.`
    : "";
  comment(repo, issue.number, "<!-- gitsensei:portfolio-issue -->", "**GitSensei**\n\n"+result.comment+extra);
} else if (process.argv[2] === "pr") {
  const pr = event.pull_request;
  const owner = username(pr?.user?.login);
  const changed = paged(`repos/${repo}/pulls/${pr.number}/files?per_page=100`);
  const errors = validateChanges(changed,owner);
  if (changed.length !== pr.changed_files) errors.push("Could not verify the complete changeset.");
  const issueNumber = linkedIssue(pr.body || "");
  if (!issueNumber) errors.push("Add exactly one standalone Closes #issue-number line in your PR description.");
  else {
    try {
      const issue = api(`repos/${repo}/issues/${issueNumber}`);
      if (issue.pull_request || issue.state !== "open" || username(issue.user?.login) !== owner ||
        !/^\[Portfolio\]/i.test(issue.title || "") || !issue.labels.some(l=>l.name==="portfolio"))
        errors.push("Link your own open, triaged portfolio issue.");
    } catch { errors.push("Linked issue not found or inaccessible."); }
  }
  // Fetch immutable Git tree metadata. Validate the exact folder and file modes
  // without checking out the PR or running its HTML/CSS/JavaScript.
  if (!errors.length) {
    try {
      const headRepo = pr.head.repo.full_name;
      const head = api(`repos/${headRepo}/git/commits/${pr.head.sha}`);
      const top = api(`repos/${headRepo}/git/trees/${head.tree.sha}`);
      const parent = top.tree.find(x=>x.path==="profiles"&&x.type==="tree");
      const children = api(`repos/${headRepo}/git/trees/${parent.sha}`);
      const folder = children.tree.find(x=>x.path===owner&&x.type==="tree");
      const tree = api(`repos/${headRepo}/git/trees/${folder.sha}`);
      if (tree.truncated || tree.tree.map(x=>x.path).sort().join(",")!==[...files].sort().join(",") ||
        tree.tree.some(x=>x.type!=="blob"||x.mode!=="100644"||!x.size||x.size>maxFileBytes))
        throw new Error("Your portfolio must contain exactly four regular files within the size limit.");
      const metadata = tree.tree.find(x=>x.path==="profile.json");
      const blob = api(`repos/${headRepo}/git/blobs/${metadata.sha}`);
      if(blob.encoding!=="base64") throw new Error("Invalid JSON file encoding.");
      const profile = JSON.parse(Buffer.from(blob.content,"base64").toString("utf8"));
      errors.push(...validateProfile(profile,owner));
    } catch (err) { errors.push("Could not validate the complete profile: "+String(err.message).slice(0,150)); }
  }
  const result = errors.length
    ? "❌ Portfolio checks need attention:\n"+errors.map(e=>"- "+e.replace(/[\r\n]/g," ")).join("\n")
    : "✅ Folder ownership, linked issue and profile metadata passed. Human review of the HTML/CSS/JS is still required; GitSensei never merges PRs.";
  // PR validation is read-only: no elevated fork permissions or PR comments.
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, "## GitSensei portfolio review\n\n"+result+"\n");
  console.log(result);
  if (errors.length) process.exitCode = 1;
}
