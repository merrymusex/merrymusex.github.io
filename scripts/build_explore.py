#!/usr/bin/env python3
"""Build Explore from real HTML titles and first Git commit dates."""
import json
import re
import subprocess
from collections import Counter
from datetime import datetime, timezone
from html import escape
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TITLE_PATTERN = re.compile(r'<title(?:\s[^>]*)?>.*?</title\s*>', re.I | re.S)

class Title(HTMLParser):
    def __init__(self):
        super().__init__(); self.inside = False; self.parts = []
    def handle_starttag(self, tag, attrs):
        if tag == 'title': self.inside = True
    def handle_endtag(self, tag):
        if tag == 'title': self.inside = False
    def handle_data(self, data):
        if self.inside: self.parts.append(data)

def git(root, *args):
    return subprocess.check_output(['git', *args], cwd=root, text=True, stderr=subprocess.PIPE).strip()

def first_commit(root, path):
    # First appearance of this exact path; a copied variant is a separate page.
    result = git(root, 'log', '--full-history', '--format=%cI', 'HEAD', '--', path).splitlines()
    if not result: return None
    return datetime.fromisoformat(result[-1]).astimezone(timezone.utc).isoformat().replace('+00:00', 'Z')

def title_for(p, html):
    parser = Title(); parser.feed(html)
    title = ''.join(parser.parts).strip() or p.stem.replace('_', ' ').replace('-', ' ')
    # The two existing CSRankings pages share the same original document title.
    # Detect the actual configuration feature, not a hard-coded file path.
    if re.search(r'cs\s*rankings', title, re.I) and ('Research Intelligence' in title or 'University Explorer' in title or 'Research Atlas' in title):
        dynamic = bool(re.search(r'id=[\"\']geo-dialog[\"\']|Configure geography', html, re.I))
        title = 'CSRankings | Research Intelligence (Dynamic)' if dynamic else 'CSRankings | Research Intelligence'
    return title

def build(root=ROOT, fix_html=True):
    if git(root, 'rev-parse', '--is-shallow-repository') != 'false':
        raise SystemExit('Full Git history required: git fetch --unshallow')
    pages = []
    for p in sorted((root / 'mix').rglob('*')):
        rel = p.relative_to(root)
        if not p.is_file() or p.is_symlink() or p.suffix.lower() not in ('.html', '.htm') or any(part.startswith('.') for part in rel.parts):
            continue
        html = p.read_text(encoding='utf-8', errors='replace')
        title = title_for(p, html)
        if fix_html and TITLE_PATTERN.search(html):
            old = Title(); old.feed(html)
            if ''.join(old.parts).strip() != title and title.startswith('CSRankings | Research Intelligence'):
                p.write_text(TITLE_PATTERN.sub(lambda _: '<title>'+escape(title)+'</title>', html, count=1), encoding='utf-8')
        pages.append({'path': rel.as_posix(), 'title': title, 'createdAt': first_commit(root, rel.as_posix())})
    # Prevent any remaining identical titles without losing separate links.
    counts = Counter(p['title'] for p in pages)
    for page in pages:
        if counts[page['title']] > 1:
            page['title'] += ' — ' + page['path'].removeprefix('mix/')
    pages.sort(key=lambda p: (p['createdAt'] is None, -(datetime.fromisoformat(p['createdAt']).timestamp()) if p['createdAt'] else 0, p['title'].casefold(), p['path']))
    manifest = root / 'mix/pages.json'
    manifest.write_text(json.dumps(pages, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    for p in pages:
        print(f"{p['createdAt'] or 'UNCOMMITTED':20}  {p['title']}  ({p['path']})")
    print(f'Indexed {len(pages)} pages.')
    if any(p['createdAt'] is None for p in pages):
        print('New uncommitted pages: commit them first, then rerun to obtain real first-commit dates.')
    return pages

if __name__ == '__main__':
    build()
