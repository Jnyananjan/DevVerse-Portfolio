# DevVerse · Class Portfolio

Learn GitHub by publishing your own portfolio. Plain HTML, CSS and JavaScript. No frameworks, API keys or npm installs.

**[Live directory](https://jnyananjan.github.io/DevVerse-Portfolio/) · [Student guide](template/README.md) · [Request your folder](https://github.com/Jnyananjan/DevVerse-Portfolio/issues/new?template=portfolio.yml)**

## Start here

[![Illustrated contribution steps](docs/workshop-flow.svg)](template/README.md)

Checker Buddy prepares the three starter files for your GitHub handle. The instructor must merge the setup PR before you fork or sync. Unfinished starter profiles stay off the website. Your finished work is published only after instructor review. Edit index.html once; the build extracts the visible name, role, About and skills and generates the public JSON automatically. Checker Buddy automatically matches your open claim to your portfolio PR and marks it Completed after merge; Pages publication is checked separately.

## Preview locally

Requires Node.js. From your cloned repository, run:

```sh
node scripts/preview.mjs
```

Open http://127.0.0.1:8000. Stop with Ctrl+C. Preview and validation use only your laptop, not hosted Actions minutes.

## Workshop files

```
profiles/<your-handle>/  # edit index.html; CSS/JS optional
template/                # starter and student guide
scripts/                 # Checker Buddy, preview and build
tests/                   # regression tests
```

Complete your own portfolio, then try the optional mini-missions in the [student guide](template/README.md).

## Community

[Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md) · [Help](SUPPORT.md)

## Instructor notes

[Open the local instructor dashboard guide](instructor/README.md) to track Requested, Folder ready, PR submitted, Published and Needs help across multiple workshop repositories. No student tracking data is deployed.

- Review consent, public information, and each setup PR before merging it; students edit only their own folder.
- Require review and protect main. After the first real **Checker Buddy review** check has run successfully on the new main, go to Settings → Branches → main protection → Require status checks to pass, and select that exact check. GitHub repository settings cannot be changed by this PR. Owner bypass remains available for maintenance; never use it to merge a failed student PR. Read the HTML/CSS/JS before merging: folder and metadata checks do not prove student code is safe.
- In **Settings → Pages**, select **GitHub Actions**. Reviewed merges trigger the site build, which generates the directory automatically. Never publish an unreviewed branch.
- If automatic PR creation is unavailable, open the setup compare link from Checker Buddy. To refresh an existing open issue, run the issue workflow manually on `main` with its issue number.
- Standard hosted runners are free for public repos ([GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)). Private workflow guards prevent hosted jobs from consuming the private allowance.
- The directory sorts by the first valid profile accepted into main when full Git history is available. Dates are omitted if history is unavailable.
- Local verification: `node --test tests/*.test.mjs` and `node scripts/demo.mjs`. No GitHub credentials are needed.

<img src="docs/checker-buddy.svg" width="48" alt="Scout, Checker Buddy mascot"> The assistant is named **Checker Buddy** in workflow messages; GitHub displays the native account `github-actions[bot]`.

## License

The DevVerse workshop code and documentation are available under the [MIT License](LICENSE). Bundled fonts retain their respective SIL Open Font Licenses ([DM Sans](fonts/DM-Sans-OFL.txt), [Newsreader](fonts/Newsreader-OFL.txt)). Personal profile content, photos, brand assets and third-party materials remain subject to their respective rights; the MIT license does not grant permission to reuse these separately.
