Merry Muse — independent pages

index.html     About (default homepage)
research.html  Research
Projects       Links to Merry Muse’s GitHub repositories
explore.html   Explore: automatically lists HTML pages in mix/
contact.html   Contact
style.css      Shared visual style
site.js        Shared top navigation and introduction; active label follows page
explore-clean.js  Explore listing and search (active script)
assets/        Shared images
mix/           Add your HTML pages and supporting assets here

Edit each HTML file to maintain that section independently.
Edit site.js to update the common navigation or introduction once for all pages.
Upload all included files to the repository root and commit.

Local preview:
python3 scripts/build_explore.py
python3 -m http.server 8000
Open http://localhost:8000/ .

Online Explore discovers committed mix/ HTML pages automatically.
The generated mix/pages.json is a fallback snapshot; do not edit it manually.
The Pages workflow does not change the existing deployment source. It only
performs a custom deployment if the repository is already configured for Actions.
A ZIP contains no Git history; unknown first dates remain blank until Git history
is available. In a full Git clone, regenerate with --require-history.
