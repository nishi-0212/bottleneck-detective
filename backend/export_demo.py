"""Regenerates the demo reports bundled into the frontend (so the sample works with no backend).

    python export_demo.py
"""
import json
import pathlib

from analyzer import analyze, compare
from demo_data import demo_csv

out = pathlib.Path(__file__).resolve().parent.parent / "frontend" / "src" / "data"
out.mkdir(parents=True, exist_ok=True)

before = analyze(demo_csv("before"))
after = analyze(demo_csv("after"))
before["meta"]["demo"] = True
after["meta"]["demo"] = True
for name, obj in (("demo-before", before), ("demo-after", after), ("demo-compare", compare(before, after))):
    (out / f"{name}.json").write_text(json.dumps(obj, separators=(",", ":")))
    print("wrote", out / f"{name}.json")

pub = out.parent.parent / "public"
pub.mkdir(exist_ok=True)
(pub / "sample-log.csv").write_bytes(demo_csv("before"))
(pub / "sample-log-after.csv").write_bytes(demo_csv("after"))
print("wrote sample CSVs to", pub)
