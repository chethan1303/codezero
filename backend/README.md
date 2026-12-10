# CodeZero backend

The backend is an Express API with MongoDB-backed email/password authentication. Passwords are hashed with bcrypt; auth tokens are stored in HttpOnly cookies.

## Requirements

- Node.js 20.19+ or 22.12+
- A running MongoDB instance, or a MongoDB Atlas connection string

## Run locally

1. Copy `.env.example` to `.env`.
2. Set `MONGODB_URI` to your MongoDB connection string and replace `JWT_SECRET` with a random value of at least 32 characters.
3. Install dependencies with `npm install`.
4. Start the API with `npm run dev`.

The API listens on port 5000 by default. The Vite development server proxies `/api` requests to it. Set `CLIENT_URL` to the frontend origin if it differs from `http://localhost:5173`.

## Authentication API

- `POST /api/auth/register` — create an account and sign in
- `POST /api/auth/login` — sign in
- `POST /api/auth/logout` — clear the auth cookie
- `GET /api/auth/me` — return the signed-in user
- `GET /api/health` — API health check

Auth responses include only the user's ID, name, email, room number, and role. The token is not exposed to browser JavaScript.
Resident registration requires a name, unique email, room number, and a password of at least 12 characters containing lowercase, uppercase, numeric, and special characters, without whitespace. Passwords are limited to 72 UTF-8 bytes to match bcrypt's limit. Public registration always assigns the `Resident` role.

## Planned feature structure

The following modules are scaffolded for the functional requirements. Files are intentionally empty until their feature is implemented.

| Requirements | Backend ownership | Frontend ownership |
| --- | --- | --- |
| FR-1–4: accounts, roles, sessions | `src/models/User.js`, `src/controllers/authController.js`, `src/middleware/requireRole.js`, `src/scripts/seedAdmin.js` | `frontend/src/features/auth/`, `frontend/src/shared/components/ProtectedRoute.jsx` |
| FR-5–10: requests, filtering, lifecycle, history | `src/models/MaintenanceRequest.js`, `src/controllers/maintenanceRequestController.js`, `src/services/maintenanceRequestService.js`, `src/services/requestStatusService.js` | `frontend/src/features/requests/` |
| FR-11: comments | `src/models/Comment.js`, `src/controllers/commentController.js`, `src/services/commentService.js` | `frontend/src/features/comments/` |
| FR-12–14: AI suggestions and feedback | `src/services/aiSuggestionService.js` | `frontend/src/features/requests/components/AiSuggestionPanel.jsx` |
| FR-15–16: admin summaries and dashboard | `src/controllers/adminController.js`, `src/services/trendSummaryService.js` | `frontend/src/features/admin/` |

Request and account input validation lives in `src/validators/`; backend tests live in `tests/`. Shared frontend API access and layout components live in `frontend/src/shared/`.
