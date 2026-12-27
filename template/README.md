# Publish your portfolio

1. [Open a portfolio issue](https://github.com/Jnyananjan/DevVerse-Portfolio/issues/new?template=portfolio.yml). Wait for the instructor to merge your setup PR.
2. Click **Fork → Create fork**. Already have a fork? Click **Sync fork → Update branch** first.
3. In your fork, click the branch dropdown (usually `main`). Create a branch such as `feature/portfolio-update`.
4. Open `profiles/your-github-username/`. Edit `index.html` and `profile.json` with your details. CSS and JavaScript are optional. Your avatar and username are already set. No files to copy.
5. For each edited file, click **Commit changes** and commit to your new branch.
6. Click **Compare & pull request**. Base: instructor's `main`. Compare: your fork's new branch. In the description, replace the example with your actual issue number: `Closes #12`. Submit the PR.
7. Wait for GitSensei checks and instructor review. Once merged, your portfolio appears on the [live website](https://jnyananjan.github.io/DevVerse-Portfolio/).

### Prefer Git on your laptop?

After forking and syncing, replace YOUR-HANDLE with your GitHub username:

```sh
git clone https://github.com/YOUR-HANDLE/DevVerse-Portfolio.git
cd DevVerse-Portfolio
git switch -c feature/portfolio-update
# Edit your four files inside profiles/YOUR-HANDLE/
git add profiles/YOUR-HANDLE
git commit -m "Add my portfolio"
git push -u origin feature/portfolio-update
```

Open the PR on GitHub as described in step 6. Only edit your own folder; do not change shared files.
