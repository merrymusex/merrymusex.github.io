#!/usr/bin/env python3
"""Read-only Explore date audit. Run from the actual Git working tree."""
import csv
import io
import json
import subprocess
import sys
from datetime import datetime
from pathlib import Path
from urllib.request import Request, urlopen


def git(*args):
    return subprocess.check_output(['git', *args], text=True, encoding='utf-8').strip()


def first(path, follow=False):
    options = ['--follow'] if follow else ['--full-history', '--no-renames']
    lines = git('log', '--topo-order', *options, '--diff-filter=A', '--format=%H%x09%aI%x09%cI', 'HEAD', '--', path).splitlines()
    return lines[-1].split('\t') if lines else ['', '', '']


def short(value):
    try:
        return datetime.fromisoformat(value.replace('Z', '+00:00')).strftime('%y%m%d')
    except (ValueError, AttributeError):
        return ''


def main():
    root = Path(git('rev-parse', '--show-toplevel'))
    if git('rev-parse', '--is-shallow-repository') == 'true':
        sys.exit('Incomplete Git history. Run git fetch --unshallow first, then rerun.')
    paths = [p for p in git('ls-tree', '-r', '-z', '--name-only', 'HEAD', 'mix/').split('\0') if p.lower().endswith(('.html', '.htm')) and not any(s.startswith('.') for s in p.split('/'))]
    published = {}
    note = ''
    try:
        req = Request('https://merrymusex.github.io/mix/pages.json', headers={'Cache-Control': 'no-cache', 'User-Agent': 'MerryMuse-date-audit'})
        with urlopen(req, timeout=5) as response:
            data = json.load(response)
        published = {p['path']: p.get('createdAt', '') for p in data}
        note = f'Published index: {len(published)} entries'
    except Exception as e:
        note = f'Published index unavailable: {e}'
    rows = []
    for path in paths:
        sha, author, committer = first(path)
        follow_sha, follow_author, follow_committer = first(path, follow=True)
        rows.append([path, short(published.get(path,'')), published.get(path,''), short(author), author, short(committer), committer, sha, short(follow_author), follow_author, follow_committer, follow_sha])
    rows.sort(key=lambda r:r[6], reverse=True)
    buf = io.StringIO()
    writer = csv.writer(buf, delimiter='\t', lineterminator='\n')
    writer.writerow(['path','published_YYMMDD','published_timestamp','first_author_YYMMDD','first_author_timestamp','first_committer_YYMMDD','first_committer_timestamp','first_add_commit','rename_follow_author_YYMMDD','rename_follow_author_timestamp','rename_follow_committer_timestamp','rename_follow_commit'])
    writer.writerows(rows)
    report = root / 'explore-date-audit.tsv'
    report.write_text(buf.getvalue(), encoding='utf-8')
    print('HEAD:', git('rev-parse', 'HEAD'))
    print(note)
    print('File count:', len(rows))
    print('\n'.join(f'{r[0]} | online {r[1] or "unknown"} | author {r[3]} | committer {r[5]} | rename history {r[8]}' for r in rows))
    print('\nReport:', report)


if __name__ == '__main__':
    main()
