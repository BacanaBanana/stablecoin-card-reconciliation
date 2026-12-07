#!/usr/bin/env python3
"""Make synthetic card payments, hide known mistakes in them, and find them with SQL.

    python3 reconcile.py

The checks are in sql/2_exceptions.sql. This file only makes the data and prints the results.
"""
import random
import sqlite3
from datetime import date, timedelta
from pathlib import Path

SQL = Path(__file__).parent / "sql"
# Invented exchange rates (local currency per 1 USD), for illustration only.
RATES = {"BRL": 5.0, "MXN": 18.0, "COP": 4000.0}
USD_RANGE = {"travel": (80, 900), "fuel": (20, 120), "corporate": (10, 400)}
MISTAKES = ["never_cleared", "duplicate_claim", "over_approved_amount", "not_settled", "wrong_usdc_amount"]


def make_data(db, payments=3000, each_mistake=12, seed=7):
    """Fill the tables and return the mistakes that were planted, as {(problem, auth_id)}."""
    rng = random.Random(seed)
    ids = ["A%05d" % n for n in range(1, payments + 1)]
    chosen = rng.sample(ids, each_mistake * len(MISTAKES))
    planted = {auth: MISTAKES[i % len(MISTAKES)] for i, auth in enumerate(chosen)}

    for auth in ids:
        mistake = planted.get(auth)
        vertical, currency = rng.choice(list(USD_RANGE)), rng.choice(list(RATES))
        rate = round(RATES[currency] * rng.uniform(0.98, 1.02), 4)
        approved = round(rng.uniform(*USD_RANGE[vertical]) * rate * 100)
        day = date(2026, 11, 1) + timedelta(days=rng.randrange(28))
        db.execute("INSERT INTO authorizations VALUES (?,?,?,?,?)", (auth, vertical, currency, approved, str(day)))
        if mistake == "never_cleared":
            continue

        # Fuel and travel often end up a little above the approved amount. That is normal.
        final = approved if vertical == "corporate" else round(approved * rng.uniform(0.90, 1.10))
        if mistake == "over_approved_amount":
            final = round(approved * 1.5)
        cleared = day + timedelta(days=rng.randint(1, 3))
        db.execute("INSERT INTO clearings VALUES (?,?,?,?,?)", (auth + "-C1", auth, final, rate, str(cleared)))
        if mistake == "duplicate_claim":
            db.execute("INSERT INTO clearings VALUES (?,?,?,?,?)",
                       (auth + "-C2", auth, final, rate, str(cleared + timedelta(days=1))))
        if mistake == "not_settled":
            continue

        usdc = round(final / rate)
        if mistake == "wrong_usdc_amount":
            usdc = round(usdc * 0.95)
        settled = cleared + timedelta(days=rng.randint(0, 1))
        db.execute("INSERT INTO settlements VALUES (?,?,?,?)", (auth + "-S1", auth + "-C1", usdc, str(settled)))
    return {(problem, auth) for auth, problem in planted.items()}


def build(**options):
    db = sqlite3.connect(":memory:")
    db.executescript((SQL / "1_schema.sql").read_text())
    planted = make_data(db, **options)
    db.executescript((SQL / "2_exceptions.sql").read_text())
    return db, planted


def show(cursor):
    rows = [[d[0] for d in cursor.description]] + [["" if v is None else str(v) for v in r] for r in cursor]
    widths = [max(len(r[i]) for r in rows) for i in range(len(rows[0]))]
    for r in rows:
        print("  " + "  ".join(v.ljust(w) for v, w in zip(r, widths)))


def main():
    db, planted = build()
    found = set(db.execute("SELECT problem, auth_id FROM exceptions"))
    print("\nProblems found")
    show(db.execute("""SELECT problem, COUNT(*) AS payments, ROUND(SUM(usdc_at_risk) / 100.0, 2) AS usdc_at_risk
                       FROM exceptions GROUP BY problem ORDER BY SUM(usdc_at_risk) DESC"""))
    print("\nBy vertical")
    show(db.execute((SQL / "3_metrics.sql").read_text()))
    print("\nPlanted %d mistakes: found %d, missed %d, false alarms %d\n"
          % (len(planted), len(found & planted), len(planted - found), len(found - planted)))


if __name__ == "__main__":
    main()
