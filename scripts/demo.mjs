import { triageIssue, validateChanges, validateProfile } from "./rules.mjs";
import { matchClaim } from "./claims.mjs";
const author = "demo-student";
const issue = {
  user: { login: author },
  title: "[Portfolio] Demo student",
  number: 1,
  state:"open", created_at:"2020-01-01T00:00:00Z", labels:[{name:"portfolio"},{name:"beginner"}],
  body: "### What will you add?\n\nMy first portfolio.\n\n- [x] I will only publish information I am comfortable sharing.\n- [x] I will edit only my own folder and wait for review."
};
const result = triageIssue(issue);
console.log("\n1. Demo issue created\n2. Checker Buddy label:", result.label, "\n3. Bot response:\n"+result.comment);
const changes = ["index.html","style.css","script.js","profile.json"].map(name =>
  ({ filename: result.folder+name, status: "added" }));
const profile = { username:author,name:"Demo Student",role:"Web learner",bio:"Practising my first Git contribution.",skills:["HTML","CSS","JavaScript"] };
const errors = [...validateChanges(changes,author),...validateProfile(profile,author)];
const match=matchClaim({user:{login:author},body:"Add portfolio",created_at:"2020-01-02T00:00:00Z"},[issue]);
console.log("\n4. Valid PR automatically matched issue #"+match.issue?.number, errors.length||!match.issue?"FAILED":"PASSED");
console.log("5. Attempt to edit global index.html:", validateChanges([{filename:"index.html",status:"modified"}],author)[0]);
console.log("\n6. Instructor can review and merge approved work; then the directory is rebuilt.\nThis simulation made no GitHub API calls, ran no hosted jobs and did not publish anything.");
if (errors.length) process.exitCode = 1;
