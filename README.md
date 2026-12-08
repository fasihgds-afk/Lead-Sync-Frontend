# Lead Sync — Frontend

A role-based Lead Management and Synchronization platform built with React + Vite. Covers the full lead lifecycle from initial data entry through qualification, verification, manager review, and writer processing.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | React 19 (Vite 7) |
| Styling | Tailwind CSS v4 + custom CSS variables |
| HTTP Client | Axios |
| Routing | React Router DOM v7 |
| Real-time | Socket.IO Client v4 |
| Notifications | react-hot-toast |
| Icons | react-icons v5 |
| Linting | ESLint + TypeScript ESLint |



---

## Roles & Dashboards

The app is fully role-based. After login each user is automatically redirected to their dashboard.

| Role | Path | Access |
|---|---|---|
| Super Admin | `/gds/admin` | Full system access, performance metrics, LQ assignment, user management, pending approval requests |
| Admin | `/gds/admin` | Combined leads, rejected leads, pending/paid leads, meta leads, add data |
| Lead Qualifier | `/gds/lead-qualifier` | Personal dashboard, all assigned leads |
| Data Miner | `/gds/data-minor` | Personal dashboard, lead entry form |
| Verifier | `/gds/verifier` | Bulk lead verification interface |
| Manager | `/gds/manager` | Dashboard, new leads, history, rejected leads |
| Writer | `/gds/writer` | Normal and recurring paid leads queue |

---

## Key Features

### Authentication & Session Management
- JWT-based auth stored in `sessionStorage` (falls back to in-memory on storage errors)
- Automatic token expiry detection — fires a `tokenExpired` custom DOM event
- 5-minute pre-expiry warning banner (`TokenStatus` component) shown on all protected routes
- `AuthContext` wired to `tokenExpired` / `loginSuccess` DOM events so session state updates without a page reload
- Password reset flow: Forgot Password → email link → Reset Password (token in URL)

### Theme System
- Dark / light mode toggle persisted in `localStorage`
- `ThemeProvider` sets `data-theme` attribute on `<html>` and syncs Tailwind's `dark` class
- CSS custom properties (`variables.css`) used throughout for consistent theming

### Real-time Notifications
- Socket.IO connection established once per session through a singleton `socketClient`
- `HeaderNotificationMenu` subscribes to `notification:new` socket events
- Incoming notifications trigger an interactive `react-hot-toast` popup with click-to-navigate
- Full notification panel: unread count badge, mark-as-read per item, mark-all-read, refresh
- Backend REST endpoints: fetch list, unread count, mark one read, mark all read

### Maintenance Mode
- Set `VITE_MAINTENANCE_MODE=true` in `.env` to show a full-screen maintenance page
- Auto-checks every 60 seconds and reloads when the site comes back online
- Locks body scroll and updates the document title for the duration

### Environment Validation
- `src/config/envValidation.js` validates all required `VITE_*` variables at startup
- App throws a descriptive error listing every missing variable instead of silently failing

### Dynamic Routing & Code Splitting
- All dashboard pages are `React.lazy` loaded — no role-specific code shipped to other roles
- `DynamicRoutes` auto-generates routes from `dashboardConfig`
- `ProtectedRoute` guards every dashboard path and redirects unauthenticated users to `/login`

### Admin-Specific Features
- **Combined Leads** — cross-role view of all leads
- **Meta Leads** — Facebook/Meta ad leads: create, filter, assign to manager
- **Paid Leads** — process paid leads (Normal or Recurring) and push to writer queue
- **Add Data** — bulk data entry
- **Performance** (Super Admin only) — team leaderboards and per-user stats
- **LQ Assign** (Super Admin only) — assign lead qualifiers to campaigns
- **Pending Requests** (Super Admin only) — approve or reject user signup requests
- **Users Management** (Super Admin only) — full user CRUD

### Writer Role
- Separate queues for **Normal** and **Recurring** paid leads
- Mark leads as done — moves them back to Admin Review

---

## Project Structure

```
src/
├── api/               # Role-specific Axios service modules
│   ├── axiosInstance.js       # Base Axios instance with auth headers
│   ├── auth.api.js
│   ├── admin.api.js
│   ├── manager.api.js
│   ├── lead-qualifier.api.js
│   ├── data-minor.js
│   ├── writer.api.js
│   ├── metaLeadAPI.js         # Meta/Facebook leads (admin + writer)
│   ├── notification.api.js    # Notification CRUD endpoints
│   ├── combined.api.js
│   └── super-admin.js
├── auth/              # Auth pages: Login, Signup, ForgotPassword, ResetPassword
├── components/        # Shared UI components
│   ├── DynamicSidebar.jsx     # Role-aware sidebar navigation
│   ├── HeaderNotificationMenu.jsx  # Real-time notification bell
│   ├── TokenStatus.jsx        # Session expiry warning banner
│   ├── ErrorBoundary.jsx
│   ├── SharedLoader.jsx
│   ├── SessionInfo.jsx
│   ├── Logo.jsx
│   ├── AuthHeader.jsx
│   ├── CosmicSpaceBackground.jsx
│   └── Maintenance/           # Full-screen maintenance page
├── config/
│   └── envValidation.js       # Startup env variable check
├── context/
│   ├── AuthContext.jsx        # Global auth state + token event listeners
│   └── ThemeContext.jsx       # Dark/light theme provider
├── dashboards/        # Role-specific pages and components
│   ├── admin/
│   ├── data-minor/
│   ├── lead-qualifier/
│   ├── manager/
│   ├── Verifier/
│   ├── writer/
│   └── dashboardConfig.jsx    # Central route + sidebar config for all roles
├── hooks/
│   ├── useLeadCounts.js
│   └── usePendingRequestsCount.js
├── layouts/
│   └── DashboardLayout.jsx    # Shared dashboard shell (header + sidebar + outlet)
├── pages/
│   └── LandingPage.jsx
├── routes/
│   ├── AppRoutes.jsx          # Root router, wraps AuthProvider + Toaster
│   ├── DynamicRoutes.jsx      # Auto-generates routes from dashboardConfig
│   └── ProtectedRoute.jsx     # Auth + role guard
└── utils/
    ├── tokenManager.js        # JWT parse, expiry timers, sessionStorage abstraction
    ├── socketClient.js        # Socket.IO singleton with auto-reconnect
    └── roleRedirect.js        # ROLES constants, path → role mapping, public routes
```

---

## Installation & Setup

### 1. Clone and install dependencies

```bash
git clone <repository-url>
cd Lead-Sync-Frontend
npm install
```

### 2. Configure environment variables

Copy the example file and fill in your values:

```bash
cp .env.example .env
```

`.env` variables:

```env
# Required — your backend API base URL
VITE_API_BASE_URL=http://localhost:5000

# Optional — set to "true" to show the maintenance page
VITE_MAINTENANCE_MODE=false
```

> The app validates required variables at startup and throws a descriptive error if any are missing.

### 3. Run in development

```bash
npm run dev
```

### 4. Build for production

```bash
npm run build
```

### 5. Preview production build locally

```bash
npm run preview
```

### 6. Lint

```bash
npm run lint
```

---

## Environment Variables Reference

| Variable | Required | Default | Description |
|---|---|---|---|
| `VITE_API_BASE_URL` | Yes | — | Backend API base URL. The Socket.IO client strips `/api` suffix automatically. |
| `VITE_MAINTENANCE_MODE` | No | `false` | Set to `"true"` to show the full-screen maintenance page. |

---

## Authentication Flow

1. User visits `/login` and submits credentials.
2. On success the backend returns a JWT and user object. `tokenManager.saveAuthData()` stores them in `sessionStorage`.
3. A `loginSuccess` DOM event fires — `AuthContext` and `TokenStatus` update immediately.
4. `tokenManager` schedules two timers: one for the 5-minute expiry warning, one for actual expiry.
5. On expiry a `tokenExpired` event fires — `AuthContext` clears state and `TokenStatus` shows an "expired" banner.
6. Logout clears `sessionStorage` and cancels both timers.

---

## Adding a New Role

1. Add an entry to `ROLE_DEFINITIONS` in `src/utils/roleRedirect.js`.
2. Create the dashboard folder under `src/dashboards/<role>/`.
3. Add an entry to `dashboardConfig` in `src/dashboards/dashboardConfig.jsx` with the role, base path, and pages array.
4. The router and sidebar pick it up automatically.

---

Developed for high-efficiency lead management.
