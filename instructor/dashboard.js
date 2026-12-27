"use strict";
const $ = id => document.getElementById(id);
const model = globalThis.DevVerseDashboard;
const snapshots = new Map();
const stage = $("stage");
function option(text, value) {
  const element = document.createElement("option");
  element.textContent = text;
  element.value = value;
  return element;
}
for (const value of model.stages) stage.append(option(value, value));
function make(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function link(repo, path, text) {
  const a = make("a", text);
  a.href = "https://github.com/" + repo + "/" + path;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}
function render() {
  const items = [...snapshots.values()].flatMap(model.rows);
  const repositories = $("repository");
  const selection = repositories.value;
  repositories.replaceChildren(option("All repositories", ""));
  for (const name of snapshots.keys()) repositories.append(option(name, name));
  repositories.value = [...snapshots.keys()].includes(selection) ? selection : "";
  const cards = $("cards");
  cards.replaceChildren();
  for (const name of [...model.stages, "Needs help"]) {
    const card = make("div", undefined, "card");
    card.append(make("span", name), make("strong", String(items.filter(x => name === "Needs help" ? x.needsHelp : x.stage === name).length)));
    cards.append(card);
  }
  const visible = model.filterRows(items, $("search").value, stage.value, repositories.value, $("needs-help").checked);
  const rows = $("rows"); rows.replaceChildren();
  for (const row of visible.sort((a,b) => Number(b.needsHelp) - Number(a.needsHelp) || a.user.localeCompare(b.user))) {
    const tr = make("tr");
    const person = make("td");
    person.append(make("strong", "@" + row.user), make("small", row.repository));
    const stageCell = make("td");
    stageCell.append(make("span", row.stage, "pill " + (row.stage === "Published" ? "success" : "")));
    const notes = make("td", row.detail);
    if (row.needsHelp) notes.append(make("small", "Needs help", "alert"));
    const links = make("td", undefined, "links");
    links.append(link(row.repository, "issues/" + row.number, "Issue #" + row.number));
    if (row.latest) links.append(link(row.repository, "pull/" + row.latest.number, "PR #" + row.latest.number));
    if (row.setupPR) links.append(link(row.repository, "pull/" + row.setupPR.number, "Setup #" + row.setupPR.number));
    tr.append(person, stageCell, notes, links); rows.append(tr);
  }
  $("empty").hidden = visible.length > 0;
  $("empty").textContent = snapshots.size ? "No matching students." : "No snapshots imported.";
}
$("files").addEventListener("change", async event => {
  const errors = []; let added = 0;
  for (const file of event.target.files) {
    try {
      if (file.size > 5 * 1024 * 1024) throw Error("File exceeds 5 MB.");
      const parsed = JSON.parse(await file.text());
      const snapshot = model.validate(parsed);
      if (!snapshot.demo && [...snapshots.values()].some(s => s.demo)) snapshots.clear();
      if (snapshot.demo && [...snapshots.values()].some(s => !s.demo)) throw Error("Demo cannot be mixed with real snapshots.");
      const previous = snapshots.get(snapshot.repository);
      if (!previous || Date.parse(snapshot.capturedAt) >= Date.parse(previous.capturedAt)) snapshots.set(snapshot.repository, snapshot);
      added++;
    } catch (error) { errors.push(file.name + ": " + error.message); }
  }
  const last = [...snapshots.values()].sort((a,b) => Date.parse(b.capturedAt) - Date.parse(a.capturedAt))[0];
  const demo = last?.demo ? "DEMO — fictitious examples. " : "";
  const unknown = [...snapshots.values()].filter(x => !x.publicationVerified).length;
  $("notice").textContent = demo + (added ? snapshots.size + " repo snapshot(s). Latest export: " + new Date(last.capturedAt).toLocaleString() + ". " : "") +
    (unknown ? unknown + " repo(s) have unverified live publication. " : "") + errors.join(" ");
  event.target.value = "";
  render();
});
for (const id of ["search", "stage", "repository", "needs-help"]) $(id).addEventListener("input", render);
render();
