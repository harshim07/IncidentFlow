# IncidentFlow — CloudOps Incident Management System

IncidentFlow is a full-stack **MERN** web application for teams to coordinate IT incident response in one shared workspace. Team Leads create and assign incidents; Engineers can view the shared queue and update the status of incidents assigned to them.

## Features

- **Authentication and roles** — Registration lets each account select Engineer or Team Lead. Login loads the saved account role, and the API enforces permissions using the current database role.
- **Incidents** — Team Leads create, assign, edit, and delete shared incidents with title, description, affected service, severity (Critical / High / Medium / Low), status (Open / In Progress / Resolved), and resolution notes.
- **Assignment recommendations** — Team Leads choose from Engineers only. Candidates are ranked by their number of Open and In Progress incidents; the lowest workload is recommended, while the Team Lead makes the final choice based on expertise and urgency.
- **Team coordination** — Engineers can view the shared queue and update only the status of incidents assigned to them. Engineers cannot create, assign, edit incident details, or delete incidents.
- **Search & filters** — Search by title, filter by severity and status, paginated lists, creation dates displayed.
- **Dashboard** — Total, Open, In Progress, Resolved and Critical counts aggregated across the shared workspace.
- **UX** — Delete confirmation, loading / empty / error states, severity & status badges, responsive layouts for desktop, tablet and mobile.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite, React Router, Axios, Lucide icons, plain responsive CSS |
| Backend | Node.js + Express 4 |
| Database | MongoDB + Mongoose 8 |
| Auth | JSON Web Tokens (`jsonwebtoken`), `bcryptjs` hashing |
| Testing | Jest + Supertest + `mongodb-memory-server` (in-memory MongoDB for tests) |

## Architecture

```
IncidentFlow/
├── backend/                 # Express API (port 5000)
│   ├── config/              # db.js — Mongoose connection
│   ├── controllers/         # authController.js, incidentController.js
│   ├── middleware/          # auth.js (JWT), error.js (centralized errors)
│   ├── models/              # User.js, Incident.js
│   ├── routes/              # authRoutes.js, incidentRoutes.js
│   ├── utils/               # asyncHandler.js
│   ├── validators/          # authValidator.js, incidentValidator.js
│   ├── tests/               # auth.test.js, incident.test.js
│   ├── server.js
│   └── .env.example
└── frontend/                # React + Vite SPA (port 5173)
    └── src/
        ├── components/      # common/ (Button, Input, Badge, …), layout/ (Sidebar, ProtectedRoute)
        ├── context/         # AuthContext.jsx
        ├── hooks/           # useAuth.js, useIncidents.js
        ├── pages/           # Login, Register, Dashboard, IncidentList, IncidentForm, IncidentDetails
        ├── services/        # api.js — Axios instance with JWT interceptor
        └── utils/
```

Request flow: the React app calls the API through an Axios instance that attaches the JWT (`Authorization: Bearer …`). The `protect` middleware verifies the token, loads the current role from MongoDB, and sets `req.user`; the role is never trusted from the client at login. All authenticated members share incident visibility; assignment and creator/updater details are populated from team member records.

## Database models

**User** — `name` (required), `email` (required, unique, format-validated), `password` (required, min 6 chars — stored only as a bcrypt hash, never returned by the API), `role` (`user` engineer | `admin` team lead; defaults to `user`).

**Incident** — `title`, `description`, `affectedService` (all required), `severity` (enum), `status` (enum), `resolutionNotes`, `user` (creator reference retained for existing database records), `assignedTo` (optional User reference), `updatedBy` (User reference), timestamps.

## API endpoints

All `/api/incidents*` routes, `GET /api/auth/me`, and `GET /api/auth/members` require a valid JWT.

| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register as Engineer or Team Lead; returns `{ token, user }` |
| POST | `/api/auth/login` | Public | Login; returns `{ token, user }` |
| GET | `/api/auth/me` | Private | Current user profile |
| GET | `/api/auth/members` | Team Lead | List engineers ranked by active incident workload |
| POST | `/api/incidents` | Team Lead | Create and assign a shared incident; creator is taken from the JWT |
| GET | `/api/incidents` | Private | List shared incidents — `?title=`, `?severity=`, `?status=`, `?skip=`, `?limit=` |
| GET | `/api/incidents/stats` | Private | Workspace-wide counts (total/open/inProgress/resolved/critical) |
| GET | `/api/incidents/:id` | Private | Get a shared incident |
| PUT | `/api/incidents/:id` | Team Lead or assigned engineer | Team Leads manage all fields; assigned engineers can update status only |
| DELETE | `/api/incidents/:id` | Team Lead | Delete a shared incident |

## Installation & setup

### Run with Docker

Prerequisite: Docker Desktop (or Docker Engine) with the Compose plugin.

From the project root, start the complete application with one command:

```bash
docker compose up --build
```

Open **http://localhost:8080**. Compose starts MongoDB, the API, and the frontend. The API is also available at **http://localhost:5000**. MongoDB data is stored in a named volume and survives container restarts.

Stop the stack with `Ctrl+C` (or `docker compose down`). To remove the database data as well, run `docker compose down --volumes`.

To promote an existing account to Team Lead, run `docker compose exec backend npm run make-admin -- you@example.com`, then sign out and back in.

The Compose setup uses a local-only JWT secret so it works without extra configuration. **Before deploying beyond local development, set a strong `JWT_SECRET` in your environment** and use appropriate MongoDB authentication and network restrictions.

### Run locally without Docker (optional)

Prerequisites: Node.js 18+ with npm, and MongoDB running locally (for example, MongoDB Community Server) or a MongoDB Atlas connection string.

1. In a terminal at the project root, create the backend environment file:

```powershell
cd backend
Copy-Item .env.example .env
```

On macOS/Linux, use `cp .env.example .env` instead of `Copy-Item`.

Edit `backend/.env` and set `MONGO_URI` to your running MongoDB instance and `JWT_SECRET` to a development secret. Then, in the same terminal, install dependencies and start the API:

```bash
npm ci
npm run dev
```

The API runs at **http://localhost:5000**. Keep this terminal open.

2. In a second terminal opened at the project root, install and start the frontend:

```bash
cd frontend
npm ci
npm run dev
```

Open **http://localhost:5173**. The Vite development server connects to the API at **http://localhost:5000**.

To promote an existing account to Team Lead, run `npm run make-admin -- you@example.com` from `backend/`, then sign out and back in.

### Environment variables

Backend `.env`:

| Variable | Description |
|---|---|
| `PORT` | API port (default `5000`) |
| `NODE_ENV` | `development` / `production` / `test` |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign JWTs — **never commit a real value** |
| `JWT_EXPIRE` | Token lifetime (default `7d`) |
| `CLIENT_URL` | Frontend origin allowed by CORS (default `http://localhost:5173`) |

Frontend (optional): `VITE_API_URL` — API base URL when it is hosted separately. By default, requests use the same origin under `/api`; Vite proxies these requests to `http://localhost:5000` during local development, and the Docker frontend proxies them to the backend container.

### Startup commands

| Location | Command | Effect |
|---|---|---|
| `backend/` | `npm run dev` | API with auto-reload (nodemon) |
| `backend/` | `npm start` | API without watch mode |
| `frontend/` | `npm run dev` | Vite dev server |
| `frontend/` | `npm run build` | Production build into `frontend/dist/` |

## Testing

```bash
cd backend
npm test
```

The Jest + Supertest suite spins up an **in-memory MongoDB** (`mongodb-memory-server`), so no local MongoDB install is needed to run tests.

Coverage includes: role selection at registration, role-aware login, protected team-member listing and workload ranking, shared incident visibility, Team Lead-only incident creation and assignment, assigned-engineer status updates, restricted deletion, unauthenticated access (401), invalid input (400), title search, severity filter, and workspace-wide statistics.

Build the frontend with:

```bash
cd frontend
npm run build
```

## Screenshots
<img width="662" height="622" alt="image" src="https://github.com/user-attachments/assets/13629318-7775-42f8-8e01-d575521ba052" />

<img width="100" height="843" alt="image" src="https://github.com/user-attachments/assets/c4281070-c438-47ce-99b6-16b9d360361c" />
<img width="1000" height="825" alt="image" src="https://github.com/user-attachments/assets/edbc42cc-4af7-40cc-9816-74b9c6a8830a" />
<img width="1000" height="837" alt="image" src="https://github.com/user-attachments/assets/ec68ba67-a21e-4925-9cc5-84ac12f851ac" />
<img width="1000" height="832" alt="image" src="https://github.com/user-attachments/assets/834fe603-bd3f-4329-a823-200eeed669a5" />


_Screenshots will be added once the app is running locally with sample data._

## Code0 development experience
I used Code0 as a development assistant to plan, implement, and debug IncidentFlow. I reviewed its suggestions and validated changes with automated tests and builds rather than relying on generated code alone.
## Specific tasks
1. **Architecture planning** — Code0 produced and submitted a phased implementation plan (backend scaffolding → models/middleware → validators → controllers → routes → tests → frontend auth → layout/components → incident pages → integration → README) for human approval before any code was written. I reviewed and approved that plan.
2. **Backend implementation** — Code0 generated the Express/Mongoose backend (auth with bcrypt + JWT, incident CRUD, validators, centralized error handling). I verified it by running the Jest + Supertest suite.
3. **Debugging via tests** — The test run surfaced real bugs that were fixed: the User pre-save hook used an arrow function so `this` never bound to the document (passwords were not hashed correctly); the incident validator wrongly demanded a client-supplied `user` field on create (the owner must come from the JWT); partial PUT updates were rejected; and malformed Mongo IDs returned a 500 instead of a clean 400. Afterfixes, the suite went from 5/21 → 11/21 → **21/21 passing**.
4. **Test infrastructure** — When no local MongoDB was available, tests were switched to `mongodb-memory-server`, and the server entry point was made importable in test mode (no forced `listen()`/`process.exit()`).
5. **Documentation** — This README was drafted from the actual implemented structure and test output, not from placeholders.

The API tests and frontend build commands above provide the current verification steps. A live browser click-through against a running local MongoDB is still recommended after startup.

## Known limitations

- **Single shared workspace** — all registered accounts join one workspace; there are no organizations, invitations, or membership boundaries. Do not expose this deployment to untrusted users without adding those controls.
- **Self-selected roles** — public registration allows users to select Team Lead. Restrict registration to trusted users before deploying this shared workspace publicly.
- **List endpoint returns only the incidents**, not a total count — the UI infers "has next page" from a full page size.
- **No password reset / email verification** flow yet.
- **JWT stored in `localStorage`** — convenient for this scope, but tokens would be exposed to XSS if user content were rendered unsanitized; an httpOnly-cookie setup is the production-hardening step.
- **Tests require downloading an in-memory MongoDB binary** on first run (internet access once).
- Production deployment (hosting, Atlas, HTTPS) is out of scope for this submission.

## Security notes

- Passwords are hashed with bcrypt (salt rounds 10) and never returned by any endpoint.
- JWT secret and database URI come only from environment variables; `.env` is git-ignored and `.env.example` contains placeholders only.
- All incident routes require a valid token. Team Lead-only creation, assignment, and deletion, and assigned-engineer status updates, are enforced by the API as well as the UI.
- Error responses hide stack traces in production.
