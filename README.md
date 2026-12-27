# DevVerse • Class Portfolio
A beginner-friendly Git and GitHub workshop where every student publishes their own small portfolio through an issue, branch, commit and PR. No framework, database, API key, npm install or AI service is required. The website uses plain HTML, CSS and JavaScript. Automation scripts use Node's standard library.

**Live:** [Class portfolio directory](https://jnyananjan.github.io/DevVerse-Portfolio/) · [Quick start](template/README.md)

## Preview locally (no hosted Actions minutes)

Requires Node.js (already installed if you use Node development) and Python 3. From a cloned repository:

```sh
node --test tests/*.test.mjs
node scripts/demo.mjs
node scripts/build.mjs
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open http://localhost:8000 in your browser. On Windows, use `py -m http.server 8000 --bind 127.0.0.1 --directory dist` if `python` is not recognized. Stop with Ctrl+C. The demo prints an issue response, a valid PR, and a rejected edit to the shared homepage. No network or credentials are needed.

All hosted workflow jobs explicitly skip private repositories; **do not remove these guards while your included compute allowance is exhausted.** When the repository is private, the GitHub bot cannot comment automatically without a runner; use the local simulation. This repository is now public, so the normal workflows run on standard public hosted runners. Standard hosted runners are free on public repos under [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions).

## Directory

```
index.html, style.css, script.js    # shared directory (instructor only)
template/                          # starter HTML/CSS/JS and profile.json
profiles/
  jnyananjan/                       # instructor example
  <your-github-handle>/             # one unique student folder
scripts/                           # build, bots, local simulation
tests/                             # regression tests
.github/
  ISSUE_TEMPLATE/portfolio.yml
  PULL_REQUEST_TEMPLATE.md
  workflows/                       # issues, PR review, Pages (public-only)
```

## Mission 01: Publish your portfolio

[**Start here: step-by-step student guide**](template/README.md)

Issue → automatic folder setup → fork → branch → edit → commit → pull request → review → publish.

GitSensei uses your GitHub username to generate the four files. The instructor merges the setup PR into main; unfinished profiles remain hidden from the site. You do not copy the template yourself.

## Instructor checklist

Before making the repository public, review all existing history, profiles, issues and PRs for personal/private information, remove anything that should not be public, and obtain consent from every student whose work will be included. Private repositories may have fork restrictions; for now use the owner account or a branch for demonstration. Do not invite students or publish without their consent.

When you choose to launch publicly:
- Verify standard `ubuntu-latest` runners and public visibility before running automation.
- Pre-create labels `portfolio`, `beginner`, `needs-info`, `duplicate` (the issue bot will also create these safely).
- In **Settings → Pages**, select **GitHub Actions** as the source. Run *Publish reviewed portfolios* once on main. Future reviewed portfolio merges trigger a rebuild and deployment. If Pages is not enabled or available, continue local preview.
- Review and merge each GitSensei setup PR to allocate the folder. If Actions cannot open a setup PR, use the compare link in its issue comment and create the PR yourself. For an existing open issue, run **GitSensei issue coach → Run workflow** on main with its issue number.
- Require instructor review and protect main where your plan permits. Review all HTML/CSS/JS manually before merging; automatic checks enforce folder boundaries and basic metadata, not that arbitrary web code is harmless. Never deploy unreviewed student branches.
- Use the issue/PR history to teach collaboration; no shared student JSON file needs manual editing. The build generates a listing from approved `profile.json` files, so it won't introduce merge conflicts.

### Why no custom form backend?

A GitHub issue form gives us required fields, a real author identity, issue history and a discussion thread. GitSensei reads the event's authenticated author, not a username entered in a text field. Each student's own metadata is kept in their folder. DevVerse can later collect issues and PRs centrally across repositories.

**Status:** live workshop exercise, not the full DevVerse platform. Main is protected; review student HTML, CSS and JavaScript before merging. The PR check is read-only and does not require a privileged fork event.
