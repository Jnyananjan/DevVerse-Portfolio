# Publish your portfolio

![Original illustrated guide: request a folder, fork, branch, edit, commit and open a pull request.](../docs/workshop-flow.svg)

<img src="../docs/checker-buddy.svg" width="44" alt="Checker Buddy"> **Checker Buddy** guides you through the checks.

## Using GitHub in your browser

1. [Open a portfolio issue](https://github.com/Jnyananjan/DevVerse-Portfolio/issues/new?template=portfolio.yml). Wait for Checker Buddy's ready notification on main.
2. On the original repository, click **Fork → Create fork**. Already forked? Click **Sync fork → Update branch** in your fork first.
3. In your fork, click the branch dropdown (usually `main`). Type `feature/portfolio-update` and select **Create branch**.
4. Open `profiles/your-github-username/`. Click the pencil to edit only `index.html` with your real public details: name (h1), role, About paragraph (8–180 characters), project and skills. Project links are optional. Follow the numbered EDIT comments for examples and where each detail appears. Keep the role, about and skills classes. Your username and avatar are already set. CSS and JS are optional. The directory reads your HTML automatically; no JSON to edit and no files to copy. GitHub is automatic. For Instagram, enter your own handle in `data-instagram=""` (leave blank to hide the link); logos appear automatically.
5. Click **Commit changes** for each file, keeping your new branch selected.
6. Click **Compare & pull request**, or **Pull requests → New pull request → compare across forks**. Base: original repository's `main`. Head: your fork's `feature/portfolio-update`. Describe your change and submit. Checker Buddy matches your open portfolio issue automatically. If multiple issues match, ask the instructor and use `Closes #12` with your actual issue number.
7. Open **Checks** in the PR. Read Checker Buddy's results and fix any errors on the same branch. After instructor review and merge, Checker Buddy marks your issue Completed; your portfolio appears on the [live website](https://jnyananjan.github.io/DevVerse-Portfolio/).

### Add a project (no icon code)

A project does not need a published repository or website. Change the title and description in this non-clickable card:

```html
<div class="project" data-icon="code">
  <div>
    <h3>My project</h3>
    <p>A short description.</p>
  </div>
</div>
```

If you already started with an older linked card and don't have a real URL, change the opening `<a class="project" href="#">` to `<div class="project">` and replace its closing arrow and `</a>` with `</div>`. Keep the project title and description.

If you do have a real public project URL, use this linked version instead:

```html
<a class="project" href="https://github.com/YOUR-HANDLE/YOUR-PROJECT" data-icon="code">
  <div>
    <h3>My project</h3>
    <p>A short description.</p>
  </div>
  <span class="arrow">↗</span>
</a>
```

The icon appears automatically. Leave `data-icon` as it is, omit it for the default, or choose `hardware`, `web`, `app` or `design`. No SVG or icon downloads.

## Using Git on your laptop

These commands work in Git Bash, PowerShell, macOS Terminal and Linux Terminal. Install [Git](https://git-scm.com/downloads) first if needed. Run each command separately; if one fails, stop and ask for help.

In the examples, replace `YOUR-HANDLE` with your actual GitHub username (lowercase for your profile folder).

### 1. Request your folder and fork

- Open the [portfolio issue](https://github.com/Jnyananjan/DevVerse-Portfolio/issues/new?template=portfolio.yml) and wait for Checker Buddy's ready notification on main.
- Visit the [original repository](https://github.com/Jnyananjan/DevVerse-Portfolio), click **Fork → Create fork**.
- If you already have a fork, open it and click **Sync fork → Update branch** before continuing. Do not discard existing work if GitHub reports a conflict.

### 2. Clone your fork

Open your terminal in the folder where you want to keep the project.

```sh
git --version
git clone https://github.com/YOUR-HANDLE/DevVerse-Portfolio.git
cd DevVerse-Portfolio
git remote -v
```

`origin` should point to your fork, not the original repository.

If Git asks for your identity when committing, configure your own name and the email associated with GitHub (use your GitHub noreply email if you want to keep your email private):

```sh
git config user.name "Your Name"
git config user.email "YOUR-GITHUB-EMAIL"
```

Already cloned? Skip the clone command. After syncing your fork in the browser, open your local repository and run the following only when `git status` shows a clean working tree:

```sh
git switch main
git pull --ff-only origin main
```

### 3. Create your own branch

```sh
git switch -c feature/portfolio-update
git branch --show-current
```

The second command should print `feature/portfolio-update`. Never work directly on `main`. If that branch already exists for a previous contribution, choose a fresh name and use it consistently in the later commands.

### 4. Edit your portfolio

Open `profiles/YOUR-HANDLE/index.html` in your editor and follow the numbered EDIT comments. Change your name, role, About (8–180 characters), skills, and project details. Project links are optional. Only edit your own folder. No JSON edits needed.

If you have VS Code and its terminal command enabled, you can open the whole project with:

```sh
code .
```

Optional preview (requires Node.js):

```sh
node scripts/preview.mjs
```

Open **http://127.0.0.1:8000** and select your portfolio. Stop with Ctrl+C; restart after editing. An unfinished starter will stay hidden. This is a local preview only.

### 5. Review and commit

```sh
git status
git diff
git add profiles/YOUR-HANDLE/index.html
```

If you also edited your own CSS or JavaScript, stage those files before committing:

```sh
git add profiles/YOUR-HANDLE/style.css profiles/YOUR-HANDLE/script.js
```

Now review what will be committed, then commit it:

```sh
git diff --cached
git commit -m "Add my portfolio"
```

Do not use `git add .` for this workshop: stage only your own files.

### 6. Push your branch

```sh
git push -u origin feature/portfolio-update
```

If prompted, sign in through Git's GitHub authentication flow. Never paste a password or token into an issue or PR.

### 7. Open a pull request (PR)

On GitHub, open your fork and click **Compare & pull request**. If the button is missing, go to the original repository's [Pull requests](https://github.com/Jnyananjan/DevVerse-Portfolio/pulls) → **New pull request → compare across forks**.

Select:

- Base repository: `Jnyananjan/DevVerse-Portfolio`
- Base branch: `main`
- Head repository: `YOUR-HANDLE/DevVerse-Portfolio`
- Compare branch: `feature/portfolio-update`

Title: `Add my portfolio`. In the description, briefly say what you changed. Checker Buddy finds your open claim automatically. If it asks you to identify the issue, use `Closes #12` with your own real issue number. Click **Create pull request**. Do not merge it yourself.

If you already have GitHub CLI installed and signed in (`gh auth status`), you can optionally open the same PR from your terminal instead of the website:

```sh
gh pr create --repo Jnyananjan/DevVerse-Portfolio --base main --head YOUR-HANDLE:feature/portfolio-update --title "Add my portfolio" --body "Completed my portfolio."
```

### 8. Fix feedback and finish

Open the PR's **Checks** tab and read Checker Buddy's result. If a change is requested, edit the file on the same branch, then run:

```sh
git status
git add profiles/YOUR-HANDLE/index.html
git commit -m "Address review feedback"
git push
```

The existing PR updates automatically; do not create another one for the same change. If feedback requires changes to your own CSS or JavaScript, stage those changed files too.

When the instructor merges your PR, Checker Buddy marks the claim Completed. After Pages deploys, your profile appears in the [live directory](https://jnyananjan.github.io/DevVerse-Portfolio/).

## Optional mini-missions

- **Project card:** Add a personal project to your portfolio, with a real public link if available.
- **Bug fix:** Correct a typo or improve the mobile layout in your own folder.
- **Review buddy:** Read a consenting classmate's PR, then leave one helpful review comment. Never approve or merge on the instructor's behalf.

For another change, open a new portfolio issue after the previous one is closed and make a fresh branch from your synced fork.
