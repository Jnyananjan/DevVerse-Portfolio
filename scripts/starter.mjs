// Provision only an isolated, deterministic starter branch from trusted main.
// No user-supplied paths or contents and no direct pushes to main.
import { readFileSync } from "node:fs";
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
    if (name === "profile.json") {
      const profile = JSON.parse(content);
      profile.username = owner;
      content = JSON.stringify(profile, null, 2) + "\n";
    } else if (name === "index.html") {
      content = content.replaceAll("your-github-handle", owner);
    }
    if (Buffer.byteLength(content) > maxFileBytes || !content.length) throw new Error("Invalid starter file");
    return [name, content];
  }));
}

export function setupChanges(changed, owner) {
  const errors = validateChanges(changed, owner);
  if (changed.length !== files.length || changed.some(x => x.status !== "added"))
    errors.push("A setup PR must add exactly the four starter files.");
  return errors;
}

export async function provisionStarter({api, repo, owner, issueNumber, baseSha}) {
  owner = username(owner);
  const branch = starterBranch(owner);
  const ref = "refs/heads/" + branch;
  if (!Number.isSafeInteger(issueNumber) || issueNumber < 1 || !/^[a-f0-9]{40}$/.test(baseSha))
    throw new Error("Invalid setup input");
  // The live default branch is checked independently to avoid overwriting existing profiles.
  const current = await api("GET", "git/ref/heads/main");
  const main = await api("GET", "git/commits/" + current.object.sha);
  const mainTree = await api("GET", "git/trees/" + main.tree.sha + "?recursive=1");
  if (mainTree.truncated) throw new Error("Could not verify all main paths");
  if (mainTree.tree.some(x => x.path === "profiles/" + owner || x.path.startsWith("profiles/" + owner + "/")))
    return { state: "ready", url: "https://github.com/" + repo + "/tree/main/profiles/" + owner };
  const refs = await api("GET", "git/matching-refs/heads/starter/");
  const existing = refs.find(x => x.ref === ref);
  if (!existing) {
    if (refs.length >= 100) throw new Error("Starter branch limit reached; ask the instructor to clear completed setup branches.");
    const base = await api("GET", "git/commits/" + baseSha);
    const tree = await api("POST", "git/trees", {
      base_tree: base.tree.sha,
      tree: Object.entries(starterFiles(owner)).map(([name, content]) => ({
        path: "profiles/" + owner + "/" + name, mode: "100644", type: "blob", content
      }))
    });
    const commit = await api("POST", "git/commits", {
      message: "Prepare portfolio starter for " + owner,
      tree: tree.sha, parents: [baseSha]
    });
    // Atomic create only. Never replace a branch, student work or main.
    await api("POST", "git/refs", { ref, sha: commit.sha });
  }
  const prs = await api("GET", "pulls?state=open&base=main&head=" + encodeURIComponent(repo.split("/")[0] + ":" + branch));
  if (prs.length) return { state: "review", url: prs[0].html_url };
  const title = "Prepare portfolio for @" + owner;
  const body = "Checker Buddy generated the four starter files from the trusted template.\n\nRefs #" + issueNumber +
    "\n\nMerge after review to allocate the student's folder. Untouched starter metadata is excluded from the live website. This PR must not close the student's issue.";
  try {
    const pr = await api("POST", "pulls", { title, body, head: branch, base: "main" });
    return { state: "review", url: pr.html_url };
  } catch {
    // Some repos disallow Action-created PRs. The files are already prepared;
    // the instructor can open an ordinary PR without changing repository settings.
    return { state: "manual-review", url: "https://github.com/" + repo + "/compare/main..." + branch + "?expand=1&title=" + encodeURIComponent(title) + "&body=" + encodeURIComponent(body) };
  }
}
