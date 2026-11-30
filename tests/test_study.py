import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

from study import DAY, MINUTE, GROUPS, build, load_deck, queue, rate

class StudyTests(unittest.TestCase):
    def test_deck(self):
        deck = load_deck()
        self.assertGreaterEqual(len(deck), 40)
        self.assertEqual({c["group"] for c in deck}, set(GROUPS))
        self.assertEqual(len({c["id"] for c in deck}), len(deck))

    def test_review_order(self):
        a,b,c = load_deck()[:3]
        now = 100
        records = {a["id"]: {"due": 101}, c["id"]: {"due": 100}}
        self.assertEqual(queue([a,b,c], records, now), [c,b])
        self.assertEqual(queue([a,b,c], records, now, mode="all"), [a,b,c])
        self.assertEqual(queue([a,b,c], records, now, mode="cases"), [c])

    def test_schedule(self):
        t = 100
        r = rate({}, "good", t)
        self.assertEqual(r["due"], t+DAY)
        self.assertEqual(rate(r, "good", t)["due"], t+3*DAY)
        self.assertEqual(rate(r, "hard", t)["step"], 0)
        self.assertEqual(rate(r, "again", t)["due"], t+10*MINUTE)
        self.assertEqual(rate({"step":6},"good",t)["due"], t+60*DAY)
        self.assertEqual(rate(r, "again", t)["reviews"], 2)
        with self.assertRaises(ValueError):
            rate(r,"unknown",t)

    @unittest.skipUnless(shutil.which("node"), "Node is needed for browser-engine parity")
    def test_javascript_parity(self):
        js = """
        const {makeEngine}=require('./web/engine');
        const [rows, deck, records]=JSON.parse(require('fs').readFileSync(0,'utf8'));
        const e=makeEngine({steps:[1,3,7,14,30,60],minute:60000,day:86400000});
        console.log(JSON.stringify([rows.map(([r,g,t])=>e.rate(r,g,t)),e.queue(deck,records,42).map(x=>x.id)]));
        """
        cases = [[{"step":s,"reviews":5},g,42] for s in range(7) for g in ["again","hard","good"]]
        deck = load_deck()[:6]
        records = {deck[0]["id"]: {"due": 1000}, deck[1]["id"]: {"due": 10}}
        out = subprocess.check_output(["node","-e",js],input=json.dumps([cases,deck,records]),text=True)
        self.assertEqual(json.loads(out),[[rate(*c) for c in cases],[c["id"] for c in queue(deck,records,42)]])

    def test_build(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)
            build(path)
            page=(path/"index.html").read_text(encoding="utf-8")
            self.assertIn("Fictional case",page)
            self.assertNotIn("__CONFIG__",page)
            self.assertEqual(len(list(path.iterdir())),6)
            self.assertNotIn("__REVISION__",(path/"sw.js").read_text(encoding="utf-8"))

if __name__=="__main__":
    unittest.main()
