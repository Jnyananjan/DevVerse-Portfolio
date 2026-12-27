// Only on a trusted main push, independent of Pages publishing.
// Never check out or execute a contribution branch. No PR or contents write permission.
import { readFileSync, appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { completeClaim } from "./claims.mjs";
import { profileFromHtml } from "./profile-html.mjs";
import { validProfileFiles, maxFileBytes } from "./rules.mjs";

const event=JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,"utf8"));
const repo=process.env.GITHUB_REPOSITORY;
const sha=process.env.GITHUB_SHA;
const hash=/^[a-f0-9]{40}$/;
if (process.env.GITHUB_EVENT_NAME!=="push" || process.env.GITHUB_REF!=="refs/heads/main" ||
    event.repository?.private!==false || event.repository?.full_name!==repo ||
    event.ref!=="refs/heads/main" || event.forced || event.after!==sha ||
    !hash.test(sha) || !hash.test(event.before) || /^0+$/.test(event.before))
  throw new Error("Refusing closure outside a normal public main push.");

const git=(...args)=>execFileSync("git",args,{encoding:"utf8",timeout:30000,maxBuffer:8*1024*1024,stdio:["ignore","pipe","pipe"]}).trim();
git("merge-base","--is-ancestor",event.before,sha);
const commits=git("rev-list","--first-parent","--reverse","--max-count=101",event.before+".."+sha).split("\n").filter(Boolean);
if (commits.length>100) throw Error("Too many commits to verify safely.");
async function api(method,endpoint,data,paginate=false) {
  const args=["api","repos/"+repo+"/"+endpoint,"--method",method];
  if (paginate) args.push("--paginate","--slurp");
  if (data!==undefined) args.push("--input","-");
  const result=JSON.parse(execFileSync("gh",args,{encoding:"utf8",timeout:30000,maxBuffer:10*1024*1024,
    input:data===undefined?undefined:JSON.stringify(data),
    env:{...process.env, GH_TOKEN:method==="GET"?process.env.GH_TOKEN:(process.env.CHECKER_BUDDY_TOKEN||process.env.GH_TOKEN)}}));
  return paginate?result.flat():result;
}
async function verifyProfile(commit,owner) {
  try {
    const lines=git("ls-tree","-l",commit+":profiles/"+owner).split("\n");
    const rows=lines.map(line=>line.match(/^100644 blob [a-f0-9]{40}\s+(\d+)\t([^\t]+)$/));
    if (rows.some(row=>!row || Number(row[1])<1 || Number(row[1])>maxFileBytes) ||
        !validProfileFiles(rows.map(row=>row[2]))) return null;
    return profileFromHtml(git("show",commit+":profiles/"+owner+"/index.html"),owner);
  } catch { return null; }
}
const seen=new Set();
const header=process.env.CHECKER_BUDDY_TOKEN ? "" : `<img src="https://raw.githubusercontent.com/${repo}/main/docs/checker-buddy.svg" width="42" height="42" alt="Checker Buddy"> **Checker Buddy**\n\n`;
for (const commit of commits) {
  if (!hash.test(commit)) throw Error("Invalid commit SHA.");
  const attached=await api("GET",`commits/${commit}/pulls?per_page=100`,undefined,true);
  for (const p of attached) {
    if (!Number.isSafeInteger(p.number) || seen.has(p.number)) continue;
    const pr=await api("GET",`pulls/${p.number}`);
    // Rebase merges may associate earlier commits too. Only the exact merge commit counts.
    if (pr.merge_commit_sha!==commit) continue;
    seen.add(pr.number);
    const result=await completeClaim({pr,repo,sha:commit,api,verifyProfile,header});
    const line=result.state==="completed" ? `✅ PR #${result.pr} → issue #${result.issue} closed as Completed.`
      : `PR #${pr.number}: no issue closed. ${result.reason || "Not an eligible student merge."}`;
    console.log(line);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,line+"\n");
  }
}
