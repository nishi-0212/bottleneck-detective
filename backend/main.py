import json
import os
from typing import Optional

from dotenv import load_dotenv
from fastapi import Body, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response

load_dotenv()

from analyzer import DataError, analyze, compare  # noqa: E402
from demo_data import demo_csv  # noqa: E402
from narrator import narrate  # noqa: E402

app = FastAPI(title="Bottleneck Detective API")

origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["*"], allow_headers=["*"])

MAX_BYTES = 25 * 1024 * 1024


@app.get("/")
def root():
    return {"name": "Bottleneck Detective", "status": "awake", "docs": "/docs"}


@app.get("/api/health")
def health():
    return {"ok": True, "llm": bool(os.getenv("GROQ_API_KEY"))}


@app.get("/api/sample")
def sample(which: str = "before"):
    return Response(demo_csv(which), media_type="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="sample-{which}.csv"'})


@app.post("/api/analyze")
async def analyze_route(file: Optional[UploadFile] = File(None), demo: Optional[str] = Form(None),
                        mapping: Optional[str] = Form(None)):
    if demo:
        content = await run_in_threadpool(demo_csv, "after" if demo == "after" else "before")
    elif file is not None:
        content = await file.read()
        if len(content) > MAX_BYTES:
            raise HTTPException(413, "That file is hefty (25 MB max). Trim it to the last few months.")
    else:
        raise HTTPException(400, "Send a CSV file, or ask for the demo case.")
    cols = None
    if mapping:
        try:
            cols = json.loads(mapping)
            assert isinstance(cols, dict)
        except Exception:
            raise HTTPException(400, "Column mapping was malformed.")
    try:
        return await run_in_threadpool(analyze, content, cols)
    except DataError as e:
        raise HTTPException(422, str(e))


@app.post("/api/narrate")
async def narrate_route(report: dict = Body(...)):
    try:
        return await run_in_threadpool(narrate, report)
    except Exception:
        return {"source": "rules"}


@app.post("/api/compare")
async def compare_route(payload: dict = Body(...)):
    try:
        return compare(payload["before"], payload["after"])
    except KeyError:
        raise HTTPException(400, "Send {before, after} reports.")
