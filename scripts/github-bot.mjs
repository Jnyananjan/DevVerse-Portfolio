// Only run from a trusted committed branch. Never execute contributor code.
import { readFileSync, appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { provisionStarter, starterFiles, setupChanges } from "./starter.mjs";
import { files, maxFileBytes, validateProfile, validateChanges, triageIssue, linkedIssue, username } from "./rules.mjs";

function gh(...args) {
  return execFileSync("gh", args, { encoding:"utf8", maxBuffer:10 * 1024 * 1024 });
}
function api(endpoint, ...args) { return JSON.parse(gh("api",endpoint,...args)); }
function repoApi(method, endpoint, data) {
  const args = ["api", "repos/" + repo + "/" + endpoint, "--method", method];
  if (data !== undefined) args.push("--input", "-");
  return JSON.parse(execFileSync("gh", args, {
    encoding: "utf8", maxBuffer: 10 * 1024 * 1024, input: data === undefined ? undefined : JSON.stringify(data)
  }));
}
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
    const setup = await provisionStarter({api: repoApi, repo, owner, issueNumber: issue.number, baseSha: process.env.GITHUB_SHA});
    const folder = `https://github.com/${repo}/tree/main/profiles/${owner}`;
    extra = setup.state === "ready"
      ? `\n\n✅ Your folder is ready: [Open your files](${setup.url}). If you've already forked, sync your fork first.`
      : `\n\n⏳ The starter files have been generated. Instructor: [${setup.state === "manual-review" ? "Open the setup PR" : "Review and merge the setup PR"}](${setup.url}). After the setup PR is merged, [your four files](${folder}) will be ready on main.`;
    extra += `\n\n[Student quick start](https://github.com/${repo}/blob/main/template/README.md)`;
  }
  comment(repo, issue.number, "<!-- gitsensei:portfolio-issue -->", "**GitSensei**\n\n"+result.comment+extra);
} else if (process.argv[2] === "pr") {
  const pr = event.pull_request;
  const setup = pr.head?.repo?.full_name === repo && pr.head?.ref?.match(/^starter\/([a-z0-9-]+)$/) &&
    (pr.user?.login === "github-actions[bot]" || pr.user?.login === event.repository.owner.login);
  const owner = setup ? username(pr.head.ref.slice("starter/".length)) : username(pr?.user?.login);
  const changed = paged(`repos/${repo}/pulls/${pr.number}/files?per_page=100`);
  const errors = setup ? setupChanges(changed,owner) : validateChanges(changed,owner);
  if (changed.length !== pr.changed_files) errors.push("Could not verify the complete changeset.");
  const refs = (pr.body || "").split(/\r?\n/).map(line => line.match(/^Refs #([1-9]\d*)$/)).filter(Boolean);
  const issueNumber = setup ? (refs.length === 1 && !/\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#/i.test(pr.body || "") ? Number(refs[0][1]) : null) : linkedIssue(pr.body || "");
  if (!Number.isSafeInteger(issueNumber) || !issueNumber) errors.push(setup ? "Setup requires one Refs #issue-number line and must not close the issue." : "Add exactly one standalone Closes #issue-number line in your PR description.");
  else {
    try {
      const issue = api(`repos/${repo}/issues/${issueNumber}`);
      if (issue.pull_request || issue.state !== "open" || username(issue.user?.login) !== owner ||
        triageIssue(issue).label !== "portfolio" || !issue.labels.some(l=>l.name==="portfolio"))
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
    ? "❌ Portfolio checks need attention:\n"+errors.map(e=>"- "+e.replace(/[\r\n]/g," ")).join("\n")
    : setup ? "✅ Exact trusted starter files verified. Instructor can merge; the profile remains unpublished until customized." : "✅ Folder ownership, linked issue and profile metadata passed. Human review of the HTML/CSS/JS is still required; GitSensei never merges PRs.";
  // PR validation is read-only: no elevated fork permissions or PR comments.
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, "## GitSensei portfolio review\n\n"+result+"\n");
  console.log(result);
  if (errors.length) process.exitCode = 1;
}
