# Mix → Explore

Add HTML/HTM files (including subdirectories) and commit them to GitHub. Explore reads each document's `<title>` and derives its first publication date from Git history. Do not edit `pages.json` manually; it is a generated snapshot. Duplicate titles are disambiguated by their relative paths.

On the public site, Explore discovers committed files dynamically and falls back to the generated snapshot if GitHub is unavailable. The workflow only publishes when the existing Pages source is GitHub Actions; it does not change repository settings. In branch publishing mode the built-in Pages deployment remains responsible for publishing.

For local preview, regenerate the index and serve the repository:

```sh
python3 scripts/build_explore.py
python3 -m http.server 8000
```

A downloaded ZIP does not contain Git history. Dates that cannot be verified remain unknown, rather than being inferred from archive timestamps. For a full local clone, run `python3 scripts/build_explore.py --require-history` after committing content.
