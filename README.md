# EventFlow – Event Registration and Management System

A full-stack web app for creating and managing events, taking participant registrations, recording attendance,
issuing participation certificates and reporting on events. It suits seminars, workshops, school activities and company events.

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite, React Router, Tailwind CSS v4 (`client/`) |
| Backend | ASP.NET Core Web API on .NET 10 (`EventFlow/`) |
| Database | Microsoft SQL Server (LocalDB by default) via Entity Framework Core 10 |
| Auth | JWT bearer tokens, BCrypt password hashing, role-based authorization |
| API docs | Swagger UI at `http://localhost:5226/swagger` |
| Certificates | PDF generated server-side with QuestPDF |

## Getting started

Prerequisites: .NET 10 SDK, Node.js 20+, and SQL Server or SQL Server Express LocalDB (installed with Visual Studio).

```bash
# 1. API: applies migrations, seeds demo data, listens on http://localhost:5226
cd EventFlow
dotnet run --launch-profile http

# 2. Client: in a second terminal, at http://localhost:5173
cd client
npm install
npm run dev
```

Open http://localhost:5173. The Vite dev server proxies `/api` to the API, so no CORS setup is needed in development.

### Demo accounts

All demo accounts use the password `Password123!`. The login page has one-click buttons to fill them in.

| Role | Email |
|---|---|
| Administrator | admin@eventflow.local |
| Organizer | organizer@eventflow.local |
| Participant | participant@eventflow.local |
| Participant | grace@eventflow.local |

Demo data is seeded only when the database is empty. To turn seeding off, set `"SeedDemoData": false`.

### Configuration

`EventFlow/appsettings.json`:

- `ConnectionStrings:DefaultConnection` points at `(localdb)\MSSQLLocalDB` by default. Change it to use a full SQL Server instance.
- `Jwt:Key` is the signing key and must be at least 32 bytes. A development key is in `appsettings.Development.json`.
  **In production, set your own key** through an environment variable (`Jwt__Key`) or user secrets, and never commit it.
- `Cors:Origins` lists the allowed browser origins when the client is hosted separately from the API.

### Database migrations

```bash
dotnet tool restore                                   # installs dotnet-ef from the repo's tool manifest
cd EventFlow
dotnet ef migrations add <Name>                       # after changing entities
dotnet ef database update                             # or just run the API: it migrates on startup
```

## Features by role

**Participant**: register and log in · browse upcoming events · search by text and filter by category, date range and seat availability · register and cancel (blocked once an event starts or fills up) · view registration history (upcoming, past, cancelled) · download a PDF participation certificate.

**Event organizer**: create, edit and delete events · set a participant limit · build a schedule of agenda items · view registered participants and export them to CSV · record attendance one by one or in bulk · generate certificates for everyone who attended.

**Administrator**: manage user accounts (change roles, activate or deactivate, delete) · manage event categories · approve or reject events, with a reason the organizer sees · monitor the activity log · view dashboard statistics · generate event reports (filter by date, export to CSV, print).

### Business rules

- Events from organizers start as **Pending** and appear publicly only once an admin approves them. When an organizer edits a rejected event, it goes back to Pending. Events an admin creates are approved right away.
- Registration runs in a serializable transaction, so two people can't take the last seat at the same time. Someone who cancels can register again.
- An event's capacity can't be set below its current number of registrations.
- A participant can download a certificate only after attendance has been recorded and the organizer has generated certificates. Each certificate has a unique ID.
- Deactivated users can't log in. A user who has events or registrations can be deactivated but not deleted.
- All times are stored in UTC and shown in the browser's local time zone.

## API overview

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| Categories | `GET /api/categories`; admin only: `POST`, `PUT /{id}`, `DELETE /{id}` |
| Events | `GET /api/events` (search, filter, paging), `GET /api/events/{id}`, `GET /api/events/mine`, `POST`, `PUT /{id}`, `DELETE /{id}` |
| Participants | `GET /api/events/{id}/participants`, `GET …/participants/export`, `PUT …/participants/{regId}/attendance`, `POST /api/events/{id}/attendance`, `POST /api/events/{id}/certificates` |
| Registrations | `POST /api/registrations/events/{eventId}`, `POST /api/registrations/{id}/cancel`, `GET /api/registrations/mine`, `GET /api/registrations/{id}/certificate` |
| Admin | `GET/PUT/DELETE /api/admin/users…`, `GET /api/admin/events`, `POST /api/admin/events/{id}/review`, `GET /api/admin/activity`, `GET /api/admin/stats`, `GET /api/admin/reports/events?format=csv` |

To test in Swagger, call `/api/auth/login`, click **Authorize**, and paste the `token` value. For Postman, set the
`Authorization` header to `Bearer <token>`.

## Project structure

```
EventFlow/                  ASP.NET Core Web API
  Controllers/              Auth, Events, Registrations, Categories, Admin
  Data/                     AppDbContext, demo-data seeder
  DTOs/                     Request/response records
  Migrations/               EF Core migrations
  Models/                   Entities: User, Category, Event, EventSession, Registration, ActivityLog
  Services/                 JWT tokens, activity logging, PDF certificates
client/                     React + Vite + Tailwind
  src/api.js, auth.jsx      API client and auth context and route guards
  src/components/           Layout and shared UI primitives
  src/pages/                Participant pages, organizer/, admin/
```
