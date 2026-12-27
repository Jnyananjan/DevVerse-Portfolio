# Publish your portfolio

![Original illustrated guide: request a folder, fork, branch, edit, commit and open a pull request.](../docs/workshop-flow.svg)

<img src="../docs/checker-buddy.svg" width="44" alt="Checker Buddy"> **Checker Buddy** guides you through the checks.

## Using GitHub in your browser

1. [Open a portfolio issue](https://github.com/Jnyananjan/DevVerse-Portfolio/issues/new?template=portfolio.yml). Wait for the instructor to merge your folder setup PR.
2. On the original repository, click **Fork → Create fork**. Already forked? Click **Sync fork → Update branch** in your fork first.
3. In your fork, click the branch dropdown (usually `main`). Type `feature/portfolio-update` and select **Create branch**.
4. Open `profiles/your-github-username/`. Click the pencil to edit only `index.html` with your real public details: name (h1), role, About paragraph, project and skills. Follow the numbered EDIT comments for examples and where each detail appears. Keep the role, about and skills classes. Your username and avatar are already set. CSS and JS are optional. The directory reads your HTML automatically; no JSON to edit and no files to copy. GitHub is automatic. For Instagram, enter your own handle in `data-instagram=""` (leave blank to hide the link); logos appear automatically.
5. Click **Commit changes** for each file, keeping your new branch selected.
6. Click **Compare & pull request**, or **Pull requests → New pull request → compare across forks**. Base: original repository's `main`. Head: your fork's `feature/portfolio-update`. Describe your change and submit. Checker Buddy matches your open portfolio issue automatically. If multiple issues match, ask the instructor and use `Closes #12` with your actual issue number.
7. Open **Checks** in the PR. Read Checker Buddy's results and fix any errors on the same branch. After instructor review and merge, Checker Buddy marks your issue Completed; your portfolio appears on the [live website](https://jnyananjan.github.io/DevVerse-Portfolio/).

### Add a project (no icon code)

Copy this short block inside the Projects list, then change only your link, title and description:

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

Fork and sync first. Replace YOUR-HANDLE with your GitHub username:

```sh
git clone https://github.com/YOUR-HANDLE/DevVerse-Portfolio.git
cd DevVerse-Portfolio
git switch -c feature/portfolio-update
```

Edit your files in `profiles/YOUR-HANDLE/`, using your lowercase handle for the folder.

### Preview before submitting

Install Node.js if needed. From the repository folder:

```sh
node scripts/preview.mjs
```

Open **http://127.0.0.1:8000** and select your portfolio. Use Ctrl+C to stop; restart after editing. If your profile is missing, finish the placeholder fields in `index.html`. The build also flags invalid data. This is local only and does not publish anything.

Commit and push from the same branch:

```sh
git add profiles/YOUR-HANDLE
git commit -m "Add my portfolio"
git push -u origin feature/portfolio-update
```

Open the PR using step 6. Only edit your own portfolio files, not shared pages or workflows.

## Optional mini-missions

- **Project card:** Add a personal project with its real link to your portfolio.
- **Bug fix:** Correct a typo or improve the mobile layout in your own folder.
- **Review buddy:** Read a consenting classmate's PR, then leave one helpful review comment. Never approve or merge on the instructor's behalf.

For another change, open a new portfolio issue after the previous one is closed and make a fresh branch from your synced fork.
