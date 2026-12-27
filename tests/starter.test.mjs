import test from "node:test";
import assert from "node:assert/strict";
import { files, isStarterProfile, validateProfile } from "../scripts/rules.mjs";
import { profileFromHtml } from "../scripts/profile-html.mjs";
import { createHash } from "node:crypto";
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
function fixture({exists=false, partial=false, blocked=false, stale=false, race=false}={}) {
  const calls=[];
  const owner="alice";
  const current="b".repeat(40);
  let moved=false;
  const hashes=files.map(name=>{
    const raw=readFileSync(new URL("../template/"+name,import.meta.url));
    return {path:"template/"+name,type:"blob",mode:"100644",sha:createHash("sha1").update("blob "+raw.length+"\0").update(raw).digest("hex")};
  });
  if (stale) hashes[0].sha="wrong";
  const folder=exists?files.map(name=>({path:"profiles/alice/"+name,type:"blob",mode:"100644",size:100})):[];
  if(partial)folder.push({path:"profiles/alice/index.html",type:"blob",mode:"100644",size:100});
  const api=async(method,path,data)=>{
    calls.push({method,path,data});
    if(path==="git/ref/heads/main")return {object:{sha:moved?current:sha}};
    if(path==="git/commits/"+sha || path==="git/commits/"+current)return {tree:{sha:"tree"}};
    if(path==="git/trees/tree?recursive=1")return {tree:[...hashes,...folder]};
    if(path==="git/trees")return {sha:"newtree"};
    if(path==="git/commits")return {sha:"newcommit"};
    if(path==="git/refs/heads/main" && method==="PATCH"){
      if(blocked)throw Error("403");
      if(race&&!moved){moved=true;throw Error("422");}
      return {object:{sha:"newcommit"}};
    }
    throw Error("Unexpected API "+method+" "+path);
  };
  return {calls,api};
}
test("direct provisioning adds exact trusted files via a nonforce main update and no branch/PR",async()=>{
  const f=fixture(); const result=await provisionStarter({...ctx,api:f.api,enabled:true});
  assert.equal(result.state,"created");
  const writes=f.calls.filter(x=>x.method!=="GET");
  assert.deepEqual(writes.map(x=>x.path),["git/trees","git/commits","git/refs/heads/main"]);
  assert.deepEqual(writes[0].data.tree.map(x=>x.path),files.map(n=>"profiles/alice/"+n));
  assert.equal(writes[0].data.tree[0].content,starterFiles("alice")["index.html"]);
  assert.deepEqual(writes[1].data.parents,[sha]);
  assert.equal(writes[2].data.force,false);
  assert.doesNotMatch(writes[1].data.message,/Closes #/);
});
test("disabled provisioning, existing folder, stale template or incomplete folder never writes",async()=>{
  for(const [params,enabled,state] of [[{},false,"waiting"],[{exists:true},true,"ready"],[{partial:true},true,"waiting"],[{stale:true},true,"waiting"]]){
    const f=fixture(params);
    assert.equal((await provisionStarter({...ctx,api:f.api,enabled})).state,state);
    assert.ok(f.calls.every(x=>x.method==="GET"));
  }
  await assert.rejects(provisionStarter({...ctx,owner:"../main",api:fixture().api,enabled:true}));
});
test("blocked main waits for instructor; concurrent updates retry from live main",async()=>{
  const denied=fixture({blocked:true});
  assert.equal((await provisionStarter({...ctx,api:denied.api,enabled:true})).state,"waiting");
  const race=fixture({race:true});
  assert.equal((await provisionStarter({...ctx,api:race.api,enabled:true})).state,"created");
  const commits=race.calls.filter(x=>x.method==="POST"&&x.path==="git/commits");
  assert.deepEqual(commits.map(x=>x.data.parents),[[sha],["b".repeat(40)]]);
  assert.ok(race.calls.filter(x=>x.method==="PATCH").every(x=>x.data.force===false));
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
