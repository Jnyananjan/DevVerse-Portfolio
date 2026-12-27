import test from "node:test";
import assert from "node:assert/strict";
import { files, isStarterProfile, validateProfile } from "../scripts/rules.mjs";
import { profileFromHtml } from "../scripts/profile-html.mjs";
import { starterFiles, starterBranch, setupChanges, provisionStarter } from "../scripts/starter.mjs";

const sha = "a".repeat(40);
const ctx = { repo:"owner/repo", owner:"alice", issueNumber:4, baseSha:sha };
test("only the three trusted files are generated; handle is authenticated", () => {
  const generated = starterFiles("Alice");
  assert.deepEqual(Object.keys(generated), files);
  assert.match(generated["index.html"], /@alice/);
  assert.ok(!generated["index.html"].includes("your-github-handle"));
  const metadata = profileFromHtml(generated["index.html"], "alice");
  assert.ok(isStarterProfile(metadata,"alice"));
  assert.deepEqual(validateProfile(metadata,"alice",{allowStarter:true}),[]);
  assert.ok(validateProfile(metadata,"alice").length);
  assert.throws(()=>starterBranch("../main"));
  assert.equal(starterBranch("Alice"),"starter/alice");
});
test("partial placeholder edits cannot publish", () => {
  const start=profileFromHtml(starterFiles("alice")["index.html"], "alice");
  assert.ok(validateProfile({...start,name:"Alice"},"alice",{allowStarter:true}).length);
  assert.deepEqual(validateProfile({...start,name:"Alice",role:"Developer",bio:"Learning GitHub and building projects."},"alice"),[]);
});
test("setup validation accepts precisely three new own files", () => {
  const items=files.map(name=>({filename:"profiles/alice/"+name,status:"added"}));
  assert.deepEqual(setupChanges(items,"alice"),[]);
  assert.ok(setupChanges(items.slice(1),"alice").length);
  assert.ok(setupChanges([...items,{filename:"index.html",status:"added"}],"alice").length);
  assert.ok(setupChanges([{...items[0],status:"modified"},...items.slice(1)],"alice").length);
});
function fixture({exists=false,ref=false,pr=false,blocked=false}={}) {
  const calls=[];
  const api=async(method,path,data)=>{
    calls.push({method,path,data});
    if(path==="git/ref/heads/main")return {object:{sha}};
    if(path==="git/commits/"+sha)return {tree:{sha:"tree"}};
    if(path==="git/trees/tree?recursive=1")return {tree:exists?[{path:"profiles/alice",type:"tree"}]:[]};
    if(path==="git/matching-refs/heads/starter/")return ref?[{ref:"refs/heads/starter/alice"}]:[];
    if(path==="git/trees")return {sha:"newtree"};
    if(path==="git/commits")return {sha:"newcommit"};
    if(path==="git/refs")return {};
    if(path.startsWith("pulls?"))return pr?[{html_url:"https://github.com/owner/repo/pull/5"}]:[];
    if(path==="pulls"){if(blocked)throw Error("403");return{html_url:"https://github.com/owner/repo/pull/6"};}
    throw Error("Unexpected API "+path);
  };
  return {calls,api};
}
test("new starter creates isolated ref and setup PR, with no main write or issue close",async()=>{
  const f=fixture(); const result=await provisionStarter({...ctx,api:f.api});
  assert.equal(result.state,"review");
  const posts=f.calls.filter(x=>x.method==="POST");
  assert.deepEqual(posts.map(x=>x.path),["git/trees","git/commits","git/refs","pulls"]);
  assert.equal(posts[2].data.ref,"refs/heads/starter/alice");
  assert.equal(posts[3].data.base,"main");
  assert.match(posts[3].data.body,/Refs #4/);
  assert.ok(!/Closes #4/.test(posts[3].data.body));
  assert.deepEqual(posts[0].data.tree.map(x=>x.path),files.map(n=>"profiles/alice/"+n));
});
test("existing main folder and existing setup PR are idempotent",async()=>{
  for(const params of [{exists:true},{ref:true,pr:true}]){
    const f=fixture(params);
    const result=await provisionStarter({...ctx,api:f.api});
    assert.equal(result.state,params.exists?"ready":"review");
    assert.ok(f.calls.every(x=>x.method==="GET"));
  }
});
test("Action PR setting denied: keep generated files, return owner review link, no bypass",async()=>{
  const f=fixture({blocked:true,ref:true});
  const result=await provisionStarter({...ctx,api:f.api});
  assert.equal(result.state,"manual-review");
  assert.match(result.url,/compare\/main\.\.\.starter\/alice/);
  assert.deepEqual(f.calls.filter(x=>x.method==="POST").map(x=>x.path),["pulls"]);
});
import { mkdtempSync, cpSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

test("actual build skips placeholder folder but publishes customized profile",()=>{
  const root=mkdtempSync(join(tmpdir(),"devverse-starter-"));
  const origin=fileURLToPath(new URL("../",import.meta.url));
  try {
    for(const name of ["index.html","style.css","script.js","scripts","fonts"])
      cpSync(join(origin,name),join(root,name),{recursive:true});
    const write=(user,customized)=>{
      const target=join(root,"profiles",user);mkdirSync(target,{recursive:true});
      const generated=starterFiles(user);
      if(customized){
        generated["index.html"]=generated["index.html"].replaceAll("Your Name","Alice Example").replace("Your role or focus","Student developer").replace("A short introduction.","Practicing Git and coding.");
      }
      for(const [name,contents] of Object.entries(generated))writeFileSync(join(target,name),contents);
    };
    write("pending",false);write("alice",true);
    execFileSync(process.execPath,["scripts/build.mjs"],{cwd:root});
    const published=JSON.parse(readFileSync(join(root,"dist","profiles.json"),"utf8"));
    assert.deepEqual(published.map(x=>x.username),["alice"]);
    assert.ok(existsSync(join(root,"dist","profiles","alice","index.html")));
    assert.deepEqual(JSON.parse(readFileSync(join(root,"dist","profiles","alice","profile.json"),"utf8")),published[0]);
    assert.equal(published[0].bio,"Practicing Git and coding.");
    assert.ok(!existsSync(join(root,"dist","profiles","pending")));
  } finally {rmSync(root,{recursive:true,force:true});}
});
