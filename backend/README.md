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

Create an admin account by setting `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_ROOM_NO` in the environment, then running `npm run seed:admin`. Admin passwords must meet the same password policy as resident registration. The seed command creates a new Admin only; it will not silently promote or modify an existing resident account.

## Authentication API

- `POST /api/auth/register` — create an account and sign in
- `POST /api/auth/login` — sign in
- `POST /api/auth/logout` — clear the auth cookie
- `GET /api/auth/me` — return the signed-in user
- `GET /api/health` — API health check

Auth responses include only the user's ID, name, email, room number, and role. The token is not exposed to browser JavaScript.
Resident registration requires a name, unique email, room number, and a password of at least 12 characters containing lowercase, uppercase, numeric, and special characters, without whitespace. Passwords are limited to 72 UTF-8 bytes to match bcrypt's limit. Public registration always assigns the `Resident` role.

## Maintenance requests API

All request routes require the HttpOnly authentication cookie set by `POST /api/auth/login`. Residents can only list and access their own requests; admins can list and access all requests.

### Request fields

| Field | Type | Constraints |
| --- | --- | --- |
| `title` | string | Required, 1–120 characters |
| `description` | string | Required, 1–2000 characters |
| `category` | string | `Plumbing`, `Electrical`, `HVAC`, `Appliance`, or `General` |
| `priority` | string | `Low`, `Medium`, or `High` |
| `roomNumber` | string | Required; normalized to `A-204` format (one uppercase block letter, hyphen, three digits) |
| `aiSuggestion` | string | Optional, max 2000 characters |
| `aiAccepted` | boolean | Optional, defaults to `false` |

The server assigns `residentId`, `status` (`Open` on creation), timestamps, and history. Each history item contains `status`, `changedBy`, and `changedAt`.

### Endpoints

| Method and path | Access | Behavior |
| --- | --- | --- |
| `GET /api/requests` | Resident/Admin | Filter and page requests. Supports `status`, `category`, `priority`, `search`, `sort` (`date` or `priority`), `page`, and `limit` (1–100). Date sorting is newest first. |
| `POST /api/requests` | Resident | Create a request; returns `201`. |
| `GET /api/requests/:id` | Owner/Admin | Return request details and status history. |
| `PATCH /api/requests/:id` | Resident owner, while Open | Update one or more of `title`, `description`, `category`, `priority`, `roomNumber`. Admins receive `403`. |
| `DELETE /api/requests/:id` | Resident owner, while Open | Delete the request; returns `204`. Admins receive `403`. |
| `PATCH /api/requests/:id/status` | Role-based | Change status using `{ "status": "..." }`. Admins advance `Open → In Progress → Resolved`; the owning resident can close a Resolved request or reopen a Resolved/Closed request to Open. |
| `GET /api/requests/:id/comments` | Owner/Admin | List comments in chronological order, including author details. |
| `POST /api/requests/:id/comments` | Owner/Admin | Add a comment with `{ "content": "..." }`; returns `201`. Residents may comment only while the request is Open; admins may comment at any status. |
| `POST /api/requests/:id/reminders` | Owning Resident | Remind admins about an Open or In Progress request after its configured time in the current stage; one reminder per stage. Returns `201`. |

List responses use `{ "requests": [], "meta": { "page": 1, "limit": 20, "total": 0, "pages": 0 } }`. Request IDs are MongoDB ObjectIds. Invalid input returns `400`, unauthenticated calls return `401`, disallowed access returns `403`, missing requests return `404`, and updates/deletes/status changes that conflict with the current state return `409`.

### Postman quick test

Set `baseUrl` to `http://localhost:5000`. First send `POST {{baseUrl}}/api/auth/login` with a resident's credentials; Postman should retain the returned `codezero_auth` cookie. Use an admin login/cookie when testing the admin-only status transitions.

Create a request with `POST {{baseUrl}}/api/requests`:

```json
{
  "title": "Leaking kitchen faucet",
  "description": "Water is dripping beneath the kitchen sink.",
  "category": "Plumbing",
  "priority": "High",
  "roomNumber": "A-204",
  "aiSuggestion": "Check the faucet seal.",
  "aiAccepted": false
}
```

Copy the response `_id` into `requestId`, then test:

- `GET {{baseUrl}}/api/requests?status=Open&category=Plumbing&priority=High&search=faucet&sort=date&page=1&limit=20`
- `GET {{baseUrl}}/api/requests/{{requestId}}`
- `PATCH {{baseUrl}}/api/requests/{{requestId}}` with `{"description":"Updated details for the faucet leak."}`
- As Admin: `PATCH {{baseUrl}}/api/requests/{{requestId}}/status` with `{"status":"In Progress"}`, then `{"status":"Resolved"}`
- As the owning Resident: use `{"status":"Closed"}` to close a resolved request, or `{"status":"Open"}` to reopen it
- As the owning Resident while the request is Open: `DELETE {{baseUrl}}/api/requests/{{requestId}}`

## Admin APIs

Admin endpoints are grouped under `/api/admin`. The entire router requires an authenticated `Admin` account; role matching is case-insensitive.

| Method and path | Purpose |
| --- | --- |
| `GET /api/admin/stats` | Total requests, counts by status and category, and active High-priority count |
| `POST /api/admin/insights` | Summary response with `aiAvailable` and `summary` |
| `GET /api/admin/rooms?filter=active&search=&sort=urgent` | Room summaries; `filter` is `active` or `all`, `sort` is `urgent`, `recent`, or `total` |
| `GET /api/admin/rooms/:roomNumber/requests?status=&category=&priority=` | Room summary and matching requests with resident details |
| `PATCH /api/admin/requests/:id/reminder-threshold` | Set `{ "reminderAfterHours": 24 }` for a request; `0` disables reminders; accepted range is 0–8760 whole hours |
| `GET /api/admin/notifications` | List recent resident reminders and the current admin's unread count |
| `PATCH /api/admin/notifications/:id/read` | Mark a reminder as read for the current admin |

Room summaries contain `roomNumber`, `totalCount`, `countsByStatus`, `activeRequestCount`, `activeHighPriorityCount`, and `lastReportedAt`. “Active” means `Open` or `In Progress`; `filter=active` includes rooms with at least one active request. Urgent sorting orders by active High-priority count, then active count and recency. Detail endpoint summary counts describe the whole room, while its optional filters apply only to the returned `requests` list.

Each request has an admin-configurable `reminderAfterHours` threshold, defaulting to 24 hours. Residents can manually send one reminder per active status stage once that stage has lasted at least the configured threshold. The timer starts at the latest status-history entry and resets on a status change. A threshold of `0` disables reminders. Admin reminders appear in the dashboard bell; reading a reminder is tracked per admin. Request comments are shared between the resident and admins in chronological order.

No AI provider is currently configured. `POST /api/admin/insights` returns `aiAvailable: false` and a transparent data-based summary rather than presenting a non-AI fallback as generated AI output.

### Room-number normalization and tradeoffs

Registration and request create/update validation trims and uppercases room numbers, canonicalizes common variants such as `b204` and `B 204` to `B-204`, and accepts only `^[A-Z]-\\d{3}$`. The frontend uses a block dropdown and a three-digit room field. Request room number is stored on every maintenance request as a snapshot, so moving a resident later does not relocate their earlier requests.

Canonicalization prevents new duplicate room groups, but it does not rewrite documents already stored with legacy room formats. Existing data should be reviewed and migrated to canonical room numbers before relying on room-level reports; invalid legacy values need manual resolution. The frontend offers blocks A–Z and three-digit room numbers, so buildings with other naming schemes would need a changed validation rule and matching selector.

## Feature structure

The authentication and maintenance request APIs are implemented. The following modules are planned for the remaining features.

| Requirements | Backend ownership | Frontend ownership |
| --- | --- | --- |
| FR-1–4: accounts, roles, sessions | `src/models/User.js`, `src/controllers/authController.js`, `src/middleware/requireRole.js`, `src/scripts/seedAdmin.js` | `frontend/src/features/auth/`, `frontend/src/shared/components/ProtectedRoute.jsx` |
| FR-5–10: requests, filtering, lifecycle, history | `src/models/MaintenanceRequest.js`, `src/controllers/maintenanceRequestController.js`, `src/services/maintenanceRequestService.js`, `src/services/requestStatusService.js` | `frontend/src/features/requests/` |
| FR-11: comments | `src/models/Comment.js`, `src/controllers/commentController.js`, `src/services/commentService.js`, `src/validators/commentValidators.js` | `frontend/src/features/requests/components/RequestList.jsx`, `frontend/src/features/admin/pages/AdminRoomPage.jsx` |
| FR-12–14: AI suggestions and feedback | `src/services/aiSuggestionService.js` | `frontend/src/features/requests/components/AiSuggestionPanel.jsx` |
| FR-15–18: admin summaries, dashboard, reminders, and room issue views | `src/controllers/adminController.js`, `src/models/AdminNotification.js`, `src/services/adminService.js`, `src/services/reminderService.js`, `src/services/trendSummaryService.js` | `frontend/src/features/admin/` |

Request and account input validation lives in `src/validators/`; backend tests live in `tests/`. Shared frontend API access and layout components live in `frontend/src/shared/`.
