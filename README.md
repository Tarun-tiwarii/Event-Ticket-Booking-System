# EventPulse (EventPass) — Full-Stack Event Ticket Booking System

A full-stack Event Ticket Booking System built with **Node.js, Express, SQLite, React, Vite, and Tailwind CSS**, developed using strict **Red → Green → Refactor** Test-Driven Development (TDD).

---

## 1. Project Overview & Key Features

EventPulse (branded as **EventPass** in the UI) enables attendees to discover, filter, and book upcoming events while giving administrators complete control over event lifecycles and seat inventory.

### Key Features
- **JWT Authentication & Role-Based Access Control (RBAC)**
  - User registration (`user` or `admin` role) with `bcryptjs` password hashing and duplicate-email protection (`409 Conflict`).
  - Login issuing signed JSON Web Tokens (`jsonwebtoken`) persisted in `localStorage`, plus `authenticate` and `requireAdmin` middleware.
- **Upcoming Events & Multi-Filter Search**
  - `GET /api/events` returns only upcoming events (`dateTime` in the future).
  - `GET /api/events/search` filters events by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, and `maxPrice`, paired with a **Clear Filters** action in the UI.
- **Atomic Ticket Booking & Cancellation**
  - `POST /api/events/:id/book` validates ticket counts, blocks bookings for past or sold-out events, calculates `totalPrice` (`ticketPrice * tickets`), and updates `seatsAvailable` inside a serialized SQLite transaction.
  - `GET /api/bookings/me` lists the authenticated user's bookings with event metadata and `confirmed` / `cancelled` badges.
  - `POST /api/bookings/:id/cancel` enforces booking ownership (`403` for other users), prevents cancelling already-cancelled or started events (`400`), and restores seats back to `seatsAvailable`.
- **Admin Event & Seat Management**
  - Role-gated **Admin Panel** tab (`user.role === 'admin'`) to create events, edit existing event details, delete events, and increment seat capacity (`POST /api/events/:id/add-seats`).

---

## 2. Tech Stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Node.js, Express 5 (`express`, `cors`, `dotenv`), SQLite (`sqlite3`), `bcryptjs`, `jsonwebtoken` |
| **Backend Testing** | Jest (`--runInBand`), Supertest |
| **Frontend** | React 19, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react` |

---

## 3. Local Setup & Run Instructions

### Prerequisites
- **Node.js** (v18+ recommended; verified on v24.14.0)
- **npm**

### 1. Install Dependencies

```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Run the Backend Server (Port `5000`)

From the `backend/` directory:

```bash
cd backend
npm start
```

- The API listens on `http://localhost:5000` (configurable via `PORT` and `JWT_SECRET` in `backend/.env`).
- SQLite uses `backend/database.sqlite` in normal runs and `backend/test.sqlite` automatically when `NODE_ENV=test`.

### 3. Run the Frontend Development Server (Port `5173`)

From the `frontend/` directory in a separate terminal:

```bash
cd frontend
npm run dev
```

- Vite serves the SPA at `http://localhost:5173` and connects to `http://localhost:5000/api` (overridable via `VITE_API_URL`).

### 4. Run Backend Tests

From the `backend/` directory:

```bash
cd backend
npm test
```

---

## 4. API Endpoints Reference

All protected endpoints expect `Authorization: Bearer <token>`.

### Authentication (`/api/auth`)

| Method | Endpoint | Access | Description | Key Status Codes |
| --- | --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a new user (`name`, `email`, `password`, optional `role`: `user` \| `admin`) | `201`, `400`, `409` |
| `POST` | `/api/auth/login` | Public | Authenticate credentials and return JWT `token` and `user` (`id`, `name`, `email`, `role`) | `200`, `400`, `401` |

### Events (`/api/events`)

| Method | Endpoint | Access | Description | Key Status Codes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/events` | Authenticated | List upcoming events (`dateTime > now`) | `200`, `401` |
| `GET` | `/api/events/search` | Authenticated | Search/filter by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` | `200`, `400`, `401` |
| `POST` | `/api/events` | Admin only | Create event (`eventCode`, `name`, `venue`, `category`, `dateTime`, `ticketPrice`, `seatsAvailable`) | `201`, `400`, `401`, `403`, `409` |
| `PUT` | `/api/events/:id` | Admin only | Update event details; rejects duplicate `eventCode` | `200`, `400`, `401`, `403`, `404`, `409` |
| `DELETE` | `/api/events/:id` | Admin only | Delete an event | `200`, `400`, `401`, `403`, `404` |

### Bookings & Seat Management (`/api`)

| Method | Endpoint | Access | Description | Key Status Codes |
| --- | --- | --- | --- | --- |
| `POST` | `/api/events/:id/book` | Authenticated | Book `{ "tickets": number }` for an upcoming event; decrements `seatsAvailable` atomically | `201`, `400`, `401`, `404` |
| `POST` | `/api/events/:id/add-seats` | Admin only | Add `{ "seats": number }` to `seatsAvailable` | `200`, `400`, `401`, `403`, `404` |
| `GET` | `/api/bookings/me` | Authenticated | Retrieve the logged-in user's bookings joined with event details | `200`, `401` |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | Cancel a `confirmed` booking before event start and restore tickets to `seatsAvailable` | `200`, `400`, `401`, `403`, `404` |

---

## 5. Application Screenshots & Test Report

### Authentication (Login & Register)
![Authentication](./screenshots/1-auth.png)

### Events Dashboard & Search Filters
![Events Dashboard](./screenshots/2-event-dashboard.png)

### My Bookings & Cancellation
![My Bookings](./screenshots/3-my-bookings.png)

### Admin Panel (Event & Seat Management)
![Admin Panel](./screenshots/4-admin-panel.png)

### Automated Test Report
![Test Report](./screenshots/5-test-report.png)

**Jest + Supertest Summary (`backend/` — `npm test`):**
- **Test Suites:** `3 passed, 3 total`
  - `backend/tests/auth.test.js` (8 tests: registration validation & duplicate email checks, JWT login & invalid password handling, `authenticate` & `requireAdmin` middleware)
  - `backend/tests/events.test.js` (9 tests: admin-only event creation/update/delete, duplicate `eventCode` rejection, upcoming events filtering, multi-parameter search)
  - `backend/tests/bookings.test.js` (9 tests: transactional booking & seat decrement, invalid/oversold/past-event rejections, admin `add-seats`, user-scoped `GET /api/bookings/me`, owner-only cancellation, seat restoration & double-cancel rejection)
- **Total Tests:** `26 passed, 26 total`

---

## 6. My AI Usage

### AI Tools Used
- **Google Antigravity** (agentic coding assistant in the workspace)
- **Google Gemini** (conversational planning and TDD workflow coaching)

### How Each Tool Was Used
- **Workflow Planning & Prompting (Google Gemini):** Structured the build into incremental TDD phases (Phase 1: Auth & JWT Middleware, Phase 2: Events CRUD & Search, Phase 3: Bookings & Seat Management, followed by the React + Tailwind frontend), ensuring each backend feature began with failing tests committed before implementation.
- **TDD Test Scaffolding (Google Antigravity):** Generated Jest + Supertest specifications (`auth.test.js`, `events.test.js`, `bookings.test.js`) covering status codes, edge cases, role checks, and database cleanup hooks before any route handlers or SQLite tables existed.
- **Express & SQLite Boilerplate (Google Antigravity):** Implemented the database initialization and serialized transaction wrapper (`backend/src/db.js`), repository modules (`eventRepository.js`, `bookingRepository.js`), JWT/RBAC middleware (`middleware/auth.js`), and Express route handlers (`routes/auth.js`, `routes/events.js`, `routes/bookings.js`).
- **React & Tailwind UI Components (Google Antigravity):** Scaffolded the Vite + Tailwind v4 SPA in `frontend/`, including `AuthView`, `Navbar`, `SearchFilterBar`, `EventCard`, `BookingModal`, `MyBookingsView`, `AdminPanelView`, and `EditEventModal`.

### Reflection
Using AI in a structured **Red → Green → Refactor** loop significantly accelerated boilerplate creation (such as SQLite promise wrappers, parameterized search query builders, Supertest assertions, and responsive Tailwind components) while keeping behavior grounded in executable specifications. Writing and running failing tests first prevented blind code generation—every route, validation rule, and transaction invariant had to satisfy explicit assertions and edge cases (such as route ordering for `/api/events/search` before `/:id`, serialized SQLite transactions to prevent race conditions during ticket booking/cancellation, and foreign-key-safe test cleanup). Reviewing each generated module and test output before committing ensured full comprehension of the architecture and complete ownership of the codebase.
