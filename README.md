# 🔍 Bottleneck Detective

![Python](https://img.shields.io/badge/Python-blue?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![Pandas](https://img.shields.io/badge/Pandas-purple?logo=pandas&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=white)
![Groq](https://img.shields.io/badge/Groq-f55036)

An AI-assisted operations analyst. Feed it a workflow log (CRM, tickets, projects) and it
reconstructs the process, times every wait, separates symptoms from causes, simulates fixes
and later proves whether they worked.

---

## ✨ Features

- **Process reconstruction** from a plain CSV log
- **Wait-time analysis** for every step
- **Root causes**, separated from symptoms
- **What-if simulation** of fixes
- **Before/after check** on whether a fix worked
- **Works without an LLM key**: all numbers come from the analyzer, never the LLM

---

## 🧠 How It Works

1. Open the site and click **Try sample data**. It works instantly, even without the backend.
2. For your own data: upload a CSV (one row per step a case went through: case id, step, start, end, optional owner and value). Confirm the matched columns and run.
3. Read the 6 steps in order: Verdict, Where time goes, Why it happens, What-if, What to change, Did it work.

Dates in `yyyy-mm-dd`, `dd/mm/yyyy` or `mm/dd/yyyy` all work; `,` `;` tab and `|` delimiters are detected.
Excel files: save as CSV first. Download a template from the upload section.

---

## 📁 Project Structure

```
bottleneck-detective/
  backend/    FastAPI + pandas analyzer, optional Groq narrative
  frontend/   Vite + React + framer-motion
```

---

## 🚀 Run Locally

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

### Regenerating the bundled sample

`cd backend && python export_demo.py` rewrites `frontend/src/data/demo-*.json` and `frontend/public/sample-*.csv`.

---

## ☁️ Deployment

**Backend on Render** (`render.yaml` is included, or create a Web Service manually):
- Root directory `backend`
- Build: `python -m pip install -r requirements.txt`
- Start: `python -m uvicorn main:app --host 0.0.0.0 --port $PORT`
- Env: `GROQ_API_KEY` (optional), `CORS_ORIGINS` = your Vercel URL (no trailing slash)

**Frontend on Vercel**:
- Root directory `frontend` (framework Vite is auto-detected)
- Env: `VITE_API_URL` = your Render URL, e.g. `https://bottleneck-detective-api.onrender.com`

Free Render services sleep; the first upload after idle can take ~30s. The sample data does not need the backend.

---

## 🔧 Tech Stack

### 🧩 Languages
![Python](https://img.shields.io/badge/Python-blue?logo=python&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=white)

### ⚙️ Backend
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![Uvicorn](https://img.shields.io/badge/Uvicorn-499848)

### 🎨 Frontend
![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Framer Motion](https://img.shields.io/badge/Framer%20Motion-0055FF?logo=framer&logoColor=white)

### 🧠 AI & LLMs
![Groq](https://img.shields.io/badge/Groq-f55036)

### 📊 Data & Storage
![Pandas](https://img.shields.io/badge/Pandas-purple?logo=pandas&logoColor=white)
![NumPy](https://img.shields.io/badge/NumPy-013243?logo=numpy&logoColor=white)

### 🧰 Tools & Deployment
![Render](https://img.shields.io/badge/Render-46E3B7?logo=render&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-black?logo=vercel&logoColor=white)
