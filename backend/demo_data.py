"""Synthetic 'service company' event log used for the demo case.

The story baked in: leads are plentiful, delivery has spare capacity, but proposals
sit around waiting for ONE approver who only reviews on Tuesdays and Thursdays
(and bounces a chunk of them back for rework).

`fixed=True` generates the same cases after the fix: a delegate approver, daily
review windows and a pre-submit checklist (fewer bounces). Used for the Proof tab.
"""
from __future__ import annotations

import csv
import heapq
import io
import math
import random
from datetime import datetime, timedelta

START = datetime(2026, 7, 1, 9, 0)
ARRIVAL_DAYS = 100
ARRIVALS_PER_DAY = 2.0


def _config(fixed: bool):
    approvers = {"Mr. Sharma": 1}
    if fixed:
        approvers["Priya (delegate)"] = 1
    # (stage, {owner: concurrent slots}, mean service days)
    return [
        ("Lead Intake", {"Aarav": 2}, 0.08),
        ("Qualification", {"Meera": 2, "Kabir": 2}, 0.35),
        ("Proposal Draft", {"Isha": 2, "Rohan": 2}, 1.0),
        ("Proposal Approval", approvers, 0.0104),
        ("Contract & Kickoff", {"Tanvi": 2}, 0.7),
        ("Delivery", {"Team A": 4, "Team B": 4, "Team C": 4, "Team D": 4}, 6.0),
        ("Invoicing", {"Nikhil": 1}, 0.25),
    ]


def _approval_windows(fixed: bool):
    # weekday numbers (Mon=0) and start hours of review windows, each 2h long
    if fixed:
        return {0, 1, 2, 3, 4}, (11, 16)
    return {1, 3}, (11,)


def _next_window_start(ready_days: float, svc: float, fixed: bool) -> float:
    days, hours = _approval_windows(fixed)
    dt = START + timedelta(days=ready_days)
    for offset in range(0, 15):
        day = (dt + timedelta(days=offset)).replace(hour=0, minute=0, second=0, microsecond=0)
        if day.weekday() not in days:
            continue
        for h in hours:
            w_start = day + timedelta(hours=h)
            w_end = w_start + timedelta(hours=2)
            if dt <= w_end - timedelta(days=svc):
                begin = max(dt, w_start)
                return (begin - START).total_seconds() / 86400
    return ready_days


def generate_rows(fixed: bool = False, seed: int = 7):
    rng_a = random.Random(seed)        # arrivals / values / dropoffs: identical before & after
    rng_s = random.Random(seed + 101)  # service randomness
    cfg = _config(fixed)
    names = [c[0] for c in cfg]
    servers = {name: [[owner, 0.0] for owner, slots in owners.items() for _ in range(slots)]
               for name, owners, _ in cfg}
    svc_mean = {name: m for name, _, m in cfg}
    p_bounce = 0.10 if fixed else 0.30

    heap, seq = [], 0
    values, rows = {}, []
    t, n = 0.0, 0
    while t < ARRIVAL_DAYS:
        t += rng_a.expovariate(ARRIVALS_PER_DAY)
        if t >= ARRIVAL_DAYS:
            break
        n += 1
        cid = f"D-{1000 + n}"
        values[cid] = round(math.exp(rng_a.gauss(math.log(9000), 0.55)), -2)
        drops_at_qual = rng_a.random() < 0.22
        bounce_rolls = [rng_a.random() for _ in range(3)]
        heapq.heappush(heap, (t, seq, cid, 0, False, 0, drops_at_qual, tuple(bounce_rolls)))
        seq += 1

    while heap:
        ready, _, cid, idx, is_rework, bounces, drops, rolls = heapq.heappop(heap)
        stage = names[idx]
        pool = servers[stage]
        srv = min(pool, key=lambda s: s[1])
        mean = svc_mean[stage] * (0.5 if is_rework and stage == "Proposal Draft" else 1.0)
        svc = mean * math.exp(rng_s.gauss(-0.06, 0.35))
        start = max(ready, srv[1])
        if stage == "Proposal Approval":
            start = _next_window_start(start, svc, fixed)
        end = start + svc
        srv[1] = end
        rows.append((cid, stage, START + timedelta(days=start), START + timedelta(days=end),
                     srv[0], values[cid], is_rework))
        gap = rng_s.expovariate(1 / 0.06)

        if stage == "Qualification" and drops:
            continue
        if stage == "Proposal Approval" and bounces < 2 and rolls[bounces] < p_bounce:
            heapq.heappush(heap, (end + gap, seq, cid, names.index("Proposal Draft"), True,
                                  bounces + 1, drops, rolls))
            seq += 1
            continue
        if stage == "Proposal Draft" and is_rework:
            heapq.heappush(heap, (end + gap, seq, cid, names.index("Proposal Approval"), True,
                                  bounces, drops, rolls))
            seq += 1
            continue
        if idx + 1 < len(names):
            heapq.heappush(heap, (end + gap, seq, cid, idx + 1, False, bounces, drops, rolls))
            seq += 1

    rows.sort(key=lambda r: (r[0], r[2]))
    return rows


def demo_csv(which: str = "before") -> bytes:
    rows = generate_rows(fixed=(which == "after"))
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["case_id", "stage", "start", "end", "owner", "value", "rework"])
    for cid, stage, s, e, owner, value, rw in rows:
        w.writerow([cid, stage, s.strftime("%Y-%m-%d %H:%M"), e.strftime("%Y-%m-%d %H:%M"),
                    owner, int(value), "yes" if rw else "no"])
    return buf.getvalue().encode("utf-8")
