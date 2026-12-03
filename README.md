# SpendWise

SpendWise is a personal finance dashboard monorepo with a React analytics interface, a FastAPI/MySQL service, and Docker/Kubernetes deployment configuration.

## Frontend

The `frontend/` application uses React, TypeScript, Tailwind CSS, Recharts, Axios, and Vite.

```powershell
cd frontend
npm install
npm run dev
```

For a complete local stack, run `docker compose up --build` from the repository root and open `http://localhost:8080`. The seeded demo account is `demo@example.com` / `SpendWiseDemo!`. To run Vite separately, start the backend and MySQL first; the Vite dev server proxies `/api` requests to `localhost:8000`.

Sign-in, transaction reads, analytics, budgets, and expense CRUD use the API. Amounts are displayed in Indian Rupees (INR) with Indian number grouping; stored values are not automatically converted. Balance and recurring monthly income are entered under Financial details; monthly spend and savings rate are calculated from the user's saved expenses and settings. `VITE_API_URL` can point the Axios client at the versioned API (defaults to `/api/v1`).

The frontend uses Rollup's WASM implementation so production builds also work on Windows hosts where application-control policy blocks native Node modules.

Compose credentials are development defaults only. Set `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD`, and `SECRET_KEY` in the environment before deploying the Compose stack anywhere beyond a local workstation.

## Services

The FastAPI service, Docker Compose stack, and Kubernetes manifests are in `backend/`, the repository root, and `k8s/`. Database schema changes are managed with Alembic and applied before API startup.

Run backend tests locally with:

```powershell
cd backend
python -m pip install -r requirements-dev.txt
python -m pytest
```

The Kubernetes Secret file contains placeholders; replace them and provision an ingress TLS secret before deployment. Build and push both images, apply the ConfigMap, Secret, and MySQL StatefulSet first, wait for the MySQL pod to become ready, then apply `03-migration-job.yaml` and wait for that Job to complete before applying the backend and frontend Deployments, network policy, and ingress. The migration Job runs once to avoid concurrent Alembic upgrades from multiple replicas. `GET /api/v1/health` checks database readiness; `/api/v1/health/live` is the liveness probe.
