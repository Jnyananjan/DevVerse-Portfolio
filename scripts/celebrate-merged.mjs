// Run only after successful GitHub Pages deployment from trusted main.
// No student code execution, branch/PR mutations, or new App permissions.
import { readFileSync, appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { isStudentMerge, isTrustedBuddy } from "./claims.mjs";
import { profileFromHtml } from "./profile-html.mjs";
import { username, validateChanges, validateProfile, validProfileFiles, maxFileBytes } from "./rules.mjs";

const officialRepo = "Jnyananjan/DevVerse-Portfolio";
const site = "https://jnyananjan.github.io/DevVerse-Portfolio/";
// Include the first real student PR in the initial catch-up, not old rehearsals.
const firstPilotMerge = Date.parse("2026-12-27T18:21:56Z");
const shaPattern = /^[a-f0-9]{40}$/;
export const appreciationMarker = pr => "<!-- checker-buddy:appreciated-pr:" + pr + " -->";
export function appreciationBody(owner, pr) {
  return appreciationMarker(pr) + "\n🎉 Hooray, @" + owner + "!\n\n" +
    "Your portfolio is officially part of DevVerse! You’ve successfully completed the fork → branch → commit → pull request journey.\n\n" +
    "Great work, developer! Keep building and keep contributing. 🚀\n\n" +
    "[View your portfolio](" + site + "profiles/" + owner + "/)";
}

const metadata = p => JSON.stringify([p?.username,p?.name,p?.role,p?.bio,p?.skills]);
export async function verifyLivePortfolio(expected, get=fetch) {
  if (!expected || !username(expected.username) || validateProfile(expected,expected.username).length) return false;
  const url=site+"profiles/"+expected.username+"/";
  const request={cache:"no-store",redirect:"error",credentials:"omit",headers:{"Cache-Control":"no-cache"},signal:AbortSignal.timeout(10000)};
  try {
    const [page,directory]=await Promise.all([get(url,request),get(site+"profiles.json",request)]);
    if (page.status!==200 || directory.status!==200) return false;
    const published=await directory.json();
    if (!Array.isArray(published) || !published.some(p=>metadata(p)===metadata(expected))) return false;
    const html=await page.text();
    return html.length<=maxFileBytes*2&&metadata(profileFromHtml(html,expected.username))===metadata(expected);
  } catch { return false; }
}

export async function appreciateMerged({pr,repo,repoOwner,api,isAncestor,verifyProfile,verifyLive=verifyLivePortfolio}) {
  const owner=username(pr?.user?.login);
  if (repo!==officialRepo || !Number.isSafeInteger(pr?.number)||pr.number<1 ||
      !owner || owner===username(repoOwner)||!pr.head?.repo?.full_name||
      pr.head.repo.full_name.toLowerCase()===repo.toLowerCase()||
      username(pr.merged_by?.login)!==username(repoOwner)||
      !(Date.parse(pr.merged_at)>=firstPilotMerge)||
      !shaPattern.test(pr.merge_commit_sha||"")||!isStudentMerge(pr,repo,pr.merge_commit_sha)) return {state:"ignored"};
  const comments=await api("GET","issues/"+pr.number+"/comments?per_page=100",null,true);
  if(comments.some(c=>isTrustedBuddy(c)&&c.body?.split(/\r?\n/,1)[0]===appreciationMarker(pr.number))) return {state:"already"};
  if(!await isAncestor(pr.merge_commit_sha))return {state:"ignored"};
  const changed=await api("GET","pulls/"+pr.number+"/files?per_page=100",null,true);
  if(changed.length!==pr.changed_files||validateChanges(changed,owner).length)return {state:"ignored"};
  const atMerge=await verifyProfile(pr.merge_commit_sha,owner);
  const current=await verifyProfile("HEAD",owner);
  if(!atMerge||validateProfile(atMerge,owner).length||!current||validateProfile(current,owner).length)return {state:"ignored"};
  if(!(await verifyLive(current)))return {state:"waiting"};
  // Idempotency marker comes from the authenticated App; no trust in student text.
  let result;
  try {result=await api("POST","issues/"+pr.number+"/comments",{body:appreciationBody(owner,pr.number)});}
  catch(err){
    if(/Resource not accessible by integration|HTTP 403/.test(String(err?.stderr||err?.message||"")))return {state:"permission-required"};
    throw err;
  }
  if(result?.user?.login!=="devverse-checker-buddy[bot]")throw Error("Could not confirm App-authored comment.");
  return {state:"posted",url:result.html_url};
}

// Called from the existing post-Pages-deployment sync step. Native Actions
// token stays read-only; App token is used solely for the PR conversation comment.
export async function celebratePublished() {
  const event=JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,"utf8"));
  const repo=process.env.GITHUB_REPOSITORY;
  if(repo!==officialRepo) return;
  if(event.repository?.full_name!==repo || event.repository?.private!==false ||
    process.env.GITHUB_REF!=="refs/heads/main" ||
    !["push","workflow_dispatch"].includes(process.env.GITHUB_EVENT_NAME) ||
    process.env.GITHUB_EVENT_NAME==="push"&&(event.forced||event.ref!=="refs/heads/main"||event.after!==process.env.GITHUB_SHA)||
    !process.env.CHECKER_BUDDY_TOKEN) throw Error("Appreciation requires trusted public main after Pages deploy.");
  const head=process.env.GITHUB_SHA;
  const git=(...args)=>execFileSync("git",args,{encoding:"utf8",timeout:30000,maxBuffer:8*1024*1024,stdio:["ignore","pipe","pipe"]}).trim();
  if(!shaPattern.test(head)||git("rev-parse","HEAD")!==head)throw Error("Unverified checkout.");
  // No extra PR permission: these are publicly readable REST resources in this
  // public repository. Never attach an App key/token to public requests.
  async function publicPR(endpoint,paginate=false) {
    const base="https://api.github.com/repos/"+officialRepo+"/";
    let results=[];
    for(let page=1;page<=10;page++){
      const url=new URL(base+endpoint);
      if(paginate)url.searchParams.set("page",String(page));
      const r=await fetch(url,{headers:{Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"DevVerse-Checker-Buddy"},credentials:"omit",redirect:"error",signal:AbortSignal.timeout(10000)});
      if(!r.ok)throw Error("Public PR read HTTP "+r.status);
      const data=await r.json();
      if(!paginate)return data;
      if(!Array.isArray(data))throw Error("Invalid public PR list");
      results.push(...data);
      if(!r.headers.get("link")?.includes('rel="next"'))return results;
    }
    throw Error("PR file listing exceeded safe limit");
  }
  async function api(method,endpoint,data,paginate=false) {
    if(method==="GET"&&/^pulls(?:[?]|\/[1-9]\d*(?:$|\/files[?]))/.test(endpoint))return publicPR(endpoint,paginate);
    if(method!=="GET"&&!(method==="POST"&&/^issues\/[1-9]\d*\/comments$/.test(endpoint)))throw Error("Unexpected write target");
    const args=["api","repos/"+repo+"/"+endpoint,"--method",method];
    if(paginate)args.push("--paginate","--slurp");
    if(data!==null&&data!==undefined)args.push("--input","-");
    const result=JSON.parse(execFileSync("gh",args,{encoding:"utf8",timeout:30000,maxBuffer:10*1024*1024,
      input:data===null||data===undefined?undefined:JSON.stringify(data),
      env:{...process.env, GH_TOKEN:method==="GET"?process.env.GH_TOKEN:process.env.CHECKER_BUDDY_TOKEN}}));
    return paginate?result.flat():result;
  }
  const isAncestor=async sha=>{
    try {
      if(sha===head)return true;
      const result=await api("GET","compare/"+sha+"..."+head);
      return result.merge_base_commit?.sha===sha&&result.behind_by===0;
    } catch{return false;}
  };
  async function verifyProfile(commit,owner) {
    try {
      if(commit==="HEAD"||commit===head){
        const lines=git("ls-tree","-l",head+":profiles/"+owner).split("\n");
        const rows=lines.map(line=>line.match(/^100644 blob [a-f0-9]{40}\s+(\d+)\t([^\t]+)$/));
        if(rows.some(row=>!row||Number(row[1])<1||Number(row[1])>maxFileBytes)||!validProfileFiles(rows.map(row=>row[2])))return null;
        return profileFromHtml(git("show",head+":profiles/"+owner+"/index.html"),owner);
      }
      if(!shaPattern.test(commit))return null;
      const gitCommit=await api("GET","git/commits/"+commit);
      const tree=await api("GET","git/trees/"+gitCommit.tree.sha);
      const profiles=tree.tree.find(x=>x.path==="profiles"&&x.type==="tree");
      const users=await api("GET","git/trees/"+profiles.sha);
      const user=users.tree.find(x=>x.path===owner&&x.type==="tree");
      const folder=await api("GET","git/trees/"+user.sha);
      if(tree.truncated||users.truncated||folder.truncated||!validProfileFiles(folder.tree.map(x=>x.path))||
        folder.tree.some(x=>x.type!=="blob"||x.mode!=="100644"||!x.size||x.size>maxFileBytes))return null;
      const blob=await api("GET","git/blobs/"+folder.tree.find(x=>x.path==="index.html").sha);
      if(blob.encoding!=="base64")return null;
      return profileFromHtml(Buffer.from(blob.content,"base64").toString("utf8"),owner);
    }catch{return null;}
  }
  // Catch up on up to 100 recent closed PRs, including a failed/cancelled older deploy.
  // GitHub Actions serializes Pages workflows; authenticated markers dedupe each PR.
  const recent=await api("GET","pulls?state=closed&base=main&sort=updated&direction=desc&per_page=100");
  for(const p of recent) {
    if(!p.merged_at||Date.parse(p.merged_at)<firstPilotMerge||p.user?.type==="Bot"||
      username(p.user?.login)===username(event.repository.owner.login)||!Number.isSafeInteger(p.number))continue;
    const pr=await api("GET","pulls/"+p.number);
    const verifyLive=async expected=>{
      for(let attempt=0;attempt<4;attempt++){
        if(await verifyLivePortfolio(expected))return true;
        if(attempt<3)await new Promise(resolve=>setTimeout(resolve,2500));
      }
      return false;
    };
    const result=await appreciateMerged({pr,repo,repoOwner:event.repository.owner.login,api,isAncestor,verifyProfile,verifyLive});
    const line="PR #"+p.number+" appreciation: "+result.state+(result.url?" "+result.url:"");
    console.log(line);
    if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,line+"\n");
    if(result.state==="permission-required"){console.warn("PR comments require additional App permission; no further writes attempted.");break;}
  }
}

