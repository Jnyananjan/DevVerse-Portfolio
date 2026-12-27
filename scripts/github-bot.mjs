// Only run from a trusted committed branch. Never execute contributor code.
import { readFileSync, appendFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { profileFromHtml } from "./profile-html.mjs";
import { celebratePublished } from "./celebrate-merged.mjs";
import { matchClaim, closingMentions, isTrustedBuddy } from "./claims.mjs";
import { provisionStarter, starterFiles, setupChanges } from "./starter.mjs";
import { files, maxFileBytes, validateProfile, isStarterProfile, validateChanges, triageIssue, linkedIssue, username, validProfileFiles } from "./rules.mjs";

const replyToken=process.env.CHECKER_BUDDY_TOKEN;
const actor=replyToken ? "devverse-checker-buddy[bot]" : "github-actions[bot]";
function gh(...args) {
  return execFileSync("gh", args, { encoding:"utf8", maxBuffer:10 * 1024 * 1024 });
}
function buddyGh(...args) {
  return execFileSync("gh",args,{encoding:"utf8",maxBuffer:10*1024*1024,
    env:{...process.env, GH_TOKEN:replyToken||process.env.GH_TOKEN}});
}
function api(endpoint, ...args) { return JSON.parse(gh("api",endpoint,...args)); }
function repoApi(method, endpoint, data) {
  const args = ["api", "repos/" + repo + "/" + endpoint, "--method", method];
  if (data !== undefined) args.push("--input", "-");
  return JSON.parse(execFileSync("gh", args, {
    encoding: "utf8", maxBuffer: 10 * 1024 * 1024, input: data === undefined ? undefined : JSON.stringify(data),
    env:{...process.env, GH_TOKEN:replyToken||process.env.GH_TOKEN}
  }));
}
function paged(endpoint) { return api(endpoint,"--paginate","--slurp").flat(); }
function comment(repo, number, marker, body, skipLegacy=false) {
  const items = paged(`repos/${repo}/issues/${number}/comments?per_page=100`);
  const firstLine = item => item.body?.split(/\r?\n/,1)[0] === marker;
  const existing = items.find(item => item.user?.login === actor && firstLine(item));
  // The new App cannot edit legacy Actions comments. Do not duplicate an already
  // delivered folder-ready notification when a routine Pages run occurs.
  if (skipLegacy && !existing && items.some(item=>isTrustedBuddy(item)&&firstLine(item)&&/Your three files are ready on main|Your folder is ready on main/.test(item.body))) return;
  const message = marker + "\n" + body;
  if (existing?.body === message) return;
  if (existing) buddyGh("api",`repos/${repo}/issues/comments/${existing.id}`,"--method","PATCH","-f","body="+message);
  else buddyGh("api",`repos/${repo}/issues/${number}/comments`,"--method","POST","-f","body="+message);
}

const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,"utf8"));
const repo = process.env.GITHUB_REPOSITORY;
function buddyHeader() { return replyToken ? "" : `<img src="https://raw.githubusercontent.com/${repo}/main/docs/checker-buddy.svg" width="42" height="42" alt="Scout, Checker Buddy mascot"> **Checker Buddy**\n\n`; }
if (event.repository?.private !== false) {
  console.log("Checker Buddy disabled on private demo repositories.");
  process.exit(0);
}
if (process.argv[2] === "issue") {
  if (process.env.GITHUB_REF !== "refs/heads/main") throw Error("Issue provisioning requires trusted main");
  if (!replyToken) throw Error("Checker Buddy App token is missing.");
  const number = event.issue?.number ?? Number(event.inputs?.issue_number);
  if (!Number.isSafeInteger(number) || number < 1) throw new Error("Invalid issue number");
  const issue = api(`repos/${repo}/issues/${number}`);
  if (issue.pull_request || issue.state !== "open" || issue.user?.type === "Bot") process.exit(0);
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
  let extra = "";
  if (result.label === "portfolio") {
    const setup = await provisionStarter({api: repoApi, repo, owner, issueNumber: issue.number, enabled: process.env.CHECKER_BUDDY_DIRECT_SETUP==="true"});
    extra = setup.state === "ready" || setup.state === "created"
      ? `\n\n✅ Your folder is ready: [Open your files](${setup.url}). If you've already forked, sync your fork first.`
      : `\n\n⏳ Your claim is accepted. ${setup.reason} Wait for the ready notification before creating your own branch.`;
    extra += `\n\n[Student quick start](https://github.com/${repo}/blob/main/template/README.md)`;
  }
  comment(repo, issue.number, "<!-- gitsensei:portfolio-issue -->", buddyHeader()+result.comment+extra);
} else if (process.argv[2] === "sync") {
  if (process.env.GITHUB_REF !== "refs/heads/main") throw new Error("Notifications require trusted main");
  // This job runs only after a successful main Pages deployment. No fork code or contents-write token.
  const issues = paged(`repos/${repo}/issues?state=open&labels=portfolio&per_page=100`);
  for (const issue of issues) {
    if (issue.pull_request || issue.user?.type === "Bot" || triageIssue(issue).label !== "portfolio") continue;
    const owner = username(issue.user.login);
    if (issues.some(x=>x.number<issue.number && !x.pull_request && username(x.user?.login)===owner && triageIssue(x).label==="portfolio")) continue;
    const folder = new URL("../profiles/" + owner + "/", import.meta.url);
    if (!existsSync(new URL("index.html",folder))) continue;
    const profile = profileFromHtml(readFileSync(new URL("index.html",folder),"utf8"),owner);
    if (!isStarterProfile(profile,owner)) continue;
    const url = `https://github.com/${repo}/tree/main/profiles/${owner}`;
    // Refresh the initial message (including old GitSensei copy instructions) and
    // send a single separate notification so the student sees the transition.
    comment(repo, issue.number, "<!-- gitsensei:portfolio-issue -->",
      buddyHeader()+triageIssue(issue).comment+`\n\n✅ [Your folder is ready on main](${url}). [Student guide](https://github.com/${repo}/blob/main/template/README.md)`,true);
    comment(repo, issue.number, "<!-- checker-buddy:folder-ready -->",
      buddyHeader()+`✅ Your three files are ready on main: [Open your folder](${url}). You can now fork or sync, create a branch, and edit your own portfolio. Your empty starter is hidden from the public website until your completed portfolio PR is reviewed and merged.\n\n[Step-by-step guide](https://github.com/${repo}/blob/main/template/README.md)`,true);
  }
  if (repo === "Jnyananjan/DevVerse-Portfolio") await celebratePublished();
} else if (process.argv[2] === "pr") {
  const pr = event.pull_request;
  if (pr.head?.repo?.full_name === repo && pr.user?.login === event.repository.owner.login &&
      pr.head?.ref?.startsWith("maintainer/")) {
    const message = "✅ Trusted instructor maintenance PR. Student folder rules do not apply; review the actual changes before merging.";
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,message+"\n");
    console.log(message);
    process.exit(0);
  }
  const setup = pr.head?.repo?.full_name === repo && pr.head?.ref?.match(/^starter\/([a-z0-9-]+)$/) &&
    (pr.user?.login === "github-actions[bot]" || pr.user?.login === event.repository.owner.login);
  const owner = setup ? username(pr.head.ref.slice("starter/".length)) : username(pr?.user?.login);
  const changed = paged(`repos/${repo}/pulls/${pr.number}/files?per_page=100`);
  const errors = setup ? setupChanges(changed,owner) : validateChanges(changed,owner);
  if (changed.length !== pr.changed_files) errors.push("Could not verify the complete changeset.");
  const refs = (pr.body || "").split(/\r?\n/).map(line => line.match(/^Refs #([1-9]\d*)$/)).filter(Boolean);
  let issueNumber = null;
  if (!setup && owner) {
    try {
      const issues=paged(`repos/${repo}/issues?state=open&creator=${encodeURIComponent(owner)}&per_page=100`);
      const match=matchClaim(pr,issues);
      if (match.issue) issueNumber=match.issue.number;
      else errors.push(match.error);
    } catch { errors.push("Could not verify your open portfolio claim."); }
  }
  if (setup) {
    issueNumber=refs.length === 1 && !closingMentions(pr.body).length ? Number(refs[0][1]) : null;
    if (!Number.isSafeInteger(issueNumber) || !issueNumber) errors.push("Setup requires one Refs #issue-number line and must not close the issue.");
    else {
    try {
      const issue = api(`repos/${repo}/issues/${issueNumber}`);
      if (issue.pull_request || issue.state !== "open" || username(issue.user?.login) !== owner ||
        triageIssue(issue).label !== "portfolio" || !issue.labels.some(l=>l.name==="portfolio"))
        errors.push("Link your own open, triaged portfolio issue.");
    } catch { errors.push("Linked issue not found or inaccessible."); }
    }
  }
  if (!errors.length) {
    try {
      const commits=paged(`repos/${repo}/pulls/${pr.number}/commits?per_page=100`);
      if (commits.length!==pr.commits || commits.some(c=>closingMentions(c.commit?.message).length))
        errors.push("Keep issue-closing keywords out of commit messages. Use the PR description only if you need to clarify a claim.");
    } catch { errors.push("Could not verify commit messages."); }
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
      if (tree.truncated || !validProfileFiles(tree.tree.map(x=>x.path),!setup) ||
        tree.tree.some(x=>x.type!=="blob"||x.mode!=="100644"||!x.size||x.size>maxFileBytes))
        throw new Error("Your portfolio must contain three regular portfolio files (legacy JSON optional) within the size limit.");
      const html = tree.tree.find(x=>x.path==="index.html");
      const blob = api(`repos/${headRepo}/git/blobs/${html.sha}`);
      if(blob.encoding!=="base64") throw new Error("Invalid HTML file encoding.");
      const profile = profileFromHtml(Buffer.from(blob.content,"base64").toString("utf8"),owner);
      if (setup) {
        const expected = starterFiles(owner);
        for (const entry of tree.tree) {
          const value = api(`repos/${headRepo}/git/blobs/${entry.sha}`);
          if (value.encoding !== "base64" || Buffer.from(value.content, "base64").toString("utf8") !== expected[entry.path])
            errors.push("Setup file differs from trusted starter: " + entry.path);
        }
      }
      errors.push(...validateProfile(profile,owner, {allowStarter: !!setup}));
    } catch (err) { errors.push("Could not validate the complete profile: "+String(err.message).slice(0,150)); }
  }
  const result = errors.length
    ? "❌ Portfolio checks need attention:\n"+errors.map(e=>"- "+e.replace(/[\r\n]/g," ")).join("\n")+
      "\n\nHow to fix:\n1. Open the Files changed tab and keep only your HTML, CSS or JavaScript files in your own folder.\n2. Update your real public name, role, About paragraph and skills in index.html. Leave the template classes in place. No JSON editing needed.\n3. Wait for your valid portfolio issue, or ask your instructor if multiple claims match. An issue number is optional unless you need to clarify.\n4. Commit and push the corrections to the same branch. The check runs again.\n\n[Student guide](https://github.com/"+repo+"/blob/main/template/README.md)"
    : setup ? "✅ Exact trusted starter files verified. Instructor can merge; the profile remains unpublished until customized." : "✅ Folder ownership and HTML profile metadata passed. Matched issue #"+issueNumber+". Checker Buddy marks it Completed only after merge. Human review of the HTML/CSS/JS is still required; Checker Buddy never merges PRs.";
  // PR validation is read-only: no elevated fork permissions or PR comments.
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, "## Checker Buddy portfolio review\n\n"+result+"\n");
  console.log(result);
  if (errors.length) process.exitCode = 1;
}
