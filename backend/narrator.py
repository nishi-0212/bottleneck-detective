"""Optional Groq-written narrative on top of the numbers the analyzer computed.

The LLM never computes anything: it only gets a compact digest and rewrites the headline,
summary and fix notes in a sharper, more human voice. If there is no key, or the call
fails for any reason, the UI keeps the rules-based narrative.
"""
from __future__ import annotations

import json
import os
import re

import httpx

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
DEFAULT_MODEL = "openai/gpt-oss-120b"  # non-Llama on Groq


def _digest(report: dict) -> dict:
    stages = sorted(report["stages"], key=lambda s: -s["delay_share"])[:4]
    return {
        "overall": {k: report["overall"][k] for k in (
            "cases", "completed", "median_lead_time_d", "wait_share", "throughput_per_week",
            "rework_rate", "stuck_cases", "stuck_value", "has_value", "bottleneck")},
        "top_stages": [{k: s[k] for k in (
            "name", "avg_wait_d", "p90_wait_d", "avg_work_d", "utilization", "delay_share",
            "rework_rate", "sends_back_rate", "batching", "batch_days", "role")} for s in stages],
        "causes": [{"stage": c["stage"], "kind": c["kind"], "evidence": c["evidence"]}
                   for c in report["causes"][:5]],
        "fixes": [{"id": f["id"], "title": f["title"], "owner": f["owner"],
                   "impact_days": f["impact_days"]} for f in report["fixes"]],
    }


SYSTEM = (
    "You are the voice of 'Bottleneck Detective', a sharp, slightly cheeky operations analyst for "
    "small and mid-size businesses. You receive pre-computed numbers about where work waits in a "
    "business. Never invent or alter numbers; only use figures present in the data. Be concrete, "
    "kind to the people involved, and a little funny without being cringe. "
    "Reply with ONLY a JSON object with keys: "
    '"headline" (max 12 words, punchy, names the stage), '
    '"summary" (max 55 words, plain language, says what is wrong and why it is not the other suspects), '
    '"fix_notes" (object mapping each fix id to one sentence, max 25 words, naming the owner).'
)


def _extract_json(text: str):
    try:
        return json.loads(text)
    except Exception:
        m = re.search(r"\{.*\}", text, re.S)
        if m:
            try:
                return json.loads(m.group(0))
            except Exception:
                return None
    return None


def narrate(report: dict) -> dict:
    key = os.getenv("GROQ_API_KEY", "").strip()
    if not key:
        return {"source": "rules"}
    model = os.getenv("GROQ_MODEL", DEFAULT_MODEL)
    body = {
        "model": model,
        "messages": [{"role": "system", "content": SYSTEM},
                     {"role": "user", "content": json.dumps(_digest(report))}],
        "temperature": 0.7,
        "max_tokens": 900,
        "response_format": {"type": "json_object"},
    }
    headers = {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}
    try:
        with httpx.Client(timeout=40) as client:
            r = client.post(GROQ_URL, headers=headers, json={**body, "reasoning_effort": "low"})
            if r.status_code == 400:  # model may not accept reasoning_effort
                r = client.post(GROQ_URL, headers=headers, json=body)
            r.raise_for_status()
            data = _extract_json(r.json()["choices"][0]["message"]["content"] or "")
    except Exception:
        return {"source": "rules"}
    if not isinstance(data, dict) or not isinstance(data.get("headline"), str):
        return {"source": "rules"}
    notes = data.get("fix_notes") if isinstance(data.get("fix_notes"), dict) else {}
    return {"source": "groq", "model": model, "headline": data["headline"].strip(),
            "summary": str(data.get("summary", "")).strip(),
            "fix_notes": {str(k): str(v) for k, v in notes.items()}}
