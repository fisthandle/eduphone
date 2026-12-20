import unittest,json
from copy import deepcopy
from tempfile import TemporaryDirectory
from pathlib import Path
from unittest.mock import patch
import build
from summary import aggregate
ROOT=Path(__file__).resolve().parent
P=json.loads((ROOT/'week.json').read_text(encoding='utf8'))

class Tests(unittest.TestCase):
    def test_week(self):
        self.assertEqual(len(build.validate(P)['days']),7)
        self.assertEqual(len(json.loads((ROOT/'year.json').read_text(encoding='utf8'))),12)
    def test_all_positions(self):
        for x,s,expected in [(2,1,'steady'),(2,3,'steady'),(6,1,'tilt'),(6,3,'steady')]:
            for sign in (-1,1):
                self.assertEqual(build.outcome(P['model'],x*sign,s),expected)
    def test_edge(self):
        with self.assertRaises(ValueError): build.outcome(P['model'],5,2)
    def test_wrong_version(self):
        with self.assertRaises(ValueError): build.validate(dict(P,version=2))
    def test_invalid_voice(self):
        q=deepcopy(P)
        q['voice']['legs']['en']='</script>'
        with self.assertRaises(ValueError): build.validate(q)
    def test_unknown_content(self):
        q=deepcopy(P)
        q['days'][1]['media']='https://example.org'
        with self.assertRaises(ValueError): build.validate(q)
    def test_audio_gate(self):
        with TemporaryDirectory() as d:
            root=Path(d)
            (root/'crane.tpl').write_text('@@CONTENT@@',encoding='utf8')
            (root/'voice').mkdir()
            with patch.object(build,'ROOT',root):
                self.assertEqual(len(build.bundle(P)[1]),22)
                with self.assertRaises(ValueError): build.bundle(P,True)
                # Wyłącznie próbka nagłówka do testu osadzania, bez testu dekodera.
                for k in P['voice']:
                    for lang in ('pl','en'):
                        (root/'voice'/f'{k}.{lang}.mp3').write_bytes(b'ID3'+bytes(200))
                page,missing=build.bundle(P,True)
                self.assertFalse(missing)
                self.assertEqual(page.count('data:audio/mpeg;base64,'),22)
    def test_demo(self):
        page,_=build.bundle(P)
        self.assertNotIn('@@CONTENT@@',page)
        self.assertIn("connect-src 'none'",page)
        self.assertTrue(all(k in page for k in ['edu:event','edu:voice','aria-label']))
    def test_summary(self):
        data=[json.loads(line) for line in (ROOT/'sample.jsonl').read_text(encoding='utf8').splitlines() if line]
        stats=aggregate(data)
        self.assertEqual([stats[k] for k in ['eligible_days','self_start_days','return_days','first_trials_unassisted','first_trials_steady']],[3,2,1,2,1])
        self.assertEqual(stats['offline'],{'no_opportunity':1})
        self.assertEqual(aggregate([])['eligible_days'],0)
if __name__=='__main__': unittest.main()

