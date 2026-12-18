"""Regression tests for the manifest lifecycle; no network required."""
import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from build_explore import build


class ExploreTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root / 'mix').mkdir()
        (self.root / 'scripts').mkdir()
        (self.root / 'scripts/explore-categories.json').write_text(json.dumps({'mix/old.html': ['Creativity']}))
        self.git('init', '-q')
        self.git('config', 'user.name', 'Test')
        self.git('config', 'user.email', 'test@example.invalid')

    def git(self, *args):
        subprocess.run(['git', *args], cwd=self.root, check=True, capture_output=True)

    def write(self, name, html):
        p = self.root / 'mix' / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(html, encoding='utf-8')
        return p

    def commit(self):
        self.git('add', '.')
        self.git('commit', '-qm', 'test')

    def test_lifecycle_and_tags(self):
        old = self.write('old.html', '<head><title>Old &amp; original</title></head><body><svg><title>Wrong</title></svg></body>')
        self.commit()
        original = build(self.root, True)[0]
        self.assertEqual(original['title'], 'Old & original')
        self.assertEqual(original['categories'], ['Creativity'])
        self.assertIsNotNone(original['createdAt'])
        self.write('nested/New [1] & space.htm', '<head><title>New</title><meta content="knowledge, CREATIVITY" name="tags"></head>')
        self.write('untagged.html', '<body><svg><title>Not the page title</title></svg></body>')
        self.write('.hidden.html', '<title>Hidden</title>')
        self.commit()
        pages = {p['path']: p for p in build(self.root, True)}
        self.assertEqual(len(pages), 3)
        self.assertEqual(pages['mix/nested/New [1] & space.htm']['categories'], ['Knowledge', 'Creativity'])
        self.assertEqual(pages['mix/untagged.html']['title'], 'untagged')
        self.assertEqual(pages['mix/untagged.html']['categories'], [])
        old.write_text('<head><title>Edited</title><meta name="tags" content="knowledge"></head>')
        self.commit()
        pages = {p['path']: p for p in build(self.root, True)}
        self.assertEqual(pages['mix/old.html']['createdAt'], original['createdAt'])
        self.assertEqual(pages['mix/old.html']['categories'], ['Knowledge'])
        self.assertEqual(pages['mix/old.html']['title'], 'Edited')
        self.git('mv', 'mix/old.html', 'mix/renamed.html')
        self.git('rm', 'mix/untagged.html')
        self.commit()
        pages = {p['path']: p for p in build(self.root, True)}
        self.assertEqual(set(pages), {'mix/renamed.html', 'mix/nested/New [1] & space.htm'})
        self.assertIsNotNone(pages['mix/renamed.html']['createdAt'])
        before = (self.root / 'mix/pages.json').read_bytes()
        build(self.root, True)
        self.assertEqual(before, (self.root / 'mix/pages.json').read_bytes())

    def test_idea_and_category_scope(self):
        self.write('thought.html', '<head><title>Thought</title><meta name="tags" content="iDeA"></head>')
        self.write('research.html', '<head><title>Research idea</title><meta name="category" content="Idea; knowledge; Creativity; IDEA"></head>')
        self.write('old.html', '<head><title>Renamed idea</title><meta name="tags" content="Idea"></head>')
        # Frontiers must not inherit the new Explore category.
        (self.root / 'frontiers').mkdir()
        (self.root / 'frontiers/paper.html').write_text('<head><title>Paper</title><meta name="tags" content="AI, Idea"></head>')
        self.commit()
        pages = {p['path']: p for p in build(self.root, True)}
        self.assertEqual(pages['mix/thought.html']['categories'], ['Idea'])
        self.assertEqual(pages['mix/research.html']['categories'], ['Knowledge', 'Creativity', 'Idea'])
        # Explicit Idea replaces the old Creativity fallback.
        self.assertEqual(pages['mix/old.html']['categories'], ['Idea'])
        frontiers = build(self.root, True, folder='frontiers')
        self.assertEqual(frontiers[0]['categories'], ['AI'])

    def test_no_history_preserves_known_dates(self):
        import shutil
        self.write('old.html', '<title>Old</title>')
        self.commit()
        date = build(self.root, True)[0]['createdAt']
        shutil.rmtree(self.root / '.git')
        self.write('new.html', '<title>New</title>')
        pages = {p['path']: p for p in build(self.root)}
        self.assertEqual(pages['mix/old.html']['createdAt'], date)
        self.assertIsNone(pages['mix/new.html']['createdAt'])
        with self.assertRaises(SystemExit):
            build(self.root, True)


if __name__ == '__main__':
    unittest.main()
