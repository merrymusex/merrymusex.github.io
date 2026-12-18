#!/usr/bin/env python3
"""Build the Explore manifest from mix/ HTML and verified Git history."""
import argparse
import json
import subprocess
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATEGORIES = ('Knowledge', 'Creativity', 'Idea')


def git(root, *args):
    return subprocess.check_output(['git', *args], cwd=root, text=True, stderr=subprocess.PIPE).strip()


def full_history(root):
    try:
        return (Path(git(root, 'rev-parse', '--show-toplevel')).resolve() == root.resolve()
                and git(root, 'rev-parse', '--is-shallow-repository') == 'false'
                and bool(git(root, 'rev-parse', 'HEAD')))
    except (OSError, subprocess.CalledProcessError):
        return False


def normalize_date(value):
    if not isinstance(value, str):
        return None
    try:
        date = datetime.fromisoformat(value.replace('Z', '+00:00'))
        return date.astimezone(timezone.utc).isoformat().replace('+00:00', 'Z') if date.tzinfo else None
    except ValueError:
        return None


def first_commit(root, path):
    # First addition of this exact path; copies/renames are independent entries.
    dates = git(root, 'log', '--full-history', '--no-renames', '--topo-order',
                '--diff-filter=A', '--format=%cI', 'HEAD', '--', ':(literal)' + path).splitlines()
    return normalize_date(dates[-1]) if dates else None


def categories_for(values, choices=CATEGORIES):
    normalized = {v.strip().casefold() for v in values if isinstance(v, str)}
    return [c for c in choices if c.casefold() in normalized]


class HeadParser(HTMLParser):
    """Read document title and explicit tags, never SVG/body titles."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.done = False
        self.in_title = False
        self.title_parts = []
        self.tags = []

    def handle_starttag(self, tag, attrs):
        if tag in ('body', 'svg'):
            self.done = True
        if self.done:
            return
        if tag == 'title' and not self.title_parts:
            self.in_title = True
        if tag == 'meta':
            attrs = dict(attrs)
            if (attrs.get('name') or '').strip().casefold() in ('tags', 'tag', 'category', 'categories'):
                self.tags.extend((attrs.get('content') or '').replace(';', ',').replace('|', ',').split(','))

    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_title = False
        elif tag == 'head':
            self.done = True

    def handle_data(self, data):
        if self.in_title and not self.done:
            self.title_parts.append(data)


def metadata(path, choices=CATEGORIES):
    parser = HeadParser()
    with path.open(encoding='utf-8-sig', errors='replace') as source:
        # Chunked input handles large, single-line HTML pages without parsing body assets.
        while not parser.done:
            chunk = source.read(16384)
            if not chunk:
                break
            parser.feed(chunk)
    title = ' '.join(''.join(parser.title_parts).split())
    return title or path.stem.replace('_', ' ').replace('-', ' '), categories_for(parser.tags, choices)


def build(root=ROOT, require_history=False, folder="mix"):
    root = Path(root).resolve()
    choices = CATEGORIES if folder == 'mix' else ('Robotics', 'AI')
    manifest = root / folder / 'pages.json'
    history = full_history(root)
    if require_history and not history:
        raise SystemExit('Full Git history required; run from a non-shallow clone.')
    try:
        old = json.loads(manifest.read_text(encoding='utf-8'))
        previous = {p['path']: normalize_date(p.get('createdAt')) for p in old
                    if isinstance(p, dict) and isinstance(p.get('path'), str)} if isinstance(old, list) else {}
    except (OSError, ValueError):
        previous = {}
    # Legacy fallback only: explicit tags in the HTML take precedence.
    legacy = json.loads((root / 'scripts/explore-categories.json').read_text(encoding='utf-8'))
    pages = []
    for p in sorted((root / folder).rglob('*')):
        rel = p.relative_to(root)
        if (not p.is_file() or p.is_symlink() or p.suffix.lower() not in ('.html', '.htm')
                or any(part.startswith('.') for part in rel.parts)):
            continue
        path = rel.as_posix()
        title, tags = metadata(p, choices)
        pages.append({'path': path, 'title': title,
                      'createdAt': first_commit(root, path) if history else previous.get(path),
                      'categories': tags or categories_for(legacy.get(path, []), choices)})
    pages.sort(key=lambda p: (p['createdAt'] is None,
                             -datetime.fromisoformat(p['createdAt']).timestamp() if p['createdAt'] else 0,
                             p['title'].casefold(), p['path']))
    manifest.write_text(json.dumps(pages, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'Indexed {len(pages)} pages; {sum(p["createdAt"] is None for p in pages)} undated; '
          f'{sum(not p["categories"] for p in pages)} unclassified.')
    return pages


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--require-history', action='store_true')
    args = parser.parse_args()
    build(require_history=args.require_history)
    if (ROOT / 'frontiers').is_dir():
        build(require_history=args.require_history, folder='frontiers')
