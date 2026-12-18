# Merry Muse

Personal website for Merry Muse.

## Explore

Add a `.html` or `.htm` file under `mix/` (subdirectories are supported).
Its title comes from the document head; its creation date is the first Git
commit adding that exact path, in UTC. Add one or more of these tags to
the document head:

- **Knowledge** — study notes, reference material, research and explanations.
- **Creativity** — original visual work, art, design and interactive experiments.
- **Idea** — passing thoughts, personal reflections, inspirations, hypotheses and early concepts.

```html
<meta name="tags" content="Idea">
```

Tags can overlap, e.g. `content="Knowledge, Idea"`. All current Explore
pages declare their tags in their HTML. Explicit recognized tags override
the legacy fallback in `scripts/explore-categories.json`. New untagged
pages appear in All only. Tags are not displayed next to page titles.
When adding or renaming a page, keep its HTML metadata; do not edit the
generated manifest manually. Frontiers keeps its separate AI and Robotics tags.

### Publish (one-time setup)

In the existing GitHub repository, open Settings → Pages → Build and deployment
→ Source → **GitHub Actions**. Use the existing `explore-pages.yml` workflow;
do not create an additional workflow. If switching from branch publishing, run
that workflow manually once after the changes are pushed.

Every push to `main` builds the index with full Git history, tests the generator,
and deploys the HTML files and manifest together. No frontend GitHub API or
manual index edits are needed. An open Explore page refreshes its index every
60 seconds while visible and when returning to the tab. Deployment/CDN propagation
may take additional time. No automatic changes are made to your GitHub settings.

### Local preview

From the repository root:

```sh
python3 scripts/build_explore.py
python3 -m http.server 8000
```

Open http://localhost:8000/explore.html. Re-run the builder after local edits.
Before a new file is committed, its Git creation date is unknown. A source ZIP
without `.git` preserves verified dates already in `pages.json` but cannot infer
new dates. Do not edit the generated manifest manually.

### Files

- `index.html`, `research.html`, `contact.html`, `projects.html`: independent pages
- `site.js`, `style.css`, `assets/`: existing common navigation and visuals
- `explore.html`, `explore-clean.css`, `explore-clean.js`: Explore UI
- `mix/`: content pages and generated `pages.json`
- `scripts/`: index builder, legacy category map, regression tests
- `wander/`: existing hidden Wander feature
- `.github/workflows/explore-pages.yml`: single deployment workflow

Tests: `python3 -m unittest discover -s scripts -p 'test_*.py'` and
`node scripts/test_explore_ui.js`.
