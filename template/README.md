# Publish your portfolio

![Original illustrated guide: request a folder, fork, branch, edit, commit and open a pull request.](../docs/workshop-flow.svg)

<img src="../docs/checker-buddy.svg" width="44" alt="Checker Buddy"> **Checker Buddy** guides you through the checks.

## Using GitHub in your browser

1. [Open a portfolio issue](https://github.com/Jnyananjan/DevVerse-Portfolio/issues/new?template=portfolio.yml). Wait for the instructor to merge your folder setup PR.
2. On the original repository, click **Fork → Create fork**. Already forked? Click **Sync fork → Update branch** in your fork first.
3. In your fork, click the branch dropdown (usually `main`). Type `feature/portfolio-update` and select **Create branch**.
4. Open `profiles/your-github-username/`. Click the pencil to edit `index.html` and `profile.json` with your real public details. Your username and avatar are already set. CSS and JS are optional. No files to copy.
5. Click **Commit changes** for each file, keeping your new branch selected.
6. Click **Compare & pull request**, or **Pull requests → New pull request → compare across forks**. Base: original repository's `main`. Head: your fork's `feature/portfolio-update`. Describe your change and submit. Checker Buddy matches your open portfolio issue automatically. If multiple issues match, ask the instructor and use `Closes #12` with your actual issue number.
7. Open **Checks** in the PR. Read Checker Buddy's results and fix any errors on the same branch. After instructor review and merge, Checker Buddy marks your issue Completed; your portfolio appears on the [live website](https://jnyananjan.github.io/DevVerse-Portfolio/).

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

Open **http://127.0.0.1:8000** and select your portfolio. Use Ctrl+C to stop; restart after editing. If your profile is missing, finish the placeholder fields in `profile.json`. The build also flags invalid data. This is local only and does not publish anything.

Commit and push from the same branch:

```sh
git add profiles/YOUR-HANDLE
git commit -m "Add my portfolio"
git push -u origin feature/portfolio-update
```

Open the PR using step 6. Only edit your own four files, not shared pages or workflows.

## Optional mini-missions

- **Project card:** Add a personal project with its real link to your portfolio.
- **Bug fix:** Correct a typo or improve the mobile layout in your own folder.
- **Review buddy:** Read a consenting classmate's PR, then leave one helpful review comment. Never approve or merge on the instructor's behalf.

For another change, open a new portfolio issue after the previous one is closed and make a fresh branch from your synced fork.
