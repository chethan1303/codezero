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

AI features are optional and use an OpenAI-compatible chat-completions API. Set `AI_BASE_URL` to the provider's documented API base URL (not the `/chat/completions` path), `AI_API_KEY` to its key, and `AI_MODEL` to the model identifier. The server appends `/chat/completions`; verify the correct base URL and model name in your provider's documentation. These settings power both resident triage and admin insights. If configuration is missing or the provider fails, resident triage returns `aiAvailable: false` and admin insights return a data-based summary instead.

Request image uploads use Cloudinary. Configure `CLOUDINARY_URL` in the backend environment using Cloudinary's `cloudinary://<api_key>:<api_secret>@<cloud_name>` format. The backend also supports the separate `CLOUDINARY_CLOUD_NAME`, `COULD_API_KEY`, and `CLOUDINARY_API_SECRET` variables. Keep credentials server-side and never expose them in frontend code.

Create an admin account by setting `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_RESIDENCE_CODE` in the environment, then running `npm run seed:admin`. The residence code must be exactly six digits. Admin passwords must meet the same password policy as resident registration. The seed command creates a new Admin only; it will not silently promote or modify an existing resident account. Admin accounts do not have a room number.

To assign a shared residence code to existing accounts, set `RESIDENCE_CODE` to the six-digit code and run `npm run migrate:residence-codes` deliberately after backing up the database. The migration updates existing Residents and Admins to that code and removes `roomNo` from Admin accounts; resident room numbers are left unchanged.

## Authentication API

- `POST /api/auth/register` — create an account and sign in
- `POST /api/auth/login` — sign in
- `POST /api/auth/logout` — clear the auth cookie
- `GET /api/auth/me` — return the signed-in user
- `GET /api/health` — API health check

Auth responses include only the user's ID, name, email, residence code, room number (Residents only), and role. The token is not exposed to browser JavaScript.
Resident registration requires a name, unique email, six-digit residence code, room number, and a password of at least 12 characters containing lowercase, uppercase, numeric, and special characters, without whitespace. Passwords are limited to 72 UTF-8 bytes to match bcrypt's limit. Public registration always assigns the `Resident` role.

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
| `phoneNumber` | string | Required; accepts common formatting, stores 7–15 digits and an optional leading `+` |
| `images` | array | Response field; up to 4 images, each with upload status and Cloudinary metadata when uploaded |
| `aiSuggestion` | string | Optional, max 2000 characters |
| `aiAccepted` | boolean | Optional, defaults to `false` |

The server assigns `residentId`, `status` (`Open` on creation), timestamps, and history. Each history item contains `status`, `changedBy`, and `changedAt`.

### Endpoints

| Method and path | Access | Behavior |
| --- | --- | --- |
| `GET /api/requests` | Resident/Admin | Filter and page requests. Supports `status`, `category`, `priority`, `search`, `sort` (`date` or `priority`), `page`, and `limit` (1–100). Date sorting is newest first. |
| `POST /api/requests/triage` | Resident | Suggest a category and priority from `{ "description": "..." }`; description must be 20–2000 characters. Limited to 10 calls per minute. Returns `aiAvailable: false` if AI is unavailable. |
| `POST /api/requests` | Resident | Create a request; `phoneNumber` is required. Returns `201`. |
| `POST /api/requests/:id/images` | Owning Resident | Upload up to 4 JPEG, PNG, GIF, or WEBP images as multipart field `images` (10 MB max each). Returns `202` while background Cloudinary uploads run; poll `GET /api/requests/:id` for each image's `status` (`Uploading`, `Uploaded`, or `Failed`). Failed or uploads stuck in `Uploading` for over 10 minutes can be retried while the request is Open. |
| `GET /api/requests/:id` | Owner/Admin | Return request details and status history. |
| `PATCH /api/requests/:id` | Resident owner, while Open | Update one or more of `title`, `description`, `category`, `priority`, `roomNumber`, `phoneNumber`. Admins receive `403`. |
| `DELETE /api/requests/:id` | Resident owner, while Open | Delete the request; returns `204`. Admins receive `403`. |
| `PATCH /api/requests/:id/status` | Role-based | Change status using `{ "status": "..." }`. Admins advance `Open → In Progress → Resolved`; moving to `In Progress` is rejected until all image uploads succeed. The owning resident can close a Resolved request or reopen a Resolved/Closed request to Open. |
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
| `POST /api/admin/residents/bulk` | Create up to 20 resident test profiles with per-profile results |
| `DELETE /api/admin/residents/cleanup` | Development only; remove residents and their associated test data, preserving Admin accounts |
| `GET /api/admin/residences/:residenceCode/members` | List Residents and Admins assigned to a six-digit residence code |
| `GET /api/admin/rooms/:roomNumber/residents` | List residents assigned to a room, with safe identity fields only |
| `GET /api/admin/rooms/:roomNumber/requests?status=&category=&priority=` | Room summary and matching requests with resident details |
| `PATCH /api/admin/requests/:id/reminder-threshold` | Set `{ "reminderAfterHours": 24 }` for a request; `0` disables reminders; accepted range is 0–8760 whole hours |
| `GET /api/admin/notifications` | List recent resident reminders and the current admin's unread count |
| `PATCH /api/admin/notifications/:id/read` | Mark a reminder as read for the current admin |

Room summaries contain `roomNumber`, `totalCount`, `countsByStatus`, `activeRequestCount`, `activeHighPriorityCount`, and `lastReportedAt`. “Active” means `Open` or `In Progress`; `filter=active` includes rooms with at least one active request. Urgent sorting orders by active High-priority count, then active count and recency. Detail endpoint summary counts describe the whole room, while its optional filters apply only to the returned `requests` list.

Each request has an admin-configurable `reminderAfterHours` threshold, defaulting to 24 hours. Residents can manually send one reminder per active status stage once that stage has lasted at least the configured threshold. The timer starts at the latest status-history entry and resets on a status change. A threshold of `0` disables reminders. Admin reminders appear in the dashboard bell; reading a reminder is tracked per admin. Request comments are shared between the resident and admins in chronological order.

Bulk resident creation accepts a `residents` array of profiles with `name`, `email`, `roomNo`, and `password`, using the same validation rules as public registration. Valid profiles are created even when other entries fail; each result reports `created` or `failed`, with safe user details or validation/duplicate errors. The response never includes passwords or hashes, and each request is limited to 20 profiles.
Each bulk profile must also include `residenceCode`, a six-digit string. It should be represented as a string to preserve leading zeroes.

To clear development test data, set `NODE_ENV=development` and send `DELETE /api/admin/residents/cleanup` with an authenticated Admin cookie and JSON body `{ "confirmation": "DELETE_RESIDENTS" }`. This permanently deletes all Resident accounts, their maintenance requests, comments authored by them or attached to their requests, and associated admin reminders; Admin accounts and unrelated records are preserved. The response reports deletion counts. In any other environment, the route returns `404`.

```json
{
  "residents": [
    {
      "name": "Test Resident One",
      "email": "resident.one@example.test",
      "residenceCode": "001204",
      "roomNo": "B-204",
      "password": "TestResident123!"
    },
    {
      "name": "Test Resident Two",
      "email": "resident.two@example.test",
      "residenceCode": "001204",
      "roomNo": "B-204",
      "password": "TestResident456!"
    }
  ]
}
```

`GET /api/admin/residences/:residenceCode/members` returns `{ "residenceCode": "001204", "residents": [], "admins": [] }`. Residents include their room number; Admins do not. This residence grouping is separate from room-based maintenance reports.

`POST /api/admin/insights` returns a concise AI summary based on aggregate request counts when the provider is available. Only totals by status/category and the active high-priority count are sent; resident identities and request descriptions are not included. If AI is unavailable or its output is invalid, the endpoint returns `aiAvailable: false` and a transparent data-based summary instead of presenting a fallback as AI-generated.

The resident request form offers an explicit AI suggestion action after the description reaches 20 characters. Suggestions only prefill editable category and priority fields. Only the description is sent as resident-provided content; residents are reminded not to include personal details. Model output is schema-validated, and hazard keywords such as sparks, gas, smoke, and water near electrical equipment force High priority independently of the model.

### Triage evaluation

Run the labeled, locally-authored evaluation set with `npm run eval:triage`. It reports category accuracy, priority accuracy, and fallback count over 20 examples; unavailable/invalid model responses count as incorrect in both accuracy figures. Record results only from completed runs with the provider configuration used noted alongside them.
The recorded run below had no provider configured, so its 0% scores are fallback counts, not a model-quality baseline. Re-run after configuring a provider before drawing conclusions about model accuracy or comparing prompt versions.

| Prompt version | Category accuracy | Priority accuracy | Fallbacks | Provider/model |
| --- | ---: | ---: | ---: | --- |
| Current safety-aware prompt | 0% (0/20) | 0% (0/20) | 20/20 | No provider configured for this run |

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
