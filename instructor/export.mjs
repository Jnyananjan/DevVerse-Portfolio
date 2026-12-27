// Local, read-only export. stdout is the snapshot; no token or issue/PR bodies are saved.
import { execFileSync, spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { matchClaim, isCompletionComment } from "../scripts/claims.mjs";
import { files, linkedIssue, username } from "../scripts/rules.mjs";

const repoPattern = /^[\w.-]+\/[\w.-]+$/;
const officialRepo = "Jnyananjan/DevVerse-Portfolio";
const officialFeed = "https://jnyananjan.github.io/DevVerse-Portfolio/profiles.json";
function command(args) {
  return JSON.parse(execFileSync("gh", args, { encoding: "utf8", maxBuffer: 10 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] }));
}
function checkResult(repo, number) {
  const result = spawnSync("gh", ["pr", "checks", String(number), "--repo", repo, "--json", "name,workflow,bucket"], {
    encoding: "utf8", maxBuffer: 1024 * 1024, stdio: ["ignore", "pipe", "ignore"]
  });
  // gh may return 1 on failing checks or 8 for pending checks even with valid JSON.
  const parsed = JSON.parse(result.stdout || "[]");
  return Array.isArray(parsed) ? checkBucket(parsed) : "unknown";
}
const api = endpoint => command(["api", endpoint, "--method", "GET"]);
const all = endpoint => command(["api", endpoint, "--method", "GET", "--paginate", "--slurp"]).flat();

export function checkBucket(checks) {
  const matches = checks.filter(x => /checker buddy|gitsensei/i.test(x.workflow || "") && /review|validat/i.test(x.name || ""));
  if (!matches.length) return "unknown";
  if (matches.some(c => ["fail", "cancel"].includes(c.bucket))) return "failed";
  if (matches.some(c => c.bucket === "pending")) return "pending";
  if (matches.every(c => c.bucket === "pass")) return "passed";
  return "unknown";
}

export function claimNumber(pr,issues,autoLinks={}) {
  if (pr.head?.repo?.full_name && pr.base?.repo?.full_name &&
      pr.head.repo.full_name.toLowerCase()===pr.base.repo.full_name.toLowerCase() &&
      /^(starter|maintainer)\//.test(pr.head?.ref || "")) return null;
  const manual=linkedIssue(pr.body || "");
  if (manual) return manual;
  if (Number.isSafeInteger(autoLinks[pr.number])) return autoLinks[pr.number];
  return matchClaim(pr,issues).issue?.number ?? null;
}

export function composeSnapshot({ repository, issues, pulls, tree, publishedUsers, capturedAt = new Date().toISOString(), checks = {}, autoLinks = {} }) {
  const paths = new Set(tree.filter(x => x.type === "blob" && x.mode === "100644").map(x => x.path));
  const published = publishedUsers === null ? null : new Set(publishedUsers.map(username).filter(Boolean));
  const rows = issues.filter(issue => !issue.pull_request && /^\[Portfolio\]/i.test(issue.title || "") && username(issue.user?.login))
    .map(issue => {
      const user = username(issue.user.login);
      const prs = pulls.filter(pr => pr.base?.ref === repository.default_branch && username(pr.user?.login) === user && claimNumber(pr,issues,autoLinks) === issue.number)
        .map(pr => ({ number: pr.number, state: pr.merged_at ? "merged" : pr.state === "open" ? "open" : "closed", check: checks[pr.number] || "unknown" }));
      const setup = pulls.filter(pr => pr.base?.ref === repository.default_branch && pr.head?.repo?.full_name?.toLowerCase() === repository.full_name.toLowerCase() &&
          pr.head?.ref === "starter/" + user && (pr.body || "").split(/\r?\n/).includes("Refs #" + issue.number))
        .map(pr => ({ number: pr.number, state: pr.merged_at ? "merged" : pr.state === "open" ? "open" : "closed", check: checks[pr.number] || "unknown" }));
      return {
        number: issue.number, user, state: issue.state,
        labels: issue.labels.map(l => l.name).filter(x => ["portfolio", "beginner", "needs-info", "duplicate", "needs-help"].includes(x)),
        folderReady: files.every(file => paths.has("profiles/" + user + "/" + file)),
        live: published === null ? null : published.has(user),
        prs, setup,
      };
    });
  return { schema: 1, repository: repository.full_name, capturedAt, publicationVerified: published !== null, issues: rows };
}

async function loadPublished(feed) {
  if (!feed) return null;
  try {
    const url = new URL(feed);
    if (url.protocol !== "https:" || url.username || url.password) throw Error("HTTPS feed only");
    const response = await fetch(url, { signal: AbortSignal.timeout(10000), redirect: "error", cache: "no-store" });
    if (!response.ok) throw Error("HTTP " + response.status);
    const records = await response.json();
    if (!Array.isArray(records) || records.some(x => !username(x?.username))) throw Error("Invalid profile feed");
    return records.map(x => x.username);
  } catch {
    console.error("Could not verify live publication. The snapshot will display that as unknown.");
    return null;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const repo = args[0] && !args[0].startsWith("--") ? args.shift() : officialRepo;
  let feed = repo.toLowerCase() === officialRepo.toLowerCase() ? officialFeed : null;
  let output = null;
  if (!repoPattern.test(repo)) throw Error("Invalid owner/repository");
  while (args.length) {
    const [flag,value] = args.splice(0,2);
    if (!value || !["--site-url","--out"].includes(flag)) throw Error("Usage: node instructor/export.mjs [owner/repo] [--site-url https://…/profiles.json] [--out filename.json]");
    if (flag === "--site-url") feed = value;
    if (flag === "--out") output = value;
  }
  const repository = api("repos/" + repo);
  const branch = api("repos/" + repo + "/branches/" + encodeURIComponent(repository.default_branch));
  const tree = api("repos/" + repo + "/git/trees/" + branch.commit.commit.tree.sha + "?recursive=1");
  if (tree.truncated) throw Error("Git tree is truncated; cannot verify folder readiness.");
  const issues = all("repos/" + repo + "/issues?state=all&per_page=100");
  const pulls = all("repos/" + repo + "/pulls?state=all&per_page=100");
  const checks = {};
  const autoLinks = {};
  // Closed claims with a verified bot marker retain their automatic PR link.
  // Only read relevant comments; do not include comment bodies in the snapshot.
  for (const issue of issues.filter(i=>!i.pull_request && i.state==="closed" && /^\[Portfolio\]/i.test(i.title || "") && username(i.user?.login))) {
    const candidates=pulls.filter(pr=>pr.merged_at && pr.base?.ref===repository.default_branch && username(pr.user?.login)===username(issue.user.login) && !linkedIssue(pr.body || ""));
    if (!candidates.length) continue;
    try {
      const notes=all("repos/"+repo+"/issues/"+issue.number+"/comments?per_page=100");
      for (const pr of candidates) if (notes.some(c=>isCompletionComment(c,pr.number))) autoLinks[pr.number]=issue.number;
    } catch { /* unavailable link remains unknown */ }
  }
  // Check only open linked portfolio PRs; avoid requesting unrelated repositories.
  for (const pr of pulls) {
    if (pr.state !== "open" || !(claimNumber(pr,issues,autoLinks) || /^starter\//.test(pr.head?.ref || ""))) continue;
    try {
      checks[pr.number] = checkResult(repo, pr.number);
    } catch {
      // No check result is safer than inventing a successful check.
      checks[pr.number] = "unknown";
    }
  }
  const json = JSON.stringify(composeSnapshot({ repository, issues, pulls, tree: tree.tree, publishedUsers: await loadPublished(feed), checks, autoLinks }), null, 2) + "\n";
  if (output) {
    writeFileSync(output, json, "utf8");
    console.error("Snapshot written to " + output);
  } else process.stdout.write(json);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch(err => { console.error(err.message + "\nEnsure GitHub CLI is installed and run gh auth status."); process.exitCode = 1; });
}
