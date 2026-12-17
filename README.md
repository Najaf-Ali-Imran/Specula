# Specula — Multimodal AI Mobile Workspace

**Course:** Web Engineering & AI  
**Stack:** Next.js (App Router, Plain JS/JSX, Pure CSS, Recharts) + FastAPI (Python) + MongoDB + scikit-learn

Specula is a full-stack AI web application featuring an interactive **Virtual Android Mobile Workspace** inside the browser. It uses a **Hybrid Local-First + Optional GPU Bridge** architecture:
- **Local CPU Core (100% Runnable Offline/CPU):** A 5-stage scikit-learn pipeline trained on the **UCI HAPT** smartphone sensor dataset (`10,929` rows, `561` features, `12` posture & transition classes), loaded once at FastAPI startup.
- **Optional Private GPU Bridge:** Admins can connect a live `trycloudflare.com` URL to proxy audio/telemetry to private Kaggle GPU models (Voicewatch, LibriCount speaker counting, FSD50K threat detection). When the GPU server is offline, the entire app still works 100% locally.

---

## Tech Stack
- **Frontend:** Next.js 15 (App Router, plain `.js`/`.jsx`), React 19, pure CSS (`globals.css`), Recharts, Lucide icons
- **Backend:** FastAPI, Uvicorn, Pydantic v2, PyMongo (MongoDB Atlas / local MongoDB)
- **Security:** Salted `bcrypt` password hashing, OAuth2 `/token` login, 30-minute `HS256` JWT, `user` & `admin` RBAC, strict CORS
- **AI / ML:** scikit-learn (`VarianceThreshold`, `StandardScaler`, `PCA`, `LogisticRegression`), pandas, numpy, joblib

---

## Project Structure

```text
Web/
├── README.md
├── .gitignore
├── run.py                        # Single-command launcher (backend + frontend)
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── run_pipeline.py           # Runs all 5 AI pipeline stages in order
│   ├── main.py                   # FastAPI app, lifespan model loader, routes
│   ├── db.py                     # MongoDB client & collections
│   ├── auth.py                   # Register, OAuth2 /token, JWT, RBAC
│   ├── bridge.py                 # Optional Cloudflare GPU proxy routes
│   ├── schemas.py                # Pydantic request/response models
│   └── pipeline/
│       ├── __init__.py
│       ├── gather.py             # Stage 1: Load/validate UCI HAPT -> MongoDB
│       ├── clean.py              # Stage 2: Nulls, duplicates, IQR outliers, types
│       ├── features.py           # Stage 3: VarianceThreshold + Scaler + PCA(80)
│       ├── model.py              # Stage 4: Train LogisticRegression + load/predict
│       └── evaluate.py           # Stage 5: Test metrics, CM, ROC -> MongoDB
└── frontend/
    ├── .env.example
    ├── package.json
    ├── next.config.mjs
    └── src/
        ├── app/
        │   ├── globals.css
        │   ├── layout.jsx
        │   ├── icon.svg
        │   ├── page.jsx          # Landing page (SSG)
        │   ├── docs/page.jsx     # Pipeline docs + model summary (ISR, 60s)
        │   ├── login/page.jsx    # Login (CSR)
        │   ├── register/page.jsx # Register (CSR)
        │   ├── dashboard/page.jsx# Protected Virtual Phone + CRUD logs + Admin (CSR)
        │   └── metrics/page.jsx  # Protected Recharts + Confusion Matrix (CSR)
        ├── components/
        │   ├── SpeculaLogo.jsx
        │   ├── Navbar.jsx
        │   ├── PhoneFrame.jsx
        │   ├── Card.jsx
        │   ├── ChartCard.jsx
        │   ├── FormInput.jsx
        │   └── Loader.jsx
        ├── hooks/
        │   └── useAuth.js
        └── lib/
            └── api.js
```

---

## How to Run (Step-by-Step)

1. **Configure Backend Environment:**
   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```
   Open `backend/.env` and set `MONGO_URI` (local MongoDB or Atlas) and a long random `JWT_SECRET`.

2. **Create Python Virtual Environment & Install Dependencies:**
   ```powershell
   py -m venv backend\.venv
   backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
   ```

3. **Run the 5-Stage AI Pipeline (Downloads UCI HAPT, Trains Model, Populates MongoDB):**
   ```powershell
   cd backend
   .\.venv\Scripts\python.exe run_pipeline.py
   cd ..
   ```

4. **Configure & Install Frontend:**
   ```powershell
   Copy-Item frontend\.env.example frontend\.env.local
   cd frontend
   npm install
   cd ..
   ```

5. **Start Backend & Frontend Together:**
   ```powershell
   py run.py
   ```
   - Frontend: `http://localhost:3000`
   - Backend API: `http://127.0.0.1:8000` (Swagger docs at `/docs`)
   - Press `Ctrl+C` to stop both servers cleanly.

---

## AI Pipeline & Evaluation Metrics

| Stage | File | Responsibility |
| :--- | :--- | :--- |
| 1. Gather | `backend/pipeline/gather.py` | Downloads/extracts UCI HAPT, validates `561` features via Pydantic, saves `10,929` rows to MongoDB |
| 2. Clean | `backend/pipeline/clean.py` | Median null-fill, duplicate removal, L2-norm `3.0*IQR` outlier filtering, type normalization |
| 3. Features | `backend/pipeline/features.py` | `VarianceThreshold(0.001)` -> `StandardScaler()` -> `PCA(80)` fit on training split only |
| 4. Model | `backend/pipeline/model.py` | Trains `LogisticRegression`, saves `hapt_model.joblib` + 12 real held-out test samples |
| 5. Evaluate | `backend/pipeline/evaluate.py` | Computes metrics, 12x12 Confusion Matrix, and 35-point macro OvR ROC curve to MongoDB |

**Held-Out Test Set Results (`3,162` samples, `hapt-local-v1`):**
- **Accuracy:** `90.89%`
- **Precision (weighted):** `90.98%`
- **Recall (weighted):** `90.89%`
- **F1 Score (weighted):** `90.86%`
- **Macro OvR ROC AUC:** `98.21%`

---

## Next.js Rendering Strategy

| Route | Rendering Mode | Purpose |
| :--- | :--- | :--- |
| `/` | **SSG** | Static editorial landing page |
| `/docs` | **ISR (`revalidate = 60`)** | Pipeline documentation + live model leaderboard from FastAPI |
| `/login`, `/register` | **CSR** | Controlled forms with validation and JWT auth |
| `/dashboard`, `/metrics` | **CSR (Protected)** | Virtual Android Phone workspace, CRUD logs, admin bridge, and Recharts |

---

## API & Security Summary
- **Auth:** `POST /register` (salted `bcrypt`; first user becomes `admin`), `POST /token` (OAuth2 password flow -> 30-min `HS256` JWT), `GET /me`.
- **RBAC:** `require_admin` (`403` for non-admins) protects `/admin/users`, `/admin/users/{id}/role`, `/admin/reload-model`, `PUT /bridge/url`, and `/logs?all_users=true`.
- **AI & Logs:** `POST /predict`, `GET /samples`, `GET /metrics`, `GET /public/leaderboard`, and full `/logs` CRUD (`GET`, `POST`, `PUT`, `DELETE`).
- **GPU Bridge:** `GET /bridge/status`, `PUT /bridge/url`, and authenticated proxies under `/bridge/*`.

---

## Screenshots

![Landing Page](screenshots/landing.png)
![Dashboard Virtual Phone](screenshots/dashboard.png)
![Evaluation Metrics](screenshots/metrics.png)
