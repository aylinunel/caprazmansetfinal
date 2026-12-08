import tempfile
import unittest
from pathlib import Path

from capraz_pipeline.ingest import ingest
from capraz_pipeline.store import Store, canonical_url, local_day, tr_lower, tr_words


class StoreTest(unittest.TestCase):
    def test_turkish_lowercase(self):
        self.assertEqual(tr_lower("İSTANBUL IŞIK"), "istanbul ışık")
        self.assertEqual(tr_words("Türkiye'nin İzmir’de"), "türkiye izmir")

    def test_canonical_url_and_day(self):
        self.assertEqual(canonical_url("http://www.Ntv.com.tr/a/b/?utm_source=x&id=3#c"), "https://ntv.com.tr/a/b?id=3")
        self.assertEqual(local_day("2026-08-31T21:30:00+00:00"), "2026-09-01")  # Türkiye is UTC+3

    def test_ingest_is_idempotent_and_windowed(self):
        with tempfile.TemporaryDirectory() as tmp:
            src = Path(tmp, "run"); src.mkdir()
            rows = ['{"source":"ntv","url":"https://www.ntv.com.tr/x","title":"A","published_at":"2026-09-01T10:00:00+03:00"}',
                    '{"source":"ntv","url":"https://ntv.com.tr/x/","title":"A","published_at":"2026-09-01T10:00:00+03:00"}',
                    '{"source":"ntv","url":"https://ntv.com.tr/y","title":"B","published_at":"2026-08-01T10:00:00+03:00"}',
                    '{"source":"ntv","url":"ftp://bad","title":"C","published_at":"2026-09-01T10:00:00+03:00"}', "not json"]
            Path(src, "articles.jsonl").write_text("\n".join(rows))
            store = Store(Path(tmp, "store"))
            first = ingest(store, src, "2026-09-01", "2026-09-30")
            self.assertEqual((first["added"], first["duplicate"], first["out_of_window"], first["incomplete"],
                              first["unparsable"]), (1, 1, 1, 1, 1))
            h = store.day_hash("2026-09-01")
            self.assertEqual(ingest(store, src, "2026-09-01", "2026-09-30")["added"], 0)
            self.assertEqual(store.day_hash("2026-09-01"), h)  # byte-identical on re-run

    def test_a_page_re_dated_by_a_sitemap_keeps_its_first_publication_day(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = Store(Path(tmp, "store"))
            row = '{"source":"ys","url":"https://ys.com/x","title":"Araç yandı","published_at":"%s","summary":"%s"}'
            for name, line in (("recent", row % ("2026-11-24T06:00:00+00:00", "")),   # read first
                               ("run-1", row % ("2026-09-28T14:22:29+00:00", "Spot."))):
                Path(tmp, "src", name).mkdir(parents=True)
                Path(tmp, "src", name, "articles.jsonl").write_text(line)
            ingest(store, Path(tmp, "src"))
            self.assertEqual(store.days(), ["2026-09-28"])
            self.assertEqual(store.read_day("2026-09-28")[0]["summary"], "Spot.")

    def test_copies_a_few_hours_apart_keep_the_first_one_read(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = Store(Path(tmp, "store"))
            row = '{"source":"cnn","url":"https://cnn.com/x","title":"Deprem","published_at":"%s"}'
            Path(tmp, "src").mkdir()
            Path(tmp, "src", "articles.jsonl").write_text("\n".join([row % "2026-11-20T19:24:00+00:00", row % "2026-11-20T16:24:00+00:00"]))
            ingest(store, Path(tmp, "src"))
            self.assertEqual(store.read_day("2026-11-20")[0]["published_at"], "2026-11-20T19:24:00+00:00")

    def test_cnnturk_rss_times_before_the_collector_fix_are_shifted_and_until_folders_skipped(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = Store(Path(tmp, "store"))
            row = '{"source":"%s","url":"https://x.com/%s","title":"Deprem","method":"%s","published_at":"2026-11-10T19:24:00+00:00"}'
            files = {"recent/20261121T1900-1": [("cnnturk", "a", "rss"), ("cnnturk", "b", "sitemap"), ("ntv", "c", "rss")],
                     "recent/20261121T1923-2": [("cnnturk", "d", "rss")],
                     "run-44941214450": [("cnnturk", "e", "rss")], "run-44941214451": [("cnnturk", "f", "rss")],
                     "until-2026-12-04": [("cnnturk", "g", "rss")]}
            for name, rows in files.items():
                Path(tmp, "src", "data", name).mkdir(parents=True)
                Path(tmp, "src", "data", name, "articles.jsonl").write_text("\n".join(row % r for r in rows))
            ingest(store, Path(tmp, "src"))
            got = {r["url"][-1]: r["published_at"][11:16] for r in store.read_day("2026-11-10")}
            self.assertEqual(got, {"a": "16:24", "b": "19:24", "c": "19:24", "d": "19:24", "e": "16:24", "f": "19:24"})

    def test_service_pages_are_dropped(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = Store(Path(tmp, "store"))
            row = '{"source":"ys","url":"%s","title":"Başlık","published_at":"2026-11-10T10:00:00+03:00"}'
            Path(tmp, "src").mkdir()
            Path(tmp, "src", "articles.jsonl").write_text("\n".join(row % u for u in (
                "https://ys.com/namaz-vakitleri/istanbul", "https://bht.com/borsa/hisse/thyao", "https://o.com/hava-durumu",
                "https://ys.com/gundem/hava-durumu-uyarisi-1", "https://ys.com/gundem/haber-2?x=/fikstur",
                "https://cnnturk.com/hava-durumu/istanbulda-kar-uyarisi-2462345", "https://takvim.com/burclar/2026/12/10/koc")))
            stats = ingest(store, Path(tmp, "src"))
            self.assertEqual(stats["non_news"], 3)  # dated stories in a service section stay
            self.assertEqual(sorted(r["url"] for r in store.read_day("2026-11-10")),
                             ["https://cnnturk.com/hava-durumu/istanbulda-kar-uyarisi-2462345", "https://takvim.com/burclar/2026/12/10/koc",
                              "https://ys.com/gundem/haber-2?x=/fikstur", "https://ys.com/gundem/hava-durumu-uyarisi-1"])

    def test_the_copy_with_the_longer_lede_wins_and_a_stored_record_stays(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = Store(Path(tmp, "store"))
            row = '{"source":"ntv","url":"https://ntv.com.tr/x","title":"%s","published_at":"2026-09-01T10:00:00+03:00","summary":"%s"}'
            for name, lines in (("a", [row % ("Harita", ""), row % ("Akış", "Spot.")]), ("b", [row % ("Sonra", "Başka spot.")])):
                src = Path(tmp, name); src.mkdir()
                Path(src, "articles.jsonl").write_text("\n".join(lines))
                ingest(store, src)
            [r] = store.read_day("2026-09-01")
            self.assertEqual((r["title"], r["summary"]), ("Akış", "Spot."))  # fuller copy of run a; run b changes nothing


class CrossDayTest(unittest.TestCase):
    def test_a_story_whose_time_moves_across_midnight_is_stored_once(self):
        # Two routes can disagree on the time zone; a 3-hour shift near midnight changes the day.
        with tempfile.TemporaryDirectory() as tmp:
            store = Store(Path(tmp, "store"))
            row = '{"source":"mynet","url":"https://mynet.com/x","title":"A","published_at":"%s","summary":"%s"}'
            for name, stamp, lede in (("a", "2026-09-02T20:20:00+00:00", ""), ("b", "2026-09-02T23:20:00+00:00", "Spot.")):
                src = Path(tmp, name); src.mkdir()
                Path(src, "articles.jsonl").write_text(row % (stamp, lede))
                ingest(store, src)
            rows = [r for d in store.days() for r in store.read_day(d)]
            self.assertEqual(len(rows), 1)
            self.assertEqual((rows[0]["day"], rows[0]["summary"]), ("2026-09-02", "Spot."))  # first copy's day, lede filled


if __name__ == "__main__":
    unittest.main()
