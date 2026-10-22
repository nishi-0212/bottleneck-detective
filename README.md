# Bottleneck Detective

An AI-assisted operations analyst. Feed it a workflow log (CRM, tickets, projects) and it
reconstructs the process, times every wait, separates symptoms from causes, simulates fixes
and later proves whether they worked.

```
bottleneck-detective/
  backend/    FastAPI + pandas analyzer, optional Groq narrative
  frontend/   Vite + React + framer-motion
```

## Run locally

### Backend (no venv needed)

```
cd backend
python -m pip install -r requirements.txt
copy .env.example .env        (macOS/Linux: cp .env.example .env)   # add GROQ_API_KEY (optional)
python -m uvicorn main:app --reload --port 8000
```

Works without a Groq key (rules-based narrative). With a key, the headline, summary and fix
notes are rewritten by a non-Llama Groq model (`GROQ_MODEL`, default `openai/gpt-oss-120b`).
All numbers are computed in `analyzer.py`; the LLM never touches them.

### Frontend

```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The frontend talks to `http://localhost:8000` unless
`VITE_API_URL` is set (see `frontend/.env.example`).

## Using the app

1. Open the site and click **Try sample data**. It works instantly, even without the backend.
2. For your own data: upload a CSV (one row per step a case went through: case id, step, start, end, optional owner and value). Confirm the matched columns and run.
3. Read the 6 steps in order: Verdict, Where time goes, Why it happens, What-if, What to change, Did it work.

Dates in `yyyy-mm-dd`, `dd/mm/yyyy` or `mm/dd/yyyy` all work; `,` `;` tab and `|` delimiters are detected.
Excel files: save as CSV first. Download a template from the upload section.

## Deploy

**Backend on Render** (`render.yaml` is included, or create a Web Service manually):
- Root directory `backend`
- Build: `python -m pip install -r requirements.txt`
- Start: `python -m uvicorn main:app --host 0.0.0.0 --port $PORT`
- Env: `GROQ_API_KEY` (optional), `CORS_ORIGINS` = your Vercel URL (no trailing slash)

**Frontend on Vercel**:
- Root directory `frontend` (framework Vite is auto-detected)
- Env: `VITE_API_URL` = your Render URL, e.g. `https://bottleneck-detective-api.onrender.com`

Free Render services sleep; the first upload after idle can take ~30s. The sample data does not need the backend.

## Regenerating the bundled sample

`cd backend && python export_demo.py` rewrites `frontend/src/data/demo-*.json` and `frontend/public/sample-*.csv`.
