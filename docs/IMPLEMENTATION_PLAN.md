# RescueLoop AI — Prioritized Implementation Plan

> **Goal:** Transform the working starter prototype into a competition-winning, genuinely agentic, visually polished food rescue coordination platform aligned with hackathon scoring:
> **Idea, Development & Feasibility (40%) · UI/UX (25%) · Deployment (15%) · Presentation (10%) · Opening Quiz (10%)**

---

## Phase 1: Foundation, Tooling & Persistence (High Priority)
**Why:** Unblocks clean multi-file development, real state management, and reliable deployment.
- **Git & Config Hygiene:** Initialize `.git` inside `RescueLoop-AI/` (keeping `.env` ignored); add `frontend/tsconfig.json` and `frontend/vite.config.ts`.
- **Modularize Codebase:**
  - Backend: split `backend/main.py` into `app/core/`, `app/models/`, `app/schemas/`, `app/agents/`, `app/services/`, `app/api/`.
  - Frontend: install Tailwind CSS, shadcn/ui primitives, `lucide-react`, `recharts`, `framer-motion`, and `react-router-dom` (or clean view state); split into `src/components/`, `src/pages/`, `src/lib/api.ts`, `src/types/`.
- **SQLite + SQLAlchemy Persistence (`app/models/`):**
  - Tables: `donors`, `donations`, `ngos`, `vehicles`, `rescue_plans`, `allocations`, `disruption_events`, `agent_logs`.
  - Auto-seed realistic demo dataset on startup when DB is empty (clearly labeled as demo data, plus CRUD for real user-entered records).

## Phase 2: 7-Agent LangGraph + Groq + OR-Tools Architecture (40% Evaluation Weight)
**Why:** The primary hackathon differentiator is **autonomous dynamic replanning** with deterministic safety and real optimization.
1. **Supervisor Agent (LangGraph + Groq Tool-Calling):** Orchestrates agent routing, interprets disruption events, and invokes validated tools (no hallucinated state). Log Groq errors cleanly instead of silent `except Exception`.
2. **Food Safety Agent (Deterministic + Human Verification):** Validates expiry window, storage type/temperature compliance, and mandatory human verification flag. AI never certifies food as safe.
3. **NGO Demand Matching Agent:** Filters and scores NGOs by remaining capacity, dietary/category compatibility, urgency, and delivery window feasibility.
4. **Allocation Agent (OR-Tools CP-SAT):** Multi-objective optimization maximizing rescued meals and priority satisfaction while minimizing travel time/distance, respecting `completed` deliveries and `excluded` NGOs.
5. **Logistics Agent:** Assigns vehicles/couriers with capacity constraints, computes multi-stop/road-aware ETAs (OSRM public API with Haversine/speed fallback), and generates route geometry for Leaflet.
6. **Dynamic Replanning Agent:** Stateful event-driven replanning across all **6 required disruption types**:
   - NGO rejection
   - NGO capacity change
   - Delivery delay / traffic
   - Vehicle breakdown
   - Food expiry tightening
   - New urgent food requirement
   - Produces structured **Before vs. After Plan Diff** + reasoning trace.
7. **Impact Analysis Agent:** Calculates meals rescued, kg food diverted, estimated CO2e avoided, and waste diversion rate from persisted delivery/allocation data.

## Phase 3: Premium Forest-Green & Off-White UI/UX (25% Evaluation Weight)
**Why:** Judges experience the platform visually; clarity, responsiveness, and live agent observability win UI/UX points.
- **Design System:** Forest-green (`#12382c`, `#16845d`) & off-white (`#f3f6f1`) palette, crisp typography, consistent card spacing, subtle Framer Motion transitions, and clear `DEMO MODE` vs live data badges.
- **Navigation & Pages:**
  1. **Overview Dashboard:** KPI cards (available, planned, delivered, unallocated, CO2e saved), active rescues, recent replanning events.
  2. **Donations & Donors:** Create/manage surplus food donations with expiry, food type, and human safety verification checklist; manage donor directory.
  3. **NGO Network:** Manage NGOs, live capacities, dietary needs, and reliability/status.
  4. **Live Rescue Operations & Interactive Map:** Full Leaflet map with donor/NGO markers, vehicle status, route polylines, and mark-as-delivered actions (sending real `completed` counts).
  5. **AI Agent Command Center:** Live LangGraph node pipeline visualizer, Groq reasoning/tool-call trace, OR-Tools solver metrics, and Before/After allocation diff.
  6. **Interactive Demo Playground:** One-click disruption triggers (NGO rejection, capacity drop, vehicle breakdown, traffic delay, expiry tightening, urgent request) to showcase autonomous replanning live.
  7. **Impact Analytics:** Recharts visualizations (meals rescued over time, NGO distribution, disruption recovery rate, CO2e impact).
  8. **Settings & About:** API health, Groq model status, reset demo data, architecture/safety disclaimers.

## Phase 4: Verification, Deployment & Hackathon Polish (15% + 10% Presentation)
- **Automated Tests:** Expand `pytest` to cover DB CRUD, all 6 disruption replanning scenarios, safety blocking, OR-Tools edge cases, and `completed` delivery preservation; verify `tsc --noEmit` and `vite build`.
- **Deployment:**
  - Add `frontend/vercel.json` (SPA rewrites), deploy `frontend/` to Vercel with `VITE_API_URL`.
  - Deploy `backend/` to Render (`uvicorn main:app --host 0.0.0.0 --port $PORT`) with `GROQ_API_KEY`, `GROQ_MODEL`, and production `CORS_ORIGINS`.
  - Verify live public URLs end-to-end.
- **Presentation Readiness:** Prepare a 2-minute live demo script (300 meals -> human verification -> initial OR-Tools plan -> trigger NGO rejection + vehicle breakdown -> show Before/After diff & Agent Command Center).

---

## Files Requiring Creation / Modification

| Area | Planned Files |
|---|---|
| Repo / Config | `.git/`, `frontend/tsconfig.json`, `frontend/vite.config.ts`, `frontend/vercel.json`, `frontend/tailwind.config.js` |
| Backend Core & DB | `backend/main.py` (refactored), `backend/app/database.py`, `backend/app/models.py`, `backend/app/schemas.py`, `backend/app/seed.py` |
| Backend AI & Solver | `backend/app/agents/graph.py`, `backend/app/agents/nodes.py`, `backend/app/services/optimizer.py`, `backend/app/services/routing.py` |
| Backend Tests | `backend/test_main.py` (expanded), `backend/requirements.txt` (add `sqlalchemy`) |
| Frontend Shell & UI | `frontend/package.json`, `frontend/src/main.tsx`, `frontend/src/App.tsx`, `frontend/src/style.css`, `frontend/src/lib/api.ts` |
| Frontend Pages | `frontend/src/pages/{Overview,Donations,Donors,Ngos,Operations,CommandCenter,Playground,Impact,Settings}.tsx` |
