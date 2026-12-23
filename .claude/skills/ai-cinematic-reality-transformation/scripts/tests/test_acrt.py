"""python -m unittest discover -s tests   (a partir de scripts/). Nao usa rede paga nem pessoas reais."""
import copy
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from acrt import camera, plan, qc  # noqa: E402
from acrt.common import AcrtError, load, save  # noqa: E402

CAPS = load(ROOT.parent / "references" / "runway-capabilities.json")
PAID = {**CAPS, "video_available": True, "credits": 10000}
AN = {"duration": 70.0, "audio_analysis": {"silent": False}, "scenes": [{"id": 1, "start": 0, "end": 22.0}, {"id": 2, "start": 22.0, "end": 70.0}]}
OK = {"subjects_adult": True, "subjects_authorized": True, "public_figure": False, "deceptive_use": False, "voice_rights": "own"}


def brief(**t):
    return {"mode": "hollywood", "consent": dict(OK), "trim": [0, 10], "transform": t}


class Rights(unittest.TestCase):
    def refuse(self, transform, **consent):
        b = brief(**transform)
        b["consent"].update(consent)
        with self.assertRaises(AcrtError):
            plan.build(b, AN, PAID)

    def test_refusals(self):
        person, dress = {"person": {"description": "x"}}, {"wardrobe": {"type": "recolor", "color": "#000000"}}
        self.refuse(dress, subjects_adult=False)
        self.refuse(person, subjects_adult=False)
        self.refuse(person, public_figure=True)
        self.refuse({"audio": {"voice": {"formant": .9}}}, public_figure=True)
        self.refuse({"audio": {"voice": {"formant": .9}}}, voice_rights="celebridade")
        self.refuse({}, subjects_authorized=False)
        self.refuse({}, deceptive_use=True)

    def test_missing_consent_is_not_assumed(self):
        b = brief()
        del b["consent"]["subjects_adult"]
        with self.assertRaisesRegex(AcrtError, "subjects_adult"):
            plan.build(b, AN, PAID)


class Routing(unittest.TestCase):
    def test_local_only_costs_nothing(self):
        p = plan.build(brief(wardrobe={"type": "recolor", "color": "#111111"}, environment={"plate": "x.png"}), AN, CAPS)
        self.assertEqual((p["estimated_credits"], p["calls"], p["blockers"]), (0, [], []))

    def test_generative_is_priced_and_blocked_on_free_plan(self):
        p = plan.build(brief(person={"description": "a man"}), AN, CAPS)
        self.assertEqual(p["estimated_credits"], 4 + 45 * 10)
        self.assertEqual(len(p["blockers"]), 2)
        self.assertTrue(p["requires_user_authorization"])

    def test_minimum_charge(self):
        self.assertEqual(plan.cost(CAPS["rates"]["aleph-2"], 1), 56)

    def test_chunks_cover_range_and_respect_limits(self):
        for a, b in ((0, 70), (0, 31), (5, 36), (0, 10), (0, 61)):
            c = plan.chunks(a, b, AN["scenes"], 30)
            self.assertEqual((c[0][0], c[-1][1]), (a, b))
            for (s, e), nxt in zip(c, c[1:] + [None]):
                self.assertTrue(2 <= e - s <= 30, c)
                if nxt:
                    self.assertEqual(e, nxt[0])
        self.assertEqual(plan.chunks(0, 40, AN["scenes"], 30)[0], [0, 22.0])

    def test_vertical_source_gives_vertical_output(self):
        o = plan.build(brief(), {**AN, "width": 720, "height": 1280}, CAPS)["brief"]["output"]
        self.assertEqual((o["width"], o["height"]), (1080, 1920))

    def test_bad_trim(self):
        b = brief(); b["trim"] = [60, 90]
        with self.assertRaises(AcrtError):
            plan.build(b, AN, CAPS)


class Camera(unittest.TestCase):
    MV = {"move": "push-in", "start": 0, "end": 10, "from": {"zoom": 1}, "to": {"zoom": 1.5}, "intent": "x"}

    def test_needs_reason_and_full_coverage(self):
        for ch in ({"intent": ""}, {"end": 5}, {"move": "giro"}, {"to": {"zoom": 4}}):
            with self.assertRaises(AcrtError):
                camera.validate([{**self.MV, **ch}], 10)
        camera.validate([self.MV], 10)

    def test_never_shows_an_edge(self):
        for x in (.2, .5, .8):
            m = copy.deepcopy(self.MV); m["from"]["x"] = m["to"]["x"] = x
            for t in range(0, 10):
                c = camera.pose([m], t, 1.0)
                (s, _, tx), (_, _, ty) = camera.bg_matrix(c, 1440, 810, 1920, 1080)
                self.assertTrue(tx <= 1e-6 and ty <= 1e-6 and tx + 1440 * s >= 1920 - 1e-6 and ty + 810 * s >= 1080 - 1e-6)
                (s, _, _), (_, _, ty) = camera.fg_matrix(c, 768, 432, 1920, 1080)
                self.assertGreaterEqual(ty + 432 * s, 1080 - 1e-6)      # pessoa nunca "flutua"


class EndToEnd(unittest.TestCase):
    """Voz sintetica (flite) sobre imagem de teste: conversao, sincronismo, controle de qualidade e retorno de clipe externo."""

    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.dir = Path(cls.tmp.name)
        cls.src = cls.dir / "src.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=320x180:r=24:d=4", "-f", "lavfi", "-i",
                        "flite=text='The operation starts tonight. Stay focused, and trust the plan.':voice=rms", "-af", "apad", "-t", "4",
                        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", str(cls.src)], check=True)

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def cli(self, *a, code=0):
        r = subprocess.run([sys.executable, str(ROOT / "acrt.py"), *map(str, a)], capture_output=True, text=True)
        self.assertEqual(r.returncode, code, r.stderr[-1500:] + r.stdout[-500:])
        return r

    def make(self, name, transform):
        job = self.dir / name
        save(self.dir / f"{name}.json", {"mode": "reality-swap", "consent": {**OK, "voice_rights": "synthetic"},
                                         "output": {"width": 320, "height": 180, "fps": 24}, "transform": transform})
        self.cli("analyze", self.src, job)
        self.cli("plan", self.dir / f"{name}.json", job)
        return job

    def test_voice_keeps_sync_and_review_is_required(self):
        from acrt.analyze import audio_stats
        job = self.make("voz", {"audio": {"voice": {"formant": .88, "pitch_median": 85}}})
        self.cli("render", job)
        self.cli("qc", job, code=2)                       # sem revisao visual nunca aprova
        rep = load(job / "qc.json")
        self.assertEqual(rep["falhas_graves"], [])
        self.assertLessEqual(abs(rep["metricas"]["audio_lag_ms"]), 25)
        before, after = audio_stats(self.src)["f0_median_hz"], audio_stats(job / "final.mp4")["f0_median_hz"]
        self.assertAlmostEqual(after, 85, delta=9)
        print(f"\n  voz: {before} Hz -> {after} Hz, atraso {rep['metricas']['audio_lag_ms']} ms")

    def test_generative_plan_never_renders_silently_and_ingest_works(self):
        job = self.make("gerado", {"objects": [{"from": "a box", "to": "a lamp"}]})
        self.assertIn("geracao externa", self.cli("render", job, code=1).stderr)
        clip = self.dir / "clip.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(self.src), "-an", "-vf", "hue=h=90", str(clip)], check=True)
        self.cli("ingest", job, clip)
        self.cli("render", job)
        self.assertEqual(load(job / "render.json")["skipped"], [])

    def test_lag_detector_sees_a_shift(self):
        late = self.dir / "late.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(self.src), "-af", "adelay=150:all=1", "-c:v", "copy", "-t", "4", str(late)], check=True)
        self.assertAlmostEqual(abs(qc.audio_lag_ms(self.src, late, 0, 4)), 150, delta=15)


if __name__ == "__main__":
    unittest.main()
