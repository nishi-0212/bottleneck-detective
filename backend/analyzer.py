"""Bottleneck analysis over a case/stage event log.

Input: CSV with one row per (case, stage visit): case_id, stage, start, end
       (+ optional owner, value, rework).
Output: a JSON-friendly report: stage metrics, flow edges, symptoms vs causes,
        fixes, a rules-based narrative, and a small model the UI uses to simulate
        "what if we cut the wait here?".
"""
from __future__ import annotations

import io
import math

import numpy as np
import pandas as pd

DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

ALIASES = {
    "case_id": ["case_id", "case", "caseid", "id", "deal_id", "ticket_id", "order_id",
                "project_id", "lead_id", "job_id"],
    "stage": ["stage", "activity", "step", "status", "task", "phase"],
    "start": ["start", "start_time", "started_at", "start_date", "entered_at", "begin",
              "begin_time"],
    "end": ["end", "end_time", "ended_at", "end_date", "exited_at", "completed_at",
            "finish", "finished_at"],
    "owner": ["owner", "assignee", "resource", "user", "team", "handler", "person"],
    "value": ["value", "amount", "deal_value", "revenue", "price"],
    "rework": ["rework", "is_rework", "reopened", "returned"],
}


class DataError(ValueError):
    """Raised with a human-friendly message when the uploaded log is unusable."""


def _f(x, nd=2) -> float:
    try:
        x = float(x)
    except Exception:
        return 0.0
    if math.isnan(x) or math.isinf(x):
        return 0.0
    return round(x, nd)


def _norm(c) -> str:
    return str(c).strip().lower().replace(" ", "_").replace("-", "_")


# --------------------------------------------------------------------------- loading
def _read_table(content: bytes) -> pd.DataFrame:
    text = None
    for enc in ("utf-8-sig", "utf-16", "latin-1"):
        try:
            text = content.decode(enc)
            break
        except Exception:
            continue
    if text is None or not text.strip():
        raise DataError("That file looks empty or isn't plain text. Export your log as a .csv "
                        "(in Excel: File > Save As > CSV) and try again.")
    first = text.split("\n", 1)[0]
    delim = max([",", ";", "\t", "|"], key=first.count)
    try:
        return pd.read_csv(io.StringIO(text), sep=delim, dtype=str, on_bad_lines="skip")
    except Exception:
        raise DataError("I couldn't read that as a CSV. Export your workflow log as a plain .csv "
                        "(in Excel: File > Save As > CSV) and try again.")


def _parse_dt(s: pd.Series) -> pd.Series:
    """Parse timestamps. For d/m/y vs m/d/y, decide once for the whole column: if any first number
    is > 12 it's day-first, if any second number is > 12 it's month-first, otherwise assume day-first."""
    sample = s.dropna().astype(str).head(5000)
    m = sample.str.extract(r"^\s*(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})")
    dayfirst = False
    if len(sample) and m.notna().all(axis=1).mean() > 0.5:
        x0 = pd.to_numeric(m[0], errors="coerce")
        x1 = pd.to_numeric(m[1], errors="coerce")
        dayfirst = True if (x0 > 12).any() else (False if (x1 > 12).any() else True)
    try:
        x = pd.to_datetime(s, errors="coerce", utc=True, dayfirst=dayfirst, format="mixed")
    except Exception:
        x = pd.to_datetime(s, errors="coerce", utc=True, dayfirst=dayfirst)
    return x.dt.tz_localize(None)


def load_events(content: bytes, mapping: dict | None = None):
    df = _read_table(content)
    df.columns = [_norm(c) for c in df.columns]
    found = list(df.columns)

    rename = {}
    for canon, col in (mapping or {}).items():
        c = _norm(col)
        if canon in ALIASES and c in df.columns and c not in rename:
            rename[c] = canon
    for canon in set(rename.values()):  # an unmapped column that already has the canonical name loses
        if canon in df.columns and canon not in rename:
            df = df.drop(columns=[canon])
    df = df.rename(columns=rename)
    taken = set(rename.values()) | {c for c in df.columns if c in ALIASES}
    for canon, alts in ALIASES.items():
        if canon in taken:
            continue
        for a in alts:
            if a in df.columns and a not in ALIASES:
                df = df.rename(columns={a: canon})
                taken.add(canon)
                break

    missing = [c for c in ("case_id", "stage", "start", "end") if c not in df.columns]
    if missing:
        nice = {"case_id": "case id", "stage": "step/stage name", "start": "start time", "end": "end time"}
        raise DataError(
            "I couldn't find a column for: " + ", ".join(nice[m] for m in missing) + ". "
            "I need one row per step a case went through, with when it started and when it ended. "
            "Columns in your file: " + ", ".join(found[:12]) + (" ..." if len(found) > 12 else "") + ". "
            "Use the column-matching step to point me at the right ones."
        )

    n0 = len(df)
    for c in ("start", "end"):
        df[c] = _parse_dt(df[c])
    df = df.dropna(subset=["case_id", "stage", "start", "end"]).copy()
    dropped = n0 - len(df)
    if len(df) == 0:
        raise DataError("I couldn't read any dates in the start/end columns. Use a format like "
                        "2026-07-14 09:30 or 14/07/2026 09:30.")

    swap = df["end"] < df["start"]
    if swap.any():
        df.loc[swap, ["start", "end"]] = df.loc[swap, ["end", "start"]].values

    df["case_id"] = df["case_id"].astype(str).str.strip()
    df["stage"] = df["stage"].astype(str).str.strip()
    if "owner" in df.columns:
        df["owner"] = df["owner"].astype(str).str.strip().replace({"nan": "Unassigned", "": "Unassigned", "None": "Unassigned"})
    else:
        df["owner"] = "Unassigned"
    df["value"] = pd.to_numeric(df["value"].astype(str).str.replace(r"[^0-9.\-]", "", regex=True), errors="coerce") \
        if "value" in df.columns else np.nan
    if "rework" in df.columns:
        df["rework_flag"] = df["rework"].astype(str).str.lower().isin(["1", "true", "yes", "y"])
    else:
        df["rework_flag"] = False

    if len(df) < 20 or df["case_id"].nunique() < 5:
        raise DataError(f"That log is too small to investigate ({len(df)} rows, {df['case_id'].nunique()} cases). "
                        "I need at least ~20 rows across 5+ cases.")
    if df["stage"].nunique() < 2:
        raise DataError("I only see one stage in this log. A bottleneck needs at least two "
                        "stages to hide between.")
    if df["stage"].nunique() > 25:
        raise DataError(f"I see {df['stage'].nunique()} different stage names, which is too many to be a workflow. "
                        "Check that the 'stage' column is the step name, not something unique per row.")
    return df, int(dropped)


def _peak_concurrency(starts, ends) -> int:
    ev = [(s, 1) for s in starts] + [(e, -1) for e in ends]
    ev.sort(key=lambda x: (x[0], x[1]))
    cur = peak = 0
    for _, d in ev:
        cur += d
        peak = max(peak, cur)
    return max(1, peak)


# --------------------------------------------------------------------------- analysis
def analyze(content: bytes, mapping: dict | None = None) -> dict:
    df, dropped = load_events(content, mapping)
    df = df.sort_values(["case_id", "start", "end"]).reset_index(drop=True)

    g = df.groupby("case_id", sort=False)
    df["prev_end"] = g["end"].shift()
    df["prev_stage"] = g["stage"].shift()
    df["prev_owner"] = g["owner"].shift()
    df["has_prev"] = df["prev_end"].notna()
    df["wait_d"] = ((df["start"] - df["prev_end"]).dt.total_seconds() / 86400).clip(lower=0).fillna(0)
    df["work_d"] = ((df["end"] - df["start"]).dt.total_seconds() / 86400).clip(lower=0)
    df["occ"] = df.groupby(["case_id", "stage"]).cumcount()
    df["is_rework"] = (df["occ"] > 0) | df["rework_flag"]
    df["handoff"] = df["has_prev"] & (df["owner"] != df["prev_owner"])

    first = df[df["occ"] == 0].copy()
    first["fseq"] = first.groupby("case_id").cumcount()
    stage_order = list(first.groupby("stage")["fseq"].mean().sort_values(kind="stable").index)
    order = {s: i for i, s in enumerate(stage_order)}
    final_stage = stage_order[-1]

    completed_ids = set(df.loc[df["stage"] == final_stage, "case_id"])
    n_cases = df["case_id"].nunique()
    n_done = len(completed_ids)
    if n_done < 3:
        raise DataError(f"Only {n_done} case(s) reached the last stage ({final_stage}). I need at "
                        "least 3 finished cases to say anything smart about flow.")

    cases = df.groupby("case_id").agg(first_start=("start", "min"), last_end=("end", "max"),
                                      value=("value", "max"))
    cases["done"] = cases.index.isin(completed_ids)
    cases["lead_d"] = (cases["last_end"] - cases["first_start"]).dt.total_seconds() / 86400
    lead_done = cases.loc[cases["done"], "lead_d"]

    t0, t1 = df["start"].min(), df["end"].max()
    window_d = max(1.0, (t1 - t0).total_seconds() / 86400)
    done_ends = cases.loc[cases["done"], "last_end"]
    thr_span = max(7.0, (done_ends.max() - done_ends.min()).total_seconds() / 86400)
    throughput_wk = n_done / thr_span * 7
    arr_span = max(7.0, (cases["first_start"].max() - cases["first_start"].min()).total_seconds() / 86400)
    arrivals_wk = n_cases / arr_span * 7

    has_value = bool(cases["value"].notna().any())
    avg_value = float(cases.loc[cases["done"], "value"].mean()) if has_value else 0.0
    if math.isnan(avg_value):
        avg_value = float(cases["value"].mean()) if has_value else 0.0

    tot_wait = float(df["wait_d"].sum())
    tot_work = float(df["work_d"].sum())
    dfc = df[df["case_id"].isin(completed_ids)]

    # ------------------------------------------------------------- per stage
    stages = []
    for s in stage_order:
        ev = df[df["stage"] == s]
        evc = dfc[dfc["stage"] == s]
        n_s = ev["case_id"].nunique()
        waits = ev.loc[ev["has_prev"], "wait_d"]
        owners = ev["owner"].value_counts()
        servers = sum(_peak_concurrency(ev.loc[ev["owner"] == o, "start"].values.astype("int64"),
                                        ev.loc[ev["owner"] == o, "end"].values.astype("int64"))
                      for o in owners.index)
        busy = float(ev["work_d"].sum())
        util = min(1.0, busy / (servers * window_d)) if servers else 0.0

        # batching: starts bunched on a couple of weekdays AND a couple of hours
        wd = ev["start"].dt.weekday.value_counts(normalize=True)
        hr = ev["start"].dt.hour.value_counts(normalize=True)
        top_days = list(wd.index[:2])
        top2_day = float(wd.iloc[:2].sum())
        top2_hr = float(hr.iloc[:2].sum())
        batching = bool(len(ev) >= 30 and top2_day >= 0.75 and top2_hr >= 0.75 and len(wd) <= 3)

        rework_cases = ev.loc[ev["is_rework"], "case_id"].nunique()
        sends_back = df[(df["is_rework"]) & (df["prev_stage"] == s) &
                        (df["stage"].map(order) < order[s])]
        rework_work = float(ev.loc[ev["is_rework"], "work_d"].sum())
        rework_wait = float(ev.loc[ev["is_rework"], "wait_d"].sum())

        stages.append({
            "name": s, "order": order[s], "cases": int(n_s), "events": int(len(ev)),
            "visits": _f(len(ev) / max(1, n_s), 2),
            "avg_wait_d": _f(waits.mean() if len(waits) else 0, 2),
            "p90_wait_d": _f(np.percentile(waits, 90) if len(waits) else 0, 2),
            "avg_work_d": _f(ev["work_d"].mean(), 2),
            "total_wait_d": _f(ev["wait_d"].sum(), 1),
            "total_work_d": _f(busy, 1),
            "rework_rate": _f(rework_cases / max(1, n_s), 3),
            "rework_days_per_case": _f((rework_work + rework_wait) / n_cases, 3),
            "sends_back_rate": _f(len(sends_back) / max(1, len(ev)), 3),
            "handoff_rate": _f(ev["handoff"].mean(), 3),
            "owners": [{"name": o, "events": int(c)} for o, c in owners.head(4).items()],
            "servers": int(servers), "utilization": _f(util, 3),
            "batching": batching,
            "batch_days": [DAY_NAMES[d] for d in sorted(top_days)] if batching else [],
            "batch_hour": f"{int(hr.index[0]):02d}:00" if batching else "",
            "batch_share": _f(top2_day, 3),
            "avg_queue": _f(float(ev["wait_d"].sum()) / window_d, 2),
            "delay_per_case_d": _f((float(ev["wait_d"].sum()) + rework_work) / n_cases, 3),
            "_raw_delay": (float(ev["wait_d"].sum()) + rework_work) / n_cases,
        })

    delay_total = sum(s["_raw_delay"] for s in stages) or 1.0
    max_delay = max(s["_raw_delay"] for s in stages) or 1.0
    for s in stages:
        s["delay_share"] = _f(s["_raw_delay"] / delay_total, 3)
        s["score"] = int(round(100 * s["_raw_delay"] / max_delay))
    ranked = sorted(stages, key=lambda s: -s["_raw_delay"])
    top, runner = ranked[0], ranked[1] if len(ranked) > 1 else None
    mean_wait_all = float(np.mean([s["avg_wait_d"] for s in stages])) or 0.01
    for s in stages:
        if s is top:
            s["role"] = "bottleneck"
        elif s["delay_share"] >= 0.12:
            s["role"] = "suspect"
        elif (s["order"] > top["order"] and s["utilization"] < 0.65
              and s["avg_wait_d"] <= mean_wait_all):
            s["role"] = "starved"
        else:
            s["role"] = "healthy"
    # only the stage with the most idle capacity is worth a "starved" call-out
    starved = [s for s in stages if s["role"] == "starved"]
    if len(starved) > 1:
        keep = max(starved, key=lambda s: s["servers"] * (1 - s["utilization"]))
        for s in starved:
            if s is not keep:
                s["role"] = "healthy"

    # ------------------------------------------------------------- overall
    stuck_cases = sum(s["avg_queue"] for s in stages)
    overall = {
        "cases": int(n_cases), "completed": int(n_done), "events": int(len(df)),
        "stages": len(stages), "final_stage": final_stage,
        "median_lead_time_d": _f(lead_done.median(), 1),
        "mean_lead_time_d": _f(lead_done.mean(), 1),
        "p90_lead_time_d": _f(lead_done.quantile(0.9), 1),
        "wait_share": _f(tot_wait / max(1e-9, tot_wait + tot_work), 3),
        "throughput_per_week": _f(throughput_wk, 1),
        "arrivals_per_week": _f(arrivals_wk, 1),
        "rework_rate": _f(df.loc[df["is_rework"], "case_id"].nunique() / n_cases, 3),
        "handoffs_per_case": _f(df["handoff"].sum() / n_cases, 2),
        "stuck_cases": _f(stuck_cases, 1),
        "stuck_value": _f(stuck_cases * avg_value, 0),
        "avg_value": _f(avg_value, 0),
        "has_value": has_value,
        "bottleneck": top["name"],
    }

    # ------------------------------------------------------------- edges
    tr = df[df["has_prev"]]
    edges = []
    for (a, b), grp in tr.groupby(["prev_stage", "stage"]):
        edges.append({"from": a, "to": b, "count": int(len(grp)),
                      "avg_gap_d": _f(grp["wait_d"].mean(), 2),
                      "back": bool(order[b] <= order[a])})
    edges.sort(key=lambda e: -e["count"])

    # ------------------------------------------------------------- weekly pulse
    wk = lambda ts: ts.dt.to_period("W").dt.start_time
    arr = cases.assign(w=wk(cases["first_start"])).groupby("w").size()
    comp = cases[cases["done"]].assign(w=wk(cases.loc[cases["done"], "last_end"])).groupby("w").size()
    btl = df[df["stage"] == top["name"]].assign(w=wk(df.loc[df["stage"] == top["name"], "start"]))
    btl_w = btl[btl["has_prev"]].groupby("w")["wait_d"].mean()
    weeks = sorted(set(arr.index) | set(comp.index))
    weekly = [{"week": w.strftime("%b %d").replace(" 0", " "),
               "arrivals": int(arr.get(w, 0)), "completed": int(comp.get(w, 0)),
               "bottleneck_wait": _f(btl_w.get(w, 0), 2)} for w in weeks]

    # ------------------------------------------------------------- model for the simulator
    mstages = []
    for s in stage_order:
        evc = dfc[dfc["stage"] == s]
        mstages.append({
            "name": s,
            "visits": _f(len(evc) / n_done, 3),
            "wait_event": _f(evc["wait_d"].sum() / max(1, len(evc)), 3),
            "work_event": _f(evc["work_d"].mean() if len(evc) else 0, 3),
        })
    model = {
        "stages": mstages,
        "completions_per_day": _f(throughput_wk / 7, 4),
        "throughput_per_week": overall["throughput_per_week"],
        "avg_value": overall["avg_value"],
        "has_value": has_value,
        "cold_rate_default": 1.0,
    }

    causes, symptoms = _causes_and_symptoms(stages, overall, top, runner)
    fixes = _fixes(stages, causes, model)
    report = {
        "meta": {"rows": int(len(df)), "dropped_rows": dropped,
                 "first": t0.strftime("%Y-%m-%d"), "last": t1.strftime("%Y-%m-%d"),
                 "window_days": _f(window_d, 0)},
        "overall": overall,
        "stages": [{k: v for k, v in s.items() if not k.startswith("_")} for s in stages],
        "edges": edges, "weekly": weekly, "causes": causes, "symptoms": symptoms,
        "fixes": fixes, "model": model,
    }
    report["narrative"] = _narrative(report, top, runner)
    return report


# --------------------------------------------------------------------------- causes
def _clip01(x):
    return max(0.0, min(1.0, x))


def _causes_and_symptoms(stages, overall, top, runner):
    causes, cid = [], 0

    def add(stage, kind, title, evidence, conf):
        nonlocal cid
        cid += 1
        causes.append({"id": f"c{cid}", "stage": stage["name"], "kind": kind, "title": title,
                       "evidence": evidence, "confidence": _f(_clip01(conf), 2)})
        return f"c{cid}"

    others_wait = np.median([s["avg_wait_d"] for s in stages if s is not top] or [0.1])
    for s in stages:
        if s["role"] not in ("bottleneck", "suspect"):
            continue
        nm = s["name"]
        if s["batching"] and s["avg_wait_d"] >= 0.8:
            add(s, "batching", f"{nm} runs on a timetable, not on demand",
                [f"{s['batch_share']:.0%} of reviews start on {' & '.join(s['batch_days'])}, around {s['batch_hour']}",
                 f"Average wait before it starts: {s['avg_wait_d']:.1f} days (p90 {s['p90_wait_d']:.1f}d)",
                 f"The people there are active only {s['utilization']:.0%} of the time, so it isn't about effort"],
                0.62 + 0.35 * _clip01((s["batch_share"] - 0.75) / 0.25))
        elif s["utilization"] >= 0.85:
            add(s, "capacity", f"{nm} is out of capacity",
                [f"Observed utilization {s['utilization']:.0%} across {s['servers']} parallel slots",
                 f"Average wait {s['avg_wait_d']:.1f} days vs {others_wait:.1f}d typical elsewhere"],
                0.55 + 0.45 * _clip01((s["utilization"] - 0.85) / 0.15))
        elif s["avg_wait_d"] >= max(0.5, 1.8 * others_wait):
            add(s, "pickup", f"Work sits unnoticed before {nm}",
                [f"Waits {s['avg_wait_d']:.1f} days to start, but the team is only {s['utilization']:.0%} busy",
                 f"{s['handoff_rate']:.0%} of arrivals involve a handoff to a different owner"],
                0.5 + 0.2 * _clip01(s["avg_wait_d"] / (4 * others_wait + 1e-6)))
        if s["sends_back_rate"] >= 0.15:
            add(s, "rework", f"{nm} sends a lot of work back",
                [f"{s['sends_back_rate']:.0%} of reviews end with the work returned for another round",
                 f"Every loop costs another wait plus another pass of the earlier stage"],
                0.45 + min(0.5, s["sends_back_rate"] * 1.4))
        if s["rework_rate"] >= 0.15 and s["sends_back_rate"] < 0.15:
            add(s, "rework", f"{nm} gets re-done too often",
                [f"{s['rework_rate']:.0%} of cases come back through this stage more than once",
                 f"That adds {s['rework_days_per_case']:.1f} days to the average case"],
                0.45 + min(0.5, s["rework_rate"] * 1.4))
    for s in stages:
        if s["role"] == "starved":
            add(s, "starved", f"{s['name']} is starved by upstream delays",
                [f"Only {s['utilization']:.0%} busy: capacity exists but work arrives late and in bursts",
                 f"Waits here are short ({s['avg_wait_d']:.1f}d), so the jam isn't here"],
                0.5 + 0.4 * (1 - s["utilization"]))
    causes.sort(key=lambda c: -c["confidence"])
    for i, c in enumerate(causes):
        c["id"] = f"c{i + 1}"

    by_stage = {}
    for c in causes:
        by_stage.setdefault(c["stage"], []).append(c["id"])
    top_ids = by_stage.get(top["name"], [])
    all_delay_ids = [c["id"] for c in causes if c["kind"] != "starved"]
    starved = [s for s in stages if s["role"] == "starved"]

    symptoms = [
        {"id": "s1", "text": f"A typical case takes {overall['median_lead_time_d']:.0f} days from first touch to "
                             f"{overall['final_stage']}", "linked": top_ids or all_delay_ids},
        {"id": "s2", "text": f"{overall['wait_share']:.0%} of the clock is waiting, not working",
         "linked": all_delay_ids},
        {"id": "s3", "text": f"Only about {overall['throughput_per_week']:.0f} cases a week make it all the way "
                             f"to {overall['final_stage']}", "linked": top_ids or all_delay_ids},
    ]
    if starved:
        s = starved[0]
        symptoms.append({"id": "s4", "text": f"{s['name']} looks under-used ({s['utilization']:.0%} busy)",
                         "linked": by_stage.get(s["name"], []) + top_ids})
    if overall["rework_rate"] >= 0.1:
        symptoms.append({"id": "s5", "text": f"{overall['rework_rate']:.0%} of cases loop back at least once",
                         "linked": [c["id"] for c in causes if c["kind"] == "rework"]})
    return causes, symptoms


# --------------------------------------------------------------------------- fixes
def _fixes(stages, causes, model):
    msd = {m["name"]: m for m in model["stages"]}
    sd = {s["name"]: s for s in stages}
    fixes = []

    def owner_of(stage_name):
        o = sd[stage_name]["owners"]
        return o[0]["name"] if o else "Ops lead"

    for c in causes:
        s, m = sd[c["stage"]], msd[c["stage"]]
        base = m["visits"] * m["wait_event"]
        kind = c["kind"]
        if kind == "batching":
            fixes.append({"stage": s["name"], "kind": kind, "owner": owner_of(s["name"]), "effort": "S",
                          "title": f"Replace {s['name']} batches with a 4-hour response promise",
                          "detail": "Review daily instead of on fixed days, name a delegate for routine items, "
                                    "and auto-ping anything older than one working day.",
                          "steps": ["Name a delegate approver for routine / lower-value items",
                                    "Open daily review windows (late morning and late afternoon)",
                                    "Add a 24h auto-nudge to the owner's chat for anything pending"],
                          "impact_days": _f(base * 0.7, 1)})
        elif kind == "capacity":
            fixes.append({"stage": s["name"], "kind": kind, "owner": owner_of(s["name"]), "effort": "L",
                          "title": f"Add capacity or cap work-in-progress at {s['name']}",
                          "detail": "Utilisation is past the point where queues explode. Add a person, "
                                    "route overflow elsewhere, or stop starting new work until it clears.",
                          "steps": ["Set a WIP limit and make it visible",
                                    "Route overflow to the next-least-busy team",
                                    "Re-measure in two weeks"],
                          "impact_days": _f(base * 0.5, 1)})
        elif kind == "pickup":
            fixes.append({"stage": s["name"], "kind": kind, "owner": owner_of(s["name"]), "effort": "S",
                          "title": f"Auto-assign and nudge work entering {s['name']}",
                          "detail": "Work waits because nobody is told it's theirs. Assign on arrival and "
                                    "alert after a set quiet period.",
                          "steps": ["Auto-assign an owner when the previous stage closes",
                                    "Notify the owner immediately",
                                    "Escalate if untouched after 24 hours"],
                          "impact_days": _f(base * 0.5, 1)})
        elif kind == "rework":
            prev = [x for x in stages if x["order"] < s["order"] and x["name"] != s["name"]]
            feeder = prev[-1]["name"] if prev else s["name"]
            fixes.append({"stage": s["name"], "kind": kind, "owner": owner_of(feeder), "effort": "M",
                          "title": f"Stop the boomerang: add a pre-submit checklist before {s['name']}",
                          "detail": "Log the top reasons work comes back, then bake those checks into the "
                                    "stage before so it arrives right the first time.",
                          "steps": ["Tag every send-back with a reason for two weeks",
                                    f"Turn the top 3 reasons into a checklist in {feeder}",
                                    "Track send-back rate weekly"],
                          "impact_days": _f(max(s["rework_days_per_case"], 0) * 0.5, 1)})
        elif kind == "starved":
            fixes.append({"stage": s["name"], "kind": kind, "owner": owner_of(s["name"]), "effort": "S",
                          "title": f"Put {s['name']}'s idle capacity to work earlier",
                          "detail": "Once the upstream jam clears this team will be flooded, so prep now: "
                                    "pre-kickoff briefs, resourcing and scheduling for deals that are likely to land.",
                          "steps": ["Pre-allocate people for deals in late stages",
                                    "Start onboarding prep before sign-off where it's safe",
                                    "Watch utilisation as flow speeds up"],
                          "impact_days": 0.0})
    for i, f in enumerate(fixes):
        f["id"] = f"BD-{i + 1}"
    return fixes


# --------------------------------------------------------------------------- narrative
def _narrative(report, top, runner):
    o = report["overall"]
    kinds = [c["kind"] for c in report["causes"] if c["stage"] == top["name"]]
    kind = kinds[0] if kinds else "pickup"
    share = top["delay_share"]
    conf = 0.5
    if runner:
        conf = 0.5 + 0.45 * (1 - (runner["_raw_delay"] if "_raw_delay" in runner else runner["delay_share"])
                             / max(1e-9, (top["_raw_delay"] if "_raw_delay" in top else top["delay_share"])))
    conf = _clip01(conf)

    if share < 0.2:
        headline = "No single villain here: it's a gang of small delays."
        summary = (f"The biggest queue ({top['name']}) holds only {share:.0%} of all delay. Fixing one step "
                   f"won't move much, so start by trimming the waits between stages ({o['wait_share']:.0%} of the clock).")
    else:
        headline = {
            "batching": f"{top['name']} is where work goes to nap.",
            "pickup": f"{top['name']} is where work goes to nap.",
            "capacity": f"{top['name']} is a traffic jam wearing a name tag.",
            "rework": f"{top['name']} keeps handing work back like a boomerang.",
        }.get(kind, f"{top['name']} is where work goes to nap.")
        why = {
            "batching": (f"It only runs on {' & '.join(top['batch_days'])}, so work waits for the calendar, "
                         f"not for effort. The people there are busy just {top['utilization']:.0%} of the time."),
            "pickup": f"The team is only {top['utilization']:.0%} busy, so work is waiting to be noticed, not worked on.",
            "capacity": f"The team is running at {top['utilization']:.0%}, so queues build faster than they clear.",
            "rework": f"{top['sends_back_rate']:.0%} of what goes through comes straight back for another round.",
        }.get(kind, "")
        summary = (f"Work waits {top['avg_wait_d']:.1f} days before {top['name']} even starts, and {share:.0%} of "
                   f"all delay in your pipeline lives right there. {why}")
    return {"source": "rules", "headline": headline, "summary": summary,
            "confidence": _f(conf, 2), "kind": kind,
            "chips": [f"{top['avg_wait_d']:.1f}d average wait", f"{share:.0%} of all delay",
                      f"{top['utilization']:.0%} busy"]}


# --------------------------------------------------------------------------- compare
def compare(before: dict, after: dict) -> dict:
    b, a = before["overall"], after["overall"]
    bs = {s["name"]: s for s in before["stages"]}
    as_ = {s["name"]: s for s in after["stages"]}
    bn = b["bottleneck"]

    def row(label, bv, av, unit, lower_better):
        delta = (av - bv) / bv * 100 if bv else 0.0
        better = (av < bv) if lower_better else (av > bv)
        return {"label": label, "before": _f(bv, 1), "after": _f(av, 1), "unit": unit,
                "delta_pct": _f(delta, 0), "better": bool(better)}

    metrics = [
        row("Median lead-to-cash", b["median_lead_time_d"], a["median_lead_time_d"], "d", True),
        row("Time spent waiting", b["wait_share"] * 100, a["wait_share"] * 100, "%", True),
        row("Cases finished per week", b["throughput_per_week"], a["throughput_per_week"], "/wk", False),
        row("Cases stuck in queues", b["stuck_cases"], a["stuck_cases"], "", True),
        row("Cases that loop back", b["rework_rate"] * 100, a["rework_rate"] * 100, "%", True),
    ]
    if bn in as_:
        metrics.insert(1, row(f"Wait before {bn}", bs[bn]["avg_wait_d"], as_[bn]["avg_wait_d"], "d", True))
    lead_drop = (b["median_lead_time_d"] - a["median_lead_time_d"]) / max(1e-9, b["median_lead_time_d"])
    stage_waits = [{"name": n, "before": bs[n]["avg_wait_d"], "after": as_[n]["avg_wait_d"]}
                   for n in bs if n in as_]
    return {
        "metrics": metrics, "stage_waits": stage_waits,
        "worked": bool(lead_drop >= 0.1),
        "lead_drop_pct": _f(lead_drop * 100, 0),
        "days_saved": _f(b["median_lead_time_d"] - a["median_lead_time_d"], 1),
        "old_bottleneck": bn, "new_bottleneck": a["bottleneck"],
        "moved": bool(a["bottleneck"] != bn),
    }
