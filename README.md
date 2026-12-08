<div align="center">

# 💸 SpendWise
### Personal Finance & Expense Analytics Dashboard

[![React](https://shields.io)](https://react.dev)
[![TypeScript](https://shields.io)](https://typescriptlang.org)
[![Tailwind CSS](https://shields.io)](https://tailwindcss.com)
[![FastAPI](https://shields.io)](https://tiangolo.com)
[![MySQL](https://shields.io)](https://mysql.com)
[![Docker](https://shields.io)](https://docker.com)
[![Kubernetes](https://shields.io)](https://kubernetes.io)

**Transform raw daily expenses into interactive spending charts, smart budget alerts, and exportable financial reports.**

[Live Demo](#) • [Report Bug](#) • [Request Feature](#)

</div>

---

## 📸 Screenshots

> *Tip: Replace these placeholders with real screenshots of your Analytics Dashboard, Dark Mode, and `kubectl get pods` output!*

| Analytics Dashboard & Charts | Transactions & Budget Alerts |
| :---: | :---: |
| ![Dashboard Preview](https://placeholder.com) | ![Transactions Table](https://placeholder.com) |

---

## ✨ Key Features

### 🎨 Frontend Engineering
* **Interactive Data Visualizations:** Dynamic monthly spending **Bar Charts** and category-wise **Donut Charts** powered by **Recharts**.
* **Smart Budget Tracking:** Visual progress bars per category with automated **80% threshold warning alerts** so users never overspend.
* **Fast Transaction Management:** Full CRUD operations with date-range pickers, category filters, skeleton loading states, pagination, and **one-click CSV export**.
* **Modern UX:** Mobile-first responsive layout, persistent **Dark / Light Mode**, and seamless token refresh via Axios interceptors.

### ⚙️ Backend & API Design (`/api/v1`)
* **SQL-Powered Analytics:** Optimized MySQL `GROUP BY` and `SUM()` aggregation queries serving real-time monthly and category summaries.
* **Production-Grade Security:**
  * `bcrypt` password hashing.
  * Short-lived **JWT Access Tokens** + **HttpOnly Secure Refresh Cookies** (XSS protection).
  * Rate-limited authentication endpoints (`slowapi`) to block brute-force login attempts.
  * Strict **Pydantic** payload validation and parameterized **SQLAlchemy** queries (SQL injection protection).

### ☸️ Cloud-Native Deployment
* **Multi-Stage Non-Root Docker Builds:** Lightweight `node -> nginx` frontend (~25MB) and `python-slim` backend containers running as non-root users.
* **Kubernetes Orchestration:** 3-tier architecture featuring a `MySQL StatefulSet` (with `PersistentVolumeClaim`), `liveness/readiness` health probes, `ConfigMap` (for currency/budget defaults), `NetworkPolicies` (isolating port `3306` strictly to backend pods), and `Ingress` routing.

---

## 🏗️ System Architecture

```text
                        ┌─────────────────────────────┐
                        │     Kubernetes Ingress      │
                        └──────────────┬──────────────┘
                                       │
                 ┌─────────────────────┴─────────────────────┐
                 │ (/)                                       │ (/api/v1)
                 ▼                                           ▼
  ┌─────────────────────────────┐             ┌─────────────────────────────┐
  │   Frontend Deployment (2x)  │             │   Backend Deployment (2x)   │
  │ React + TS + Recharts/Nginx │             │  Python FastAPI + Analytics │
  └─────────────────────────────┘             └──────────────┬──────────────┘
                                                             │ NetworkPolicy
                                                             │ (Port 3306 Only)
                                                             ▼
                                              ┌─────────────────────────────┐
                                              │      MySQL StatefulSet      │
                                              │   + PersistentVolumeClaim   │
                                              └─────────────────────────────┘
```

---

## 📂 Project Structure

```text
spendwise/
├── frontend/                 # React + TypeScript + Tailwind + Recharts
│   ├── src/
│   │   ├── components/       # Charts, BudgetBars, ExpenseModal, Navbar
│   │   ├── pages/            # Login, AnalyticsDashboard, Transactions
│   │   └── services/         # Axios client with JWT refresh interceptor
│   ├── Dockerfile            # Multi-stage Node -> Nginx non-root build
│   └── nginx.conf
├── backend/                  # Python FastAPI + SQLAlchemy
│   ├── app/
│   │   ├── api/v1/           # Auth, Expenses, Budgets, Analytics, Health
│   │   ├── core/             # Security, JWT, Rate Limiter
│   │   └── models/           # SQLAlchemy Users, Expenses, Budgets tables
│   ├── Dockerfile            # Non-root Python-slim build
│   └── requirements.txt
├── k8s/                      # Kubernetes Manifests
│   ├── configmap.yaml
│   ├── secrets.yaml
│   ├── mysql-statefulset.yaml
│   ├── backend-deployment.yaml
│   ├── frontend-deployment.yaml
│   ├── network-policy.yaml
│   └── ingress.yaml
└── docker-compose.yml        # One-command local environment with seed data
```

---

## 🚀 Getting Started

### Option 1: Run Locally with Docker Compose
Make sure Docker Desktop is installed and running.

```powershell
docker compose up --build
```
Open `http://localhost:8080`. The local demo account is `demo@example.com` / `SpendWiseDemo!`.

### Option 2: Run Locally Without Docker
Use SQLite for local development. Run the backend commands in one terminal:

```powershell
cd backend
python -m pip install -r requirements.txt
$env:DATABASE_URL = "sqlite:///./spendwise.local.db"
python -m alembic upgrade head
python -m app.seed
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

In a second terminal, start the frontend:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The Vite development server proxies API calls to the local backend. The local demo account is `demo@example.com` / `SpendWiseDemo!`.

---

### Option 3: Deploy to Kubernetes (Minikube / Docker Desktop)

```bash
# 1. Apply Secrets and ConfigMaps
kubectl apply -f k8s/secrets.yaml
kubectl apply -f k8s/configmap.yaml

# 2. Deploy MySQL StatefulSet & NetworkPolicy
kubectl apply -f k8s/mysql-statefulset.yaml
kubectl apply -f k8s/network-policy.yaml

# 3. Deploy Backend & Frontend
kubectl apply -f k8s/backend-deployment.yaml
kubectl apply -f k8s/frontend-deployment.yaml

# 4. Configure Ingress Routing
kubectl apply -f k8s/ingress.yaml

# Verify all pods are running
kubectl get pods
```

---

## Deploy Frontend and Backend to Vercel

The root `vercel.json` configures the Vite frontend and FastAPI backend as Vercel Services. The frontend and `/api/*` routes share one deployment domain. In the Vercel project's Settings, set **Root Directory** to the repository root (`.`), not `frontend`, so Vercel reads `vercel.json`. Do not set `VITE_API_URL`; the frontend uses `/api/v1` on the same domain.

The API requires a persistent, network-accessible MySQL database. Add these environment variables to the Vercel project before deploying:

- `ENVIRONMENT=production`
- `SECRET_KEY` set to a long, random value
- `DATABASE_URL` set to the MySQL SQLAlchemy connection URL
- `COOKIE_SECURE=true`
- `COOKIE_SAMESITE=strict`

Use a separate database for Preview deployments. The backend build runs Alembic migrations against the configured database. Production sign-up is available; the local demo account is not created automatically in production.

After deployment, add the custom domain to the Vercel project and set the DNS records Vercel specifies at its registrar. DNS must be active and verified before HTTPS will work.

---

## 🛡️ API Endpoints Overview (`/api/v1`)

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :---: |
| `GET` | `/api/v1/health` | Database & service health probe | ❌ |
| `POST` | `/api/v1/auth/register` | Register a new user | ❌ |
| `POST` | `/api/v1/auth/login` | Authenticate & set `HttpOnly` cookie | ❌ |
| `GET` | `/api/v1/analytics/summary` | Monthly & category spending totals | ✅ |
| `GET` | `/api/v1/expenses` | Filtered & paginated expense list | ✅ |
| `POST` | `/api/v1/expenses` | Add a new expense record | ✅ |
| `PUT` | `/api/v1/budgets` | Set or update category budget limits | ✅ |

---

## 👨‍💻 Author

**Your Name**  
Frontend Developer | React • TypeScript • Cloud-Native Enthusiast  
[![LinkedIn](https://shields.io)](https://linkedin.com)
[![GitHub](https://shields.io)](https://github.com)
