// Pure rules shared by the local exercises and GitSensei. No dependencies.
export const files = ["index.html", "style.css", "script.js", "profile.json"];
export const maxFileBytes = 24 * 1024;
export const username = value => typeof value === "string" &&
  /^(?=.{1,39}$)[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.toLowerCase())
    ? value.toLowerCase() : null;

function text(value, min, max) {
  return typeof value === "string" && value.trim().length >= min &&
    value.length <= max && !/[\u0000-\u001f\u007f]/.test(value);
}

export function validateProfile(profile, owner) {
  const errors = [];
  if (!profile || typeof profile !== "object" || Array.isArray(profile))
    return ["profile.json must contain a JSON object."];
  const expected = ["username", "name", "role", "bio", "skills"];
  if (Object.keys(profile).sort().join(",") !== expected.sort().join(","))
    errors.push("Use only username, name, role, bio and skills in profile.json.");
  if (!username(owner) || profile.username !== username(owner))
    errors.push("username must match your GitHub handle in lowercase.");
  if (!text(profile.name, 2, 60)) errors.push("Name: 2–60 characters.");
  if (!text(profile.role, 2, 80)) errors.push("Role: 2–80 characters.");
  if (!text(profile.bio, 8, 180)) errors.push("Bio: 8–180 characters.");
  if (!Array.isArray(profile.skills) || profile.skills.length < 1 ||
    profile.skills.length > 8 || profile.skills.some(skill => !text(skill,1,24)))
    errors.push("Skills: 1–8 short strings (max 24 characters each).");
  return errors;
}

export function triageIssue(issue, duplicate = false) {
  const owner = username(issue?.user?.login);
  if (!owner || !/^\[Portfolio\]/i.test(issue?.title || ""))
    return { skip: true };
  const body = issue.body || "";
  const consent = /\[x\]\s*I will only publish information I am comfortable sharing\./i.test(body);
  const legacy = /### Portfolio mission\s+Add or update my portfolio/i.test(body);
  const plan = /### What will you add\?\s+([^#\s][^\r\n]*)/i.test(body);
  const ownFolder = /\[x\]\s*I will edit only my own folder and wait for review\./i.test(body);
  const folder = "profiles/" + owner + "/";
  if (duplicate) return { label: "duplicate", folder,
    comment: "You already have an open portfolio issue. Continue that issue instead of claiming another folder." };
  if (!consent || !ownFolder || !(plan || legacy)) return { label: "needs-info", folder,
    comment: "Please use the Add my portfolio issue form and confirm the public-information checklist before proceeding." };
  return { label: "portfolio", folder,
    comment: `Welcome @${issue.user.login}! Your workspace is **\`${folder}\`**.

Copy only the four portfolio files from \`template/\` into that folder (not its README). Edit your name, role, about, skills and project links. The GitHub avatar and icons are automatic. Set the JSON username to \`${owner}\`. Only these four files should change.

1. Fork and clone the repository.
2. Create a branch.
3. Copy and customize your files.
4. Commit, push and open a PR with \`Closes #${issue.number}\`.

Don't edit the shared index or another student's folder. A human review is required before publishing.` };
}

export function validateChanges(changes, owner) {
  const user = username(owner);
  if (!user || !Array.isArray(changes) || changes.length === 0)
    return ["No valid student changes found."];
  const allowed = new Set(files.map(name => `profiles/${user}/${name}`));
  const errors = [];
  for (const change of changes) {
    if (!allowed.has(change.filename) || !["added", "modified"].includes(change.status) || change.previous_filename)
      errors.push("Disallowed change: " + String(change.filename).replace(/[\r\n]/g," ").replace(/@/g,"＠").slice(0,200));
  }
  return errors;
}

export function linkedIssue(body = "") {
  const matches = body.split(/\r?\n/).map(line => line.trim().match(/^Closes\s+#([1-9]\d*)$/i)).filter(Boolean);
  return matches.length === 1 && Number.isSafeInteger(Number(matches[0][1])) ? Number(matches[0][1]) : null;
}
