import test from "node:test";
import assert from "node:assert/strict";
import { matchClaim, completeClaim, completionMarker, isStudentMerge } from "../scripts/claims.mjs";
import { files } from "../scripts/rules.mjs";
import { composeSnapshot } from "../instructor/export.mjs";
const repo="owner/repo",sha="a".repeat(40);
const issue={number:4,title:"[Portfolio] Alice",state:"open",user:{login:"Alice",type:"User"},created_at:"2020-01-01T12:00:00Z",
  labels:[{name:"portfolio"},{name:"beginner"}],
  body:"### What will you add?\n\nMy portfolio.\n\n- [x] I will only publish information I am comfortable sharing.\n- [x] I will edit only my own folder and wait for review."};
const pr={number:9,state:"closed",merged:true,merged_at:"2020-01-03T12:00:00Z",merge_commit_sha:sha,created_at:"2020-01-02T12:00:00Z",
  user:{login:"Alice",type:"User"},body:"Add my portfolio",base:{ref:"main",repo:{full_name:repo}},head:{ref:"feature/portfolio-update",repo:{full_name:"Alice/repo"}},changed_files:2};
const profile={username:"alice",name:"Alice Example",role:"Student",bio:"Learning Git and the web.",skills:["HTML"]};
test("automatically match one triaged claim by actual author",()=>{
  assert.equal(matchClaim(pr,[issue]).issue.number,4);
  assert.equal(matchClaim(pr,[{...issue,user:{login:"Bob"}}]).issue,undefined);
  assert.equal(matchClaim(pr,[issue,{...issue,number:6}]).issue,undefined);
  assert.equal(matchClaim(pr,[{...issue,created_at:"2020-01-04T12:00:00Z"}]).issue,undefined);
  assert.equal(matchClaim(pr,[{...issue,labels:[{name:"portfolio"}]}]).issue,undefined);
  assert.equal(matchClaim(pr,[{...issue,state:"closed"}]).issue,undefined);
});
test("explicit link is optional; conflicts and wrong identities fail closed",()=>{
  assert.equal(matchClaim({...pr,body:"Closes #4"},[issue,{...issue,number:7}]).issue.number,4);
  for(const body of ["Closes #8","Closes #4\nCloses #7","Closes owner/other#4","Fixes #4","Closes: #4","Closes https://github.com/owner/repo/issues/4","Closes #<issue-number>"])
    assert.equal(matchClaim({...pr,body},[issue]).issue,undefined);
});
test("only exact genuine student merge to main qualifies",()=>{
  assert.ok(isStudentMerge(pr,repo,sha));
  for(const other of [{...pr,state:"open",merged:false},{...pr,merge_commit_sha:"b".repeat(40)},{...pr,base:{...pr.base,ref:"dev"}},{...pr,head:{repo:{full_name:repo},ref:"starter/alice"}},{...pr,user:{login:"github-actions[bot]",type:"Bot"}},{...pr,head:{repo:{full_name:repo},ref:"maintainer/update"}}])
    assert.equal(isStudentMerge(other,repo,sha),false);
});
function fixture({claims=[issue],current=issue,comments=[],changes=files.slice(0,2).map(f=>({filename:"profiles/alice/"+f,status:"modified"})),metadata=profile}={}){
  const calls=[];
  const api=async(method,path,data)=>{
    calls.push({method,path,data});
    if(path.startsWith("pulls/"))return changes;
    if(path.startsWith("issues?"))return claims;
    if(path==="issues/4")return method==="GET"?current:{...current,state:"closed",state_reason:"completed"};
    if(path.startsWith("issues/4/comments"))return method==="GET"?comments:{};
    throw Error("Unexpected path "+path);
  };
  const run=(p=pr)=>completeClaim({pr:p,repo,sha,api,verifyProfile:async()=>metadata});
  return {calls,run};
}
test("verified finished student merge posts linked solution and closes as completed",async()=>{
  const f=fixture();assert.deepEqual(await f.run(),{state:"completed",issue:4,pr:9});
  const writes=f.calls.filter(c=>c.method!=="GET");
  assert.equal(writes.length,2);
  assert.equal(writes[0].path,"issues/4/comments");
  assert.match(writes[0].data.body,/https:\/\/github.com\/owner\/repo\/pull\/9/);
  assert.deepEqual(writes[1],{method:"PATCH",path:"issues/4",data:{state:"closed",state_reason:"completed"}});
});
test("setup PR, invalid profile, off-folder changes, ambiguous, closed or reopened claim do not write",async()=>{
  const cases=[
    [fixture(),{...pr,head:{repo:{full_name:repo},ref:"starter/alice"}}],
    [fixture({metadata:{...profile,name:"Your Name"}}),pr],
    [fixture({changes:[{filename:"index.html",status:"modified"},{filename:"profiles/alice/index.html",status:"modified"}]}),pr],
    [fixture({claims:[issue,{...issue,number:7}]}),pr],
    [fixture({claims:[]}),pr],
    [fixture({current:{...issue,state:"closed"}}),pr],
    [fixture({comments:[{user:{login:"github-actions[bot]"},body:completionMarker(9)+"\ncompleted"}]}),pr],
  ];
  for(const [f,p] of cases){assert.equal((await f.run(p)).state,"ignored");assert.ok(f.calls.every(c=>c.method==="GET"));}
});
test("Dashboard tracks auto matched open PR and verified closed claim",()=>{
  const repository={full_name:repo,default_branch:"main"};
  const tree=files.map(f=>({path:"profiles/alice/"+f,type:"blob",mode:"100644"}));
  const open=composeSnapshot({repository,issues:[issue],pulls:[{...pr,state:"open",merged_at:null}],tree,publishedUsers:[]});
  assert.equal(open.issues[0].prs[0].number,9);
  const closed=composeSnapshot({repository,issues:[{...issue,state:"closed"}],pulls:[pr],tree,publishedUsers:["alice"],autoLinks:{9:4}});
  assert.equal(closed.issues[0].prs[0].state,"merged");
});

import { mkdtempSync, mkdirSync, cpSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { starterFiles } from "../scripts/starter.mjs";

test("trusted push entry point verifies real Git tree and only closes through mocked GitHub API",()=>{
  const root=mkdtempSync(join(tmpdir(),"devverse-close-"));
  const origin=fileURLToPath(new URL("../",import.meta.url));
  const git=(...args)=>execFileSync("git",args,{cwd:root,encoding:"utf8",stdio:["ignore","pipe","pipe"],
    env:{...process.env,GIT_AUTHOR_NAME:"Test",GIT_AUTHOR_EMAIL:"test@example.invalid",GIT_COMMITTER_NAME:"Test",GIT_COMMITTER_EMAIL:"test@example.invalid"}}).trim();
  try {
    cpSync(join(origin,"scripts"),join(root,"scripts"),{recursive:true});
    git("init","-q");git("add","scripts");git("commit","-qm","trusted initial main");
    const before=git("rev-parse","HEAD");
    const folder=join(root,"profiles","alice");mkdirSync(folder,{recursive:true});
    const generated=starterFiles("alice");generated["index.html"]=generated["index.html"].replaceAll("Your Name",profile.name).replace("Your role or focus",profile.role).replace("A short introduction.",profile.bio);
    for(const [name,data] of Object.entries(generated))writeFileSync(join(folder,name),data);
    git("add","profiles");git("commit","-qm","fictional accepted portfolio");
    const after=git("rev-parse","HEAD");
    const db={pr:{...pr,merge_commit_sha:after,changed_files:files.length},issue,comments:[],writes:[],
      changes:files.map(name=>({filename:"profiles/alice/"+name,status:"added"}))};
    writeFileSync(join(root,"fixture.json"),JSON.stringify(db));
    writeFileSync(join(root,"event.json"),JSON.stringify({ref:"refs/heads/main",before,after,forced:false,repository:{private:false,full_name:repo}}));
    const bin=join(root,"bin");mkdirSync(bin);
    writeFileSync(join(bin,"gh"),`#!/usr/bin/env node
const fs=require("fs"),args=process.argv.slice(2),f=process.env.FIXTURE,d=JSON.parse(fs.readFileSync(f)),p=args[1],method=args[args.indexOf("--method")+1],paged=args.includes("--paginate");
if(args[0]!=="api")throw Error("unexpected");
let result;
if(p.includes("/commits/")&&p.includes("/pulls?"))result=[d.pr];
else if(p.endsWith("/pulls/9"))result=d.pr;
else if(p.includes("/pulls/9/files?"))result=d.changes;
else if(p.includes("/issues?"))result=d.issue.state==="open"?[d.issue]:[];
else if(p.endsWith("/issues/4/comments?per_page=100"))result=d.comments;
else if(p.endsWith("/issues/4"))result=d.issue;
else if(p.endsWith("/issues/4/comments")&&method==="POST"){
 const data=JSON.parse(fs.readFileSync(0,"utf8"));d.comments.push({user:{login:"github-actions[bot]"},body:data.body});d.writes.push("POST comment");result={};
}else throw Error("Unexpected "+p);
if(method==="PATCH"){
 const data=JSON.parse(fs.readFileSync(0,"utf8"));d.issue={...d.issue,...data};d.writes.push("PATCH issue");result=d.issue;
}
if(method!=="GET")fs.writeFileSync(f,JSON.stringify(d));
console.log(JSON.stringify(paged?[result]:result));
`,{mode:0o755});
    const env={...process.env,PATH:bin+":"+process.env.PATH,FIXTURE:join(root,"fixture.json"),GITHUB_EVENT_PATH:join(root,"event.json"),
      GITHUB_EVENT_NAME:"push",GITHUB_REF:"refs/heads/main",GITHUB_REPOSITORY:repo,GITHUB_SHA:after};
    const run=()=>execFileSync(process.execPath,["scripts/close-merged.mjs"],{cwd:root,env,encoding:"utf8",timeout:30000});
    assert.match(run(),/issue #4 closed as Completed/);
    run();
    const final=JSON.parse(readFileSync(env.FIXTURE,"utf8"));
    assert.deepEqual(final.writes,["POST comment","PATCH issue"]);
    assert.equal(final.issue.state,"closed");
    assert.equal(final.issue.state_reason,"completed");
  }finally{rmSync(root,{recursive:true,force:true});}
});
