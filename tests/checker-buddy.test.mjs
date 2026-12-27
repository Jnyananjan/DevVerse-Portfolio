import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, cpSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { starterFiles } from "../scripts/starter.mjs";

for (const appMode of [false,true]) test("main-only ready sync "+(appMode?"uses App identity without editing legacy comments":"updates old directions")+", posts once, ignores invalid and duplicates",()=>{
  const root=mkdtempSync(join(tmpdir(),"checker-buddy-"));
  const origin=fileURLToPath(new URL("../",import.meta.url));
  try {
    cpSync(join(origin,"scripts"),join(root,"scripts"),{recursive:true});
    mkdirSync(join(root,"profiles","alice"),{recursive:true});
    for(const [file,body] of Object.entries(starterFiles("alice")))writeFileSync(join(root,"profiles","alice",file),body);
    const valid={number:4,title:"[Portfolio] Alice",user:{login:"Alice",type:"User"},body:"### What will you add?\n\nMy first portfolio.\n\n- [x] I will only publish information I am comfortable sharing.\n- [x] I will edit only my own folder and wait for review."};
    const issues=[valid,{...valid,number:5},{...valid,number:6,user:{login:"Bob",type:"User"},body:"missing consent"}];
    writeFileSync(join(root,"fixture.json"),JSON.stringify({issues,comments:[{id:1,user:{login:"github-actions[bot]"},body:"<!-- gitsensei:portfolio-issue -->\nGitSensei old copying instructions"}],writes:[]}));
    writeFileSync(join(root,"event.json"),JSON.stringify({repository:{private:false}}));
    const bin=join(root,"bin");mkdirSync(bin);
    writeFileSync(join(bin,"gh"),`#!/usr/bin/env node
const fs=require('fs'),args=process.argv.slice(2),fixture=process.env.FIXTURE, db=JSON.parse(fs.readFileSync(fixture)),endpoint=args[1], method=args.includes('--method')?args[args.indexOf('--method')+1]:'GET';
if(args[0]!=='api')throw Error('unexpected command');
if(endpoint.includes('issues?'))console.log(JSON.stringify([db.issues]));
else if(endpoint.includes('/issues/4/comments')&&method==='GET')console.log(JSON.stringify([db.comments]));
else if(method==='POST'||method==='PATCH'){
 const body=args[args.indexOf('-f')+1].slice(5);
 if(method==='PATCH')db.comments.find(c=>String(c.id)===endpoint.split('/').pop()).body=body;
 else db.comments.push({id:db.comments.length+1,user:{login:process.env.GH_TOKEN==='mock-app-token'?'devverse-checker-buddy[bot]':'github-actions[bot]'},body});
 db.writes.push(method);fs.writeFileSync(fixture,JSON.stringify(db));console.log('{}');
}else throw Error('unexpected endpoint '+endpoint);
`,{mode:0o755});
    const env={...process.env,PATH:bin+":"+process.env.PATH,FIXTURE:join(root,"fixture.json"),GITHUB_EVENT_PATH:join(root,"event.json"),GITHUB_REPOSITORY:"owner/repo",GITHUB_REF:"refs/heads/main",GH_TOKEN:"mock-native",CHECKER_BUDDY_TOKEN:appMode?"mock-app-token":""};
    const run=()=>execFileSync(process.execPath,["scripts/github-bot.mjs","sync"],{cwd:root,env,stdio:"pipe"});
    run();run();
    const db=JSON.parse(readFileSync(env.FIXTURE,"utf8"));
    assert.deepEqual(db.writes,appMode?["POST","POST"]:["PATCH","POST"]);
    const comments=appMode?db.comments.slice(1):db.comments;
    assert.match(comments[0].body,/Checker Buddy/);
    assert.match(comments[0].body,/Your folder is ready/);
    assert.match(comments[1].body,/checker-buddy:folder-ready/);
    if(appMode){assert.match(db.comments[0].body,/GitSensei old copying instructions/);assert.ok(comments.every(c=>c.user.login==="devverse-checker-buddy[bot]"));assert.ok(comments.every(c=>!c.body.includes("checker-buddy.svg")&&!c.body.includes("**Checker Buddy**")));} else {assert.ok(comments.every(c=>c.body.includes("checker-buddy.svg")));}

    assert.throws(()=>execFileSync(process.execPath,["scripts/github-bot.mjs","sync"],{cwd:root,env:{...env,GITHUB_REF:"refs/heads/fork"},stdio:"pipe"}));
  }finally{rmSync(root,{recursive:true,force:true});}
});
