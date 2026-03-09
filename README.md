## OpsDash API

OpsDash API is a backend service for the OpsDash operations dashboard. It is built with **Node.js**, **Express**, and **MongoDB**, and provides authentication, role‑based access control, shift and task management, incident and log tracking, handover logs, reporting with approval workflows, PDF generation, email delivery, and dashboard statistics.

This service is intended to be used by an OpsDash frontend and can also be called directly by other internal systems.

---

## Features

- **Authentication & Authorization**
  - User registration and login
  - JWT access and refresh tokens
  - Current user profile endpoint
  - Role‑based access control (RBAC) using roles such as `admin`, `manager`, `operator`, `viewer`

- **Core Domains**
  - **Users** – CRUD and role management
  - **Shifts** – shift planning and assignment
  - **Tasks** – operational task tracking
  - **Logs** – operational logs/notes
  - **Handover Logs** – shift handover information
  - **Incidents** – incident tracking and follow‑up
  - **Reports** – operational reports with workflow and distribution

- **Report Workflow, PDF & Email**
  - Report lifecycle (e.g. draft → submitted → under review → approved / rejected)
  - PDF report generation
  - Email sending with optional PDF attachments

- **Audit & Dashboards**
  - Audit logging of sensitive and important actions
  - Summary statistics and KPIs for dashboards

For a more detailed description of models, routes, and flows, see `IMPLEMENTATION_SUMMARY.md`. Planned and missing features are described in `MISSING_FEATURES.md`.

---

## Tech Stack

- **Runtime**
  - Node.js 18+ (recommended)
  - MongoDB 6+

- **Core Libraries**
  - `express` – HTTP API framework
  - `mongoose` – MongoDB ODM
  - `jsonwebtoken` – JWT creation and verification
  - `bcryptjs` – password hashing
  - `express-validator` – request validation
  - `cors`, `morgan`, `dotenv` – common middleware and configuration

- **Utilities / Services**
  - `nodemailer` – email sending
  - `puppeteer`, templating engine (e.g. Handlebars) – report PDF generation (see implementation summary for details)

- **Tooling**
  - TypeScript
  - ESLint + Prettier
  - Nodemon for development

---

## Project Structure

```text
OpsDash-API/
  src/
    app.ts                 # Express app setup (middleware, routes)
    server.ts              # Server bootstrap (port listening)
    config/
      db.ts                # MongoDB connection and configuration
    middleware/
      auth.ts              # JWT authentication middleware
      permissions.ts       # RBAC / permission checks
      audit.ts             # Audit logging middleware
    models/
      User.ts              # User model (roles, credentials, profile)
      Shift.ts             # Shift model
      Task.ts              # Task model
      Log.ts               # Log/notes model
      HandoverLog.ts       # Handover log model
      Incident.ts          # Incident model
      Report.ts            # Report model, including workflow fields
      AuditLog.ts          # Audit log model
    routes/
      auth.ts              # Authentication and token endpoints
      users.ts             # User management endpoints
      shifts.ts            # Shift endpoints
      tasks.ts             # Task endpoints
      logs.ts              # Log endpoints
      handoverLogs.ts      # Handover log endpoints
      incidents.ts         # Incident endpoints
      reports.ts           # Report and workflow endpoints
      dashboard.ts         # Dashboard/statistics endpoints
    services/
      emailService.ts      # Email sending abstraction
      pdfService.ts        # PDF generation abstraction
    utils/
      jwt.ts               # JWT helper functions
      response.ts          # Standardized API response helpers
    types/
      role.ts              # Role and permission type definitions
  scripts/
    mongodb/
      ddl_opsdash_mongosh.js                 # DB initialization / indexes
      seed_opsdash_mongosh.js                # Seed data for development
      migrate_plain_passwords_to_bcrypt.js   # Password migration script
  env.example             # Example environment configuration
  IMPLEMENTATION_SUMMARY.md
  MISSING_FEATURES.md
```

---

## Getting Started

### 1. Install Dependencies

From the `OpsDash-API` root directory:

```bash
npm install
```

Ensure MongoDB is running and reachable from your development machine.

### 2. Configure Environment Variables

Copy `env.example` to `.env` and adjust the values for your environment:

```bash
# On Windows PowerShell
copy env.example .env
```

Key variables in `.env` include (see the file for the full list):

- `PORT` – server port (default commonly 4000)
- `NODE_ENV` – environment (`development`, `production`, etc.)
- `MONGODB_URI` – MongoDB connection string
- `CORS_ORIGIN`, `CORS_CREDENTIALS` – CORS configuration
- `JWT_SECRET`, `JWT_REFRESH_SECRET` – secrets for access and refresh tokens
- Token lifetime settings (e.g. `JWT_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`)
- SMTP configuration for email (host, port, user, password, from address)
- PDF output directory settings, if applicable

Use strong random values in production for all secrets and secure email credentials.

### 3. Development Server

Run the API in development mode:

```bash
npm run dev
```

By default, the server listens on `http://localhost:<PORT>` where `PORT` is taken from `.env`.

### 4. Build and Production Run

To build the TypeScript sources and run the compiled JavaScript:

```bash
npm run build
npm start
```

---

## NPM Scripts

The most important scripts (see `package.json` for the complete list):

- `npm run dev` – start the development server with automatic reload
- `npm run build` – compile TypeScript into the `dist/` directory
- `npm start` – run the compiled server from `dist/`
- `npm run type-check` – run TypeScript type checking
- `npm run lint` – run ESLint
- `npm run lint:fix` – run ESLint with automatic fixes
- `npm run format` – format the codebase using Prettier
- `npm run format:check` – verify formatting
- `npm run check` – run type check, lint, and format check together

---

## High‑Level API Overview

Exact routes and payloads are described in `IMPLEMENTATION_SUMMARY.md` and in the Postman collections (if present). At a high level, the API includes:

- **Authentication**
  - `POST /api/auth/register` – register a new user
  - `POST /api/auth/login` – login and receive access/refresh tokens
  - `POST /api/auth/refresh` – refresh access token using a refresh token
  - `POST /api/auth/logout` – log out and invalidate refresh tokens (implementation dependent)
  - `GET /api/auth/me` – get the currently authenticated user

- **Users, Shifts, Tasks, Logs, Handover Logs, Incidents**
  - Standard CRUD‑style routes under `/api/users`, `/api/shifts`, `/api/tasks`, `/api/logs`,
    `/api/handover-logs`, `/api/incidents` (see route files for details).

- **Reports**
  - CRUD operations under `/api/reports`
  - Workflow actions such as submit, approve, reject
  - Endpoints to generate and retrieve PDF assets
  - Optional email sending for distributing reports

- **Dashboard**
  - Read‑only statistics and summaries under `/api/dashboard/*`

All sensitive and business‑critical routes are typically protected by `auth` and `permissions` middleware.

---

## Database and Scripts

MongoDB collections and indexes can be prepared and seeded using the scripts under `scripts/mongodb/`. You can run them with `mongosh` or your preferred MongoDB shell:

- `ddl_opsdash_mongosh.js` – create collections and indexes
- `seed_opsdash_mongosh.js` – insert example data
- `migrate_plain_passwords_to_bcrypt.js` – migrate existing plain‑text passwords to bcrypt hashes

Refer to the comments inside each script for exact usage.

---

## Security and Best Practices

- **Passwords** – always stored as bcrypt hashes, never in plain text.
- **JWT** – use strong, unique secrets per environment and rotate them as needed.
- **HTTPS** – run the API behind HTTPS in any non‑local environment.
- **CORS** – restrict `CORS_ORIGIN` in production to trusted frontends.
- **Access Control** – validate that routes use appropriate RBAC permissions before adding new endpoints.

---

## Contributing

1. Fork the repository and create a feature branch.
2. Make your changes in TypeScript and keep comments and documentation in English.
3. Run `npm run check` and ensure there are no type, lint, or formatting errors.
4. Open a pull request with a clear description of your changes.

---

## License

This project is licensed under the **MIT License** (or as otherwise specified by the repository owner).

