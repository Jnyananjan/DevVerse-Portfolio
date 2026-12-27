// Derive the first accepted non-placeholder metadata date from main's
// first-parent history. No invented date if history is incomplete.
import { execFileSync } from "node:child_process";
import { profileFromHtml } from "./profile-html.mjs";
import { isStarterProfile, validateProfile, username } from "./rules.mjs";
export function firstPublishedAt(root, owner) {
  if (username(owner) !== owner) return undefined;
  const run = (...args) => execFileSync("git", args, {
    cwd: root, encoding:"utf8", stdio:["ignore","pipe","ignore"], maxBuffer:8*1024*1024
  }).trim();
  try {
    if (run("rev-parse","--is-shallow-repository") !== "false") return undefined;
    const file = "profiles/" + owner + "/index.html";
    const legacy = "profiles/" + owner + "/profile.json";
    const commits = run("log","--first-parent","--reverse","--format=%H%x09%cI","--",file,legacy);
    for (const line of commits.split("\n")) {
      const [sha,date] = line.split("\t");
      if (!/^[a-f0-9]{40}$/.test(sha) || !Number.isFinite(Date.parse(date))) continue;
      try {
        let profile;
        try { profile=profileFromHtml(run("show",sha+":"+file),owner); }
        catch { profile=JSON.parse(run("show",sha+":"+legacy)); }
        if (!isStarterProfile(profile,owner) && !validateProfile(profile,owner).length)
          return new Date(date).toISOString();
      } catch { /* deletion or previous invalid metadata */ }
    }
  } catch { /* no Git history, e.g. a ZIP or local test fixture */ }
  return undefined;
}
