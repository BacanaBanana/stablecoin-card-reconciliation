import unittest

from reconcile import build


class ReconcileTests(unittest.TestCase):
    def test_finds_every_planted_mistake_and_nothing_else(self):
        for seed in range(10):
            db, planted = build(payments=800, each_mistake=10, seed=seed)
            rows = list(db.execute("SELECT problem, auth_id FROM exceptions"))
            self.assertEqual(sorted(rows), sorted(planted))

    def test_clean_data_gives_no_exceptions(self):
        db, _ = build(payments=800, each_mistake=0)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM exceptions").fetchone()[0], 0)


if __name__ == "__main__":
    unittest.main()
