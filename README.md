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

1. Once the instructor opens the workshop to the class, go to **Issues → New issue → Add my portfolio**. Describe what you plan to add and confirm the publication checklist.
2. GitSensei uses your authenticated GitHub username to suggest `profiles/<your-handle-lowercase>/`. It adds the `portfolio` and `beginner` labels and comments with the workflow. Creating multiple issues will not create multiple folders. In private demo mode, read the local dry-run output or ask the instructor for your folder.
3. Fork the public repository, clone your fork and create a branch (replace the handle):

```sh
git clone https://github.com/YOUR-HANDLE/DevVerse-Portfolio.git
cd DevVerse-Portfolio
git switch -c portfolio/YOUR-HANDLE
```

On Windows PowerShell:

```powershell
New-Item -ItemType Directory -Force "profiles/YOUR-HANDLE"
Copy-Item template/index.html,template/style.css,template/script.js,template/profile.json "profiles/YOUR-HANDLE/"
```

On Linux/macOS:

```sh
mkdir -p profiles/YOUR-HANDLE
cp template/index.html template/style.css template/script.js template/profile.json profiles/YOUR-HANDLE/
```

Use your actual GitHub handle in lowercase. If this is an update to your existing folder, edit it rather than recopying.

Do not copy the starter README into your own folder.

4. In `index.html`, change the title, h1, role, about, skills, project title and URL. GitHub avatars, usernames, link and prebuilt icons work automatically; there is no icon or image upload needed. Keep `style.css` and `script.js` as provided, or experiment with them when you are comfortable. In `profile.json`, set your public name, handle, role, bio and skills so the directory can find you. **Do not edit the shared index, another student folder or workflows.** Preview locally with the build command above.
5. Stage only your folder and publish your branch:

```sh
git add profiles/YOUR-HANDLE
git commit -m "Add my portfolio"
git push -u origin portfolio/YOUR-HANDLE
```

Open a PR against the instructor's main branch; use the provided PR template and replace its issue number with a real `Closes #12` line. GitSensei checks your folder ownership, linked issue, exact four files, regular file modes, size and metadata. Open the PR Checks tab to see the read-only validation summary. GitSensei never executes contributor code or automatically merges. GitHub may require approval for the first fork workflow run. Fix failed checks and request instructor review.

## Instructor checklist

Before making the repository public, review all existing history, profiles, issues and PRs for personal/private information, remove anything that should not be public, and obtain consent from every student whose work will be included. Private repositories may have fork restrictions; for now use the owner account or a branch for demonstration. Do not invite students or publish without their consent.

When you choose to launch publicly:
- Verify standard `ubuntu-latest` runners and public visibility before running automation.
- Pre-create labels `portfolio`, `beginner`, `needs-info`, `duplicate` (the issue bot will also create these safely).
- In **Settings → Pages**, select **GitHub Actions** as the source. Run *Publish reviewed portfolios* once on main. Future reviewed portfolio merges trigger a rebuild and deployment. If Pages is not enabled or available, continue local preview.
- Require instructor review and protect main where your plan permits. Review all HTML/CSS/JS manually before merging; automatic checks enforce folder boundaries and basic metadata, not that arbitrary web code is harmless. Never deploy unreviewed student branches.
- Use the issue/PR history to teach collaboration; no shared student JSON file needs manual editing. The build generates a listing from approved `profile.json` files, so it won't introduce merge conflicts.

### Why no custom form backend?

A GitHub issue form gives us required fields, a real author identity, issue history and a discussion thread. GitSensei reads the event's authenticated author, not a username entered in a text field. Each student's own metadata is kept in their folder. DevVerse can later collect issues and PRs centrally across repositories.

**Status:** live workshop exercise, not the full DevVerse platform. Main is protected; review student HTML, CSS and JavaScript before merging. The PR check is read-only and does not require a privileged fork event.
