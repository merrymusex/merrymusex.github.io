#!/usr/bin/env python3
"""Generate a static Explore index. Never modify content pages or invent dates."""
import argparse
import hashlib
import json
import re
import subprocess
from datetime import datetime, timezone
from html import unescape
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def git(root, *args):
    return subprocess.check_output(['git', *args], cwd=root, text=True, stderr=subprocess.PIPE).strip()

def full_history(root):
    try:
        return (Path(git(root, 'rev-parse', '--show-toplevel')).resolve() == root.resolve()
                and git(root, 'rev-parse', '--is-shallow-repository') == 'false'
                and bool(git(root, 'rev-parse', 'HEAD')))
    except (OSError, subprocess.CalledProcessError):
        return False

def first_commit(root, path):
    # First addition of this exact path; copies/variants are independent pages.
    result = git(root, 'log', '--full-history', '--no-renames', '--topo-order', '--diff-filter=A', '--format=%cI', 'HEAD', '--', path).splitlines()
    return normalize_date(result[-1]) if result else None

def normalize_date(value):
    if not isinstance(value, str):
        return None
    try:
        d = datetime.fromisoformat(value.replace('Z', '+00:00'))
        return d.astimezone(timezone.utc).isoformat().replace('+00:00', 'Z') if d.tzinfo else None
    except ValueError:
        return None

def title_for(p, source):
    # Only the document head; SVG chart titles in the body are NOT page titles.
    head = re.search(r'<head\b[^>]*>(.*?)</head\s*>', source, re.I | re.S)
    title = re.search(r'<title\b[^>]*>(.*?)</title\s*>', head.group(1) if head else re.split(r'<(?:body|svg)\b', source, maxsplit=1, flags=re.I)[0], re.I | re.S)
    value = ' '.join(unescape(title.group(1)).split()) if title else ''
    return value or p.stem.replace('_', ' ').replace('-', ' ')

class ExploreTagParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tags = []
        self.in_body = False

    def handle_starttag(self, tag, attrs):
        if tag in ('body', 'svg'):
            self.in_body = True
        if self.in_body or tag != 'meta':
            return
        attrs = dict(attrs)
        if (attrs.get('name') or '').lower() == 'explore-tags':
            values = {v.strip().lower() for v in (attrs.get('content') or '').split(',')}
            self.tags = [t for t in ('Knowledge', 'Creativity') if t.lower() in values]


def tags_for(source):
    parser = ExploreTagParser()
    # Metadata precedes body, including documents with an implicit head.
    parser.feed(re.split(r'<(?:body|svg)\b', source, maxsplit=1, flags=re.I)[0])
    return parser.tags


def build(root=ROOT, require_history=False):
    root = Path(root).resolve()
    manifest = root / 'mix/pages.json'
    history = full_history(root)
    if require_history and not history:
        raise SystemExit('Full Git history required; run from a non-shallow clone.')
    try:
        old = json.loads(manifest.read_text(encoding='utf-8'))
        previous = {p['path']: normalize_date(p.get('createdAt')) for p in old if isinstance(p, dict) and isinstance(p.get('path'), str)} if isinstance(old, list) else {}
    except (OSError, ValueError):
        previous = {}
    pages = []
    for p in sorted((root / 'mix').rglob('*')):
        rel = p.relative_to(root)
        if not p.is_file() or p.is_symlink() or p.suffix.lower() not in ('.html', '.htm') or any(part.startswith('.') for part in rel.parts):
            continue
        path = rel.as_posix()
        date = first_commit(root, path) if history else previous.get(path)
        data = p.read_bytes()
        blob = hashlib.sha1(f'blob {len(data)}\0'.encode() + data).hexdigest()
        source = data.decode('utf-8-sig', errors='replace')
        pages.append({'path':path, 'title':title_for(p, source), 'createdAt':date, 'blobSha':blob, 'tags':tags_for(source)})
    pages.sort(key=lambda p: (p['createdAt'] is None, -(datetime.fromisoformat(p['createdAt']).timestamp()) if p['createdAt'] else 0, p['title'].casefold(), p['path']))
    manifest.write_text(json.dumps(pages, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(f'Indexed {len(pages)} pages; {sum(p["createdAt"] is None for p in pages)} without verified dates.')
    if not history:
        print('No full Git history available. Unknown dates remain null; no archive timestamps used.')
    return pages

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--require-history', action='store_true')
    args = parser.parse_args()
    build(require_history=args.require_history)
