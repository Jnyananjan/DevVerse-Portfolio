// Provision exact trusted starter files; never write student content or create a branch.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { files, username, maxFileBytes, validateChanges } from "./rules.mjs";

export const starterBranch = owner => {
  if (!username(owner)) throw new Error("Invalid GitHub username");
  return "starter/" + username(owner);
};
export function starterFiles(owner) {
  owner = username(owner);
  if (!owner) throw new Error("Invalid GitHub username");
  const root = new URL("../template/", import.meta.url);
  return Object.fromEntries(files.map(name => {
    let content = readFileSync(new URL(name, root), "utf8");
    if (name === "index.html") {
      content = content.replaceAll("your-github-handle", owner);
    }
    if (Buffer.byteLength(content) > maxFileBytes || !content.length) throw new Error("Invalid starter file");
    return [name, content];
  }));
}

export function setupChanges(changed, owner) {
  const errors = validateChanges(changed, owner);
  if (changed.length !== files.length || changed.some(x => x.status !== "added"))
    errors.push("A setup PR must add exactly the three starter files.");
  return errors;
}

// Only the trusted issue workflow calls this function with an App token.
// The setup flag is deliberately off until the owner approves the dedicated main rules.
// GitHub Contents write is repo-wide; the exact path/content checks here are code safeguards.
export async function provisionStarter({api, repo, owner, issueNumber, enabled=false}) {
  owner = username(owner);
  if (!owner || !Number.isSafeInteger(issueNumber) || issueNumber < 1)
    throw new Error("Invalid setup input");
  const folder = "profiles/" + owner;
  const url = "https://github.com/" + repo + "/tree/main/" + folder;
  for (let attempt=0; attempt<3; attempt++) {
    const current = await api("GET", "git/ref/heads/main");
    const sha = current.object.sha;
    if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error("Invalid main SHA");
    const main = await api("GET", "git/commits/" + sha);
    const mainTree = await api("GET", "git/trees/" + main.tree.sha + "?recursive=1");
    if (mainTree.truncated) throw new Error("Could not verify all main paths");
    const existing = mainTree.tree.filter(x=>x.path===folder || x.path.startsWith(folder+"/"));
    if (existing.length) {
      // Never overwrite, repair, or recreate an existing folder, even if incomplete.
      const complete = files.every(name=>existing.some(x=>x.path===folder+"/"+name&&x.type==="blob"&&x.mode==="100644"&&x.size>0&&x.size<=maxFileBytes));
      return complete ? {state:"ready",url} : {state:"waiting",reason:"Existing folder needs instructor review."};
    }
    if (!enabled) return {state:"waiting",reason:"Instructor is preparing the starter on main."};
    const generated=starterFiles(owner);
    // The workflow's immutable checkout must use the same exact template as live main.
    for (const name of files) {
      const raw=readFileSync(new URL("../template/"+name,import.meta.url));
      const hash=createHash("sha1").update("blob "+raw.length+"\0").update(raw).digest("hex");
      if (!mainTree.tree.some(x=>x.path==="template/"+name&&x.type==="blob"&&x.mode==="100644"&&x.sha===hash))
        return {state:"waiting",reason:"Template changed; rerun the issue workflow from current main."};
    }
    const tree = await api("POST", "git/trees", {
      base_tree:main.tree.sha,
      tree:Object.entries(generated).map(([name,content])=>({path:folder+"/"+name,mode:"100644",type:"blob",content}))
    });
    const commit = await api("POST","git/commits",{message:"Prepare portfolio starter for "+owner+" (Refs #"+issueNumber+")",tree:tree.sha,parents:[sha]});
    try {
      // Fast-forward only: no race can overwrite a concurrent contribution.
      await api("PATCH","git/refs/heads/main",{sha:commit.sha,force:false});
      return {state:"created",url};
    } catch {
      const fresh=await api("GET","git/ref/heads/main");
      if (fresh.object.sha === sha) return {state:"waiting",reason:"Main protection or write access requires instructor review."};
    }
  }
  return {state:"waiting",reason:"Main changed repeatedly; rerun the issue workflow."};
}
