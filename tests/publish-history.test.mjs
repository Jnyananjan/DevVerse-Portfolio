import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { firstPublishedAt } from "../scripts/publish-history.mjs";
import { starterFiles } from "../scripts/starter.mjs";

test("first accepted complete profile date, not starter or later update",()=>{
  const root=mkdtempSync(join(tmpdir(),"devverse-history-"));
  const git=(args,when)=>execFileSync("git",args,{cwd:root,stdio:"pipe",env:{...process.env,GIT_AUTHOR_NAME:"Test",GIT_AUTHOR_EMAIL:"test@example.invalid",GIT_COMMITTER_NAME:"Test",GIT_COMMITTER_EMAIL:"test@example.invalid",...(when?{GIT_AUTHOR_DATE:when,GIT_COMMITTER_DATE:when}:{})}});
  try{
    assert.equal(firstPublishedAt(root,"alice"),undefined);
    git(["init","-q"]);
    mkdirSync(join(root,"profiles/alice"),{recursive:true});
    const file=join(root,"profiles/alice/index.html");
    const start=starterFiles("alice")["index.html"];
    writeFileSync(file,start);git(["add","."]);git(["commit","-qm","starter"],"2020-01-01T12:00:00Z");
    assert.equal(firstPublishedAt(root,"alice"),undefined);
    writeFileSync(file,start.replaceAll("Your Name","Alice Example").replace("Your role or focus","Student developer").replace("A short introduction.","Learning Git and web development."));git(["add","."]);git(["commit","-qm","publish"],"2020-01-02T12:00:00Z");
    writeFileSync(file,start.replaceAll("Your Name","Alice Example").replace("Your role or focus","Web developer").replace("A short introduction.","Learning Git and web development."));git(["add","."]);git(["commit","-qm","update"],"2020-01-03T12:00:00Z");
    assert.equal(firstPublishedAt(root,"alice"),"2020-01-02T12:00:00.000Z");
    assert.equal(firstPublishedAt(root,"../bad"),undefined);
  }finally{rmSync(root,{recursive:true,force:true});}
});
