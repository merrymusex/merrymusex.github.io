#!/usr/bin/env python3
"""Generate an offline/local Explore index: python3 scripts/build_explore.py."""
import json
import subprocess
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path

class Title(HTMLParser):
    def __init__(self):
        super().__init__(); self.inside = False; self.parts = []
    def handle_starttag(self, tag, attrs):
        if tag == 'title': self.inside = True
    def handle_endtag(self, tag):
        if tag == 'title': self.inside = False
    def handle_data(self, data):
        if self.inside: self.parts.append(data)

def first_commit(root, path):
    """Oldest commit for this path in local HEAD history, not file mtime."""
    try:
        shallow = subprocess.check_output(['git', 'rev-parse', '--is-shallow-repository'], cwd=root, text=True, stderr=subprocess.DEVNULL).strip()
        if shallow != 'false': return None
        result = subprocess.check_output(['git', 'log', '--full-history', '--format=%cI', 'HEAD', '--', path], cwd=root, text=True, stderr=subprocess.DEVNULL).splitlines()
        if not result: return None
        return datetime.fromisoformat(result[-1]).astimezone(timezone.utc).isoformat().replace('+00:00','Z')
    except (OSError, subprocess.CalledProcessError, ValueError):
        return None

def build(root):
    pages = []
    for p in sorted((root / 'mix').rglob('*')):
        relative = p.relative_to(root)
        if not p.is_file() or p.is_symlink() or p.suffix.lower() not in ('.html', '.htm'):
            continue
        if any(part.startswith('.') for part in relative.parts): continue
        parser = Title(); parser.feed(p.read_text(encoding='utf-8', errors='replace'))
        pages.append({'path': relative.as_posix(), 'title': ''.join(parser.parts).strip() or p.stem.replace('_',' ').replace('-',' '), 'createdAt': first_commit(root, relative.as_posix())})
    pages.sort(key=lambda p: p['createdAt'] or '', reverse=True)
    (root / 'mix/pages.json').write_text(json.dumps(pages, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return pages

if __name__ == '__main__':
    print(f'Indexed {len(build(Path(__file__).resolve().parents[1]))} pages.')
