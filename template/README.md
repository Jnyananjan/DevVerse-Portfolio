# Your first portfolio

1. [Create an issue](https://github.com/Jnyananjan/DevVerse-Portfolio/issues/new?template=portfolio.yml) and wait for GitSensei to assign your folder.
2. Fork this repository, clone your fork, and create a branch.
3. Copy **only** `index.html`, `style.css`, `script.js` and `profile.json` into your assigned folder, `profiles/your-github-username/` (lowercase).
4. Edit:
   - `index.html`: name, role, about, skills and project links. The icons and GitHub photo are automatic.
   - `profile.json`: username, name, role, bio and skills.
   - `style.css` and `script.js`: optional personalization; the starter already works.
5. From the repository root, run `node scripts/build.mjs`, then `python -m http.server 8000 --bind 127.0.0.1 --directory dist`. Open http://localhost:8000.
6. Commit only your own folder, push your branch, and open a PR with `Closes #<your-issue-number>`. Wait for review.

Don't copy this README into your portfolio. Your folder should contain exactly four files. No API key, icon downloads, or npm install is needed.

[Full workshop guide](../README.md)
