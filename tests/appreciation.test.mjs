import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { profileFromHtml } from "../scripts/profile-html.mjs";
import { starterFiles } from "../scripts/starter.mjs";
import { appreciationBody, appreciationMarker, appreciateMerged, verifyLivePortfolio } from "../scripts/celebrate-merged.mjs";

const repo="Jnyananjan/DevVerse-Portfolio",sha="a".repeat(40),owner="alice";
const html=starterFiles(owner)["index.html"].replaceAll("Your Name","Alice Example").replace("Your role or focus","Student developer").replace("A short introduction.","Practicing Git and coding.");
const profile=profileFromHtml(html,owner);
const pr={number:12,user:{login:owner,type:"User"},state:"closed",merged:true,merged_at:"2026-12-28T00:00:00Z",merge_commit_sha:sha,merged_by:{login:"Jnyananjan"},base:{ref:"main",repo:{full_name:repo}},head:{repo:{full_name:owner+"/DevVerse-Portfolio"},ref:"feature/update"},changed_files:1};
function fixture({comments=[],live=true,changed=[{filename:"profiles/alice/index.html",status:"modified"}],complete=true,ancestor=true}={}) {
  const writes=[];
  const api=async(method,endpoint,data)=>{
    if(method==="GET"&&endpoint.startsWith("issues/12/comments"))return comments;
    if(method==="GET"&&endpoint.startsWith("pulls/12/files"))return changed;
    if(method==="POST"&&endpoint==="issues/12/comments"){
      writes.push(data.body);comments.push({user:{login:"devverse-checker-buddy[bot]"},body:data.body});
      return {user:{login:"devverse-checker-buddy[bot]"},html_url:"https://github.com/"+repo+"/pull/12#issuecomment-1"};
    }
    throw Error("Unexpected endpoint "+endpoint);
  };
  const opts={pr,repo,repoOwner:"Jnyananjan",api,isAncestor:()=>ancestor,verifyProfile:async()=>complete?profile:null,verifyLive:async()=>live};
  return {writes,opts};
}
test("exact appreciation only after verified publication; replay never duplicates",async()=>{
  const f=fixture();
  assert.equal((await appreciateMerged(f.opts)).state,"posted");
  assert.equal((await appreciateMerged(f.opts)).state,"already");
  assert.deepEqual(f.writes,[appreciationMarker(12)+"\n🎉 Hooray, @alice!\n\nYour portfolio is officially part of DevVerse! You’ve successfully completed the fork → branch → commit → pull request journey.\n\nGreat work, developer! Keep building and keep contributing. 🚀\n\n[View your portfolio](https://jnyananjan.github.io/DevVerse-Portfolio/profiles/alice/)"]);
  assert.equal(f.writes[0],appreciationBody(owner,12));
});
test("no comment on unmerged, owner rehearsal, off-folder, unpublished, missing or invalid profiles",async()=>{
  for(const [config,replacement] of [
    [{},{...pr,merged:false}],
    [{},{...pr,user:{login:"Jnyananjan",type:"User"}}],
    [{},{...pr,merged_by:{login:"someone-else"}}],
    [{},{...pr,head:{repo:{full_name:repo},ref:"starter/alice"}}],
    [{changed:[{filename:"index.html",status:"modified"}]},pr],
    [{live:false},pr],
    [{complete:false},pr],
    [{ancestor:false},pr],
  ]){
    const f=fixture(config);
    await appreciateMerged({...f.opts,pr:replacement});
    assert.equal(f.writes.length,0);
  }
});
test("only verified live HTML and roster metadata qualifies",async()=>{
  const get=async(url)=>url.endsWith("profiles.json")?{status:200,json:async()=>[{...profile,publishedAt:null}]}:{status:200,text:async()=>html};
  assert.equal(await verifyLivePortfolio(profile,get),true);
  assert.equal(await verifyLivePortfolio(profile,async()=>({status:404})),false);
  assert.equal(await verifyLivePortfolio(profile,async url=>url.endsWith("profiles.json")?{status:200,json:async()=>[]}:{status:200,text:async()=>html}),false);
  assert.equal(await verifyLivePortfolio(profile,async url=>url.endsWith("profiles.json")?{status:200,json:async()=>[profile]}:{status:200,text:async()=>html.replaceAll("Alice Example","Other person")}),false);
});
test("dedicated appreciation job runs after deployment, with explicit read token and only App PR-write",()=>{
 const yml=readFileSync(new URL("../.github/workflows/pages.yml",import.meta.url),"utf8");
 const notify=yml.split("  notify-ready:")[1].split("  celebrate:")[0];
 const celebrate=yml.split("  celebrate:")[1];
 const bot=readFileSync(new URL("../scripts/github-bot.mjs",import.meta.url),"utf8");
 const pr=readFileSync(new URL("../.github/workflows/pr-bot.yml",import.meta.url),"utf8");
 assert.match(celebrate,/needs: deploy/);
 assert.match(celebrate,/pull-requests: read/);
 assert.match(celebrate,/permission-pull-requests: write/);
 assert.doesNotMatch(celebrate,/permission-contents: write|permission-issues: write/);
 assert.match(celebrate,/run: node scripts\/celebrate-merged\.mjs/);
 assert.match(notify,/permission-issues: write/);
 assert.doesNotMatch(notify,/permission-pull-requests: write/);
 assert.doesNotMatch(bot,/await celebratePublished/);
 assert.doesNotMatch(pr,/CHECKER_BUDDY_PRIVATE_KEY|CHECKER_BUDDY_TOKEN/);
});
test("denied App PR comment is reported without retrying or failing the Pages job",async()=>{
 const f=fixture();let attempts=0;
 const result=await appreciateMerged({...f.opts,api:async(method,...args)=>{
  if(method==="POST"){attempts++;throw Error("Resource not accessible by integration (HTTP 403)");}
  return f.opts.api(method,...args);
 }});
 assert.equal(result.state,"permission-required");
 assert.equal(attempts,1);
 assert.equal(f.writes.length,0);
});
