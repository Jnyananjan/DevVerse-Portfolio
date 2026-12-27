# Instructor dashboard

This page stays local; the Pages build does not upload the `instructor/` directory. It does not store a GitHub token or send student data anywhere.

## Preview

Open `instructor/index.html` in your browser. Select **Import JSON** and choose `instructor/demo.json` to see a clearly labelled, fictitious example.

## Track the real workshop

With Node.js and GitHub CLI installed, sign in once with `gh auth login` if necessary. From the repository root:

```sh
node instructor/export.mjs --out ../devverse-snapshot.json
```

Import the resulting file into the dashboard. It reads issues, linked PRs, checks, actual starter paths on the default branch and the public profile directory. It exports only usernames, numbers, states and known workflow labels, not issue bodies, emails, GitHub tokens or PR descriptions. Refresh by exporting again; the newest snapshot per repository replaces the old one. Keep your exports outside the repository.

Multiple repos can be imported into the same view. To export another portfolio repository:

```sh
node instructor/export.mjs OWNER/REPO --site-url https://EXAMPLE.github.io/REPO/profiles.json --out ../other-snapshot.json
```

Omit `--site-url` if that repo has no equivalent public profile feed. Publication then stays unknown. The dashboard tracks workshop issues with the portfolio schema, not arbitrary activities or grades.

## Progress

- **Requested:** issue exists; starter folder is not on the default branch.
- **Folder ready:** three required files are present; student can edit.
- **PR submitted:** linked PR is open, or merged but publication hasn't been verified.
- **Published:** linked PR merged and the profile appears in the observed live directory. This does not prove the exact newest revision is deployed.
- **Needs help:** missing information, duplicate claim, failed checks, or a PR closed without merging.

Checker Buddy automatically matches eligible open claims by authenticated PR author. A recorded completion comment links the closed issue to the merged PR. The dashboard itself does not merge or modify repositories. If permissions, checks, or the live feed cannot be verified, the snapshot says so rather than granting credit.

## Required checks (owner setup after this PR is reviewed and merged)

On GitHub, open **Settings → Branches → main branch protection → Require status checks to pass before merging**. After the new Checker Buddy review job has successfully run on an actual student/setup PR, select its exact check name from the list and choose GitHub Actions as the source if offered. Optionally require the branch to be up to date. Keep pull requests, reviews and stale approval dismissal enabled.

GitHub accepts successful, skipped and neutral check results; never treat a skipped student validation as a pass. The maintainer-only path should be separate from student checks. The current owner/admin can bypass branch protection when explicitly necessary. If you disable all owner bypasses, owner-authored maintenance PRs will need an independent reviewer; do not change this until another reviewer is available. These settings are **not** enabled by this PR itself.

[Required status checks](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks) · [Branch protection](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
