import test from "node:test";
import assert from "node:assert/strict";
import { username,validateProfile,validateChanges,linkedIssue,triageIssue } from "../scripts/rules.mjs";

const person = {username:"alice",name:"Alice A",role:"Web developer",bio:"Building my first portfolio.",skills:["HTML","CSS"]};
const issue = {number:12,user:{login:"Alice"},title:"[Portfolio] Alice",body:"### What will you add?\n\nMy first portfolio.\n\n- [x] I will only publish information I am comfortable sharing.\n- [x] I will edit only my own folder and wait for review."};
test("GitHub handle is canonical and path-safe",()=>{
  assert.equal(username("Alice"),"alice");
  for(const x of ["../alice","a--b","alice/other","a-","",null,"a".repeat(40)]) assert.equal(username(x),null);
});
test("issue allocates only authenticated user's folder",()=>{
  const result=triageIssue(issue);
  assert.equal(result.label,"portfolio");
  assert.equal(result.folder,"profiles/alice/");
  assert.match(result.comment,/matches issue #12/);
});
test("missing consent, duplicates and unrelated issues stay unclaimed",()=>{
  assert.equal(triageIssue({...issue,body:""}).label,"needs-info");
  assert.equal(triageIssue({...issue,body:issue.body.replace("[x] I will edit", "[ ] I will edit")}).label,"needs-info");
  assert.equal(triageIssue({...issue,body:issue.body.replace("### What will you add?\n\nMy first portfolio.", "### Portfolio mission\n\nAdd or update my portfolio")}).label,"portfolio");
  assert.equal(triageIssue(issue,true).label,"duplicate");
  assert.equal(triageIssue({...issue,title:"Bug"}).skip,true);
});
test("own four files pass while global edits and another person's folder fail",()=>{
  assert.deepEqual(validateChanges(["index.html","style.css","script.js","profile.json"].map(f=>({filename:"profiles/alice/"+f,status:"added"})),"Alice"),[]);
  for(const filename of ["index.html","profiles/bob/index.html",".github/workflows/pr-bot.yml","profiles/alice/../bob/index.html","profiles/alice/extra.js"])
    assert.equal(validateChanges([{filename,status:"modified"}],"Alice").length,1);
});
test("reject deletions, renames and symlink-like unauthorized paths",()=>{
  for(const status of ["removed","renamed"]) assert.equal(validateChanges([{filename:"profiles/alice/index.html",status}],"Alice").length,1);
  assert.equal(validateChanges([{filename:"profiles/alice/index.html",status:"added",previous_filename:"outside.html"}],"Alice").length,1);
});
test("profile metadata validates exact user identity and public-only fields",()=>{
  assert.deepEqual(validateProfile(person,"alice"),[]);
  assert.ok(validateProfile({...person,username:"bob"},"alice").length);
  assert.ok(validateProfile({...person,email:"test@example.com"},"alice").length);
  assert.ok(validateProfile({...person,skills:[42]},"alice").length);
});
test("require exactly one explicit issue link",()=>{
  assert.equal(linkedIssue("Changes made\nCloses #12\n"),12);
  assert.equal(linkedIssue("Closes #12\nCloses #13"),null);
  assert.equal(linkedIssue("Closes other/repo#12"),null);
});
