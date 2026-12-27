// Shared, credential-free snapshot validation and progress derivation.
(function (root) {
  "use strict";
  const stages = ["Requested", "Folder ready", "PR submitted", "Published"];
  const handle = /^(?=.{1,39}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const repo = /^[\w.-]+\/[\w.-]+$/;
  const validNumber = n => Number.isSafeInteger(n) && n > 0;
  function cleanPulls(items) {
    if (!Array.isArray(items)) throw Error("Invalid PR list.");
    return items.map(pr => {
      if (!validNumber(pr.number) || !["open", "closed", "merged"].includes(pr.state)) throw Error("Invalid PR.");
      return { number: pr.number, state: pr.state, check: ["passed", "pending", "failed"].includes(pr.check) ? pr.check : "unknown" };
    }).sort((a,b) => b.number - a.number);
  }
  function validate(input) {
    if (input?.schema !== 1 || typeof input.repository !== "string" || !repo.test(input.repository) ||
        typeof input.capturedAt !== "string" || !Number.isFinite(Date.parse(input.capturedAt)) || !Array.isArray(input.issues))
      throw Error("Not a DevVerse snapshot.");
    return {
      schema: 1, repository: input.repository, capturedAt: input.capturedAt,
      demo: input.demo === true, publicationVerified: input.publicationVerified === true,
      issues: input.issues.map(i => {
        if (!validNumber(i.number) || typeof i.user !== "string" || !handle.test(i.user) ||
            !["open", "closed"].includes(i.state) || !Array.isArray(i.labels) || typeof i.folderReady !== "boolean")
          throw Error("Invalid issue.");
        return {
          number: i.number, user: i.user, state: i.state, labels: i.labels.filter(l => ["portfolio","beginner","needs-info","duplicate","needs-help"].includes(l)),
          folderReady: i.folderReady, live: input.publicationVerified === true && typeof i.live === "boolean" ? i.live : null,
          prs: cleanPulls(i.prs), setup: cleanPulls(i.setup),
        };
      }),
    };
  }
  function rows(snapshot) {
    return snapshot.issues.map(issue => {
      const latest = issue.prs[0];
      const setup = issue.setup.find(pr => pr.state === "open");
      let stage = issue.folderReady ? "Folder ready" : "Requested";
      let detail = issue.folderReady ? "Three files exist on default branch" : setup ? "Setup PR waiting for review" : "Waiting for folder";
      let needsHelp = issue.labels.some(x => ["needs-info", "duplicate", "needs-help"].includes(x));
      if (latest?.state === "open") {
        stage = "PR submitted";
        detail = latest.check === "passed" ? "Checks passed; human review still needed" :
          latest.check === "failed" ? "Checks failed" : latest.check === "pending" ? "Checks pending" : "Check status unverified";
        needsHelp ||= latest.check === "failed";
      } else if (latest?.state === "merged") {
        stage = issue.live === true && issue.folderReady ? "Published" : "PR submitted";
        detail = stage === "Published" ? "Merged PR; profile present in live directory" :
          issue.live === null ? "Merged PR; live directory unavailable" : "Merged PR; profile not yet listed";
      } else if (latest?.state === "closed") {
        needsHelp = true; detail = "PR closed without merging";
      }
      if (setup?.check === "failed") { needsHelp = true; detail = "Setup checks failed"; }
      if (issue.state === "closed" && !latest) { needsHelp = true; detail = "Issue closed without linked PR"; }
      if (issue.labels.includes("duplicate")) detail = "Duplicate claim";
      if (issue.labels.includes("needs-info")) detail = "Issue needs information";
      return { ...issue, repository: snapshot.repository, stage, detail, needsHelp, latest, setupPR: setup };
    });
  }
  function filterRows(items, search, stage, repository, needsHelp) {
    const query = search.trim().toLowerCase();
    return items.filter(x => (!query || [x.user, x.repository, String(x.number)].some(v => v.toLowerCase().includes(query))) &&
      (!stage || x.stage === stage) && (!repository || x.repository === repository) && (!needsHelp || x.needsHelp));
  }
  const model = { validate, rows, filterRows, stages };
  if (typeof module !== "undefined" && module.exports) module.exports = model;
  else root.DevVerseDashboard = model;
})(globalThis);
