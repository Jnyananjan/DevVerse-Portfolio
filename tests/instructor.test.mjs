import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { composeSnapshot, checkBucket } from "../instructor/export.mjs";
import { files } from "../scripts/rules.mjs";
const require = createRequire(import.meta.url);
const model = require("../instructor/model.js");
const example = require("../instructor/demo.json");

test("fictitious demo covers all four stages and needs help", () => {
  const rows = model.rows(model.validate(example));
  assert.equal(rows.length,5);
  assert.deepEqual(rows.slice(0,4).map(row => row.stage),model.stages);
  assert.equal(rows.filter(row=>row.needsHelp).length,1);
  assert.equal(model.filterRows(rows,"example-review","","",false).length,1);
  assert.equal(model.filterRows(rows,"","","example/devverse-demo",true).length,1);
});
test("closed PR does not award completion; known live directory required", () => {
  const i = { ...example.issues[3], prs:[{ number:7,state:"closed",check:"passed" }] };
  assert.equal(model.rows(model.validate({...example,issues:[i]}))[0].stage,"Folder ready");
  assert.equal(model.rows(model.validate({...example,issues:[i]}))[0].needsHelp,true);
  const merged = {...i,prs:[{number:7,state:"merged",check:"passed"}]};
  assert.equal(model.rows(model.validate({...example,publicationVerified:false,issues:[merged]}))[0].stage,"PR submitted");
});
test("composeSnapshot includes only linked own portfolio metadata, no issue body or PR body", ()=>{
  const issue={number:4,user:{login:"Alice"},title:"[Portfolio] Alice",state:"open",labels:[{name:"portfolio"},{name:"private"}],body:"sensitive content"};
  const pulls=[
    {number:8,user:{login:"Alice"},body:"Closes #4",state:"open",base:{ref:"main"}},
    {number:9,user:{login:"Bob"},body:"Closes #4",state:"open",base:{ref:"main"}},
    {number:5,user:{login:"github-actions[bot]"},body:"Refs #4",state:"open",head:{repo:{full_name:"OWNER/REPO"},ref:"starter/alice"},base:{ref:"main"}},
  ];
  const snapshot=composeSnapshot({repository:{full_name:"owner/repo",default_branch:"main"},issues:[issue,{...issue,title:"bug"}],pulls,
    tree:files.map(name=>({type:"blob",mode:"100644",path:"profiles/alice/"+name})),publishedUsers:null,checks:{8:"failed"}});
  assert.equal(snapshot.issues.length,1);
  const row=snapshot.issues[0];
  assert.equal(row.folderReady,true);
  assert.equal(row.live,null);
  assert.deepEqual(row.prs,[{number:8,state:"open",check:"failed"}]);
  assert.equal(row.setup[0].number,5);
  assert.deepEqual(row.labels,["portfolio"]);
  assert.ok(!JSON.stringify(snapshot).includes("sensitive content"));
  assert.equal(model.rows(model.validate(snapshot))[0].needsHelp,true);
});
test("missing and skipped checks never count as verified success", ()=>{
  const name="checker-buddy-review", workflow="Checker Buddy review";
  assert.equal(checkBucket([{name,workflow,bucket:"pass"}]),"passed");
  assert.equal(checkBucket([{name,workflow,bucket:"fail"}]),"failed");
  assert.equal(checkBucket([{name,workflow,bucket:"pending"}]),"pending");
  assert.equal(checkBucket([{name,workflow,bucket:"skipping"}]),"unknown");
  assert.equal(checkBucket([]),"unknown");
});
test("invalid imports reject malicious repository/user names", ()=>{
  assert.throws(()=>model.validate({...example,repository:"https://notgithub.example"}));
  assert.throws(()=>model.validate({...example,issues:[{...example.issues[0],user:"<script>"}]}));
});
