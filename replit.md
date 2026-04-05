# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite + Tailwind CSS + Wouter (routing) + TanStack Query
- **Auth**: express-session + connect-pg-simple + bcryptjs

## Application: SupplyTrack (STR Inventory Tracker)

A short-term rental (STR) inventory management system for cleaning businesses.

### Features
- **Cleaner view**: Mobile-friendly form to log amenity quantities per property; tabs for managing properties and amenities
- **Property Manager dashboard**: Invite-only access; overview of all properties and stock levels
- **Admin panel**: Username/password protected admin portal at `/admin`; manage manager invitations; update admin profile (username, email, password)
- **Invite-only manager access**: Admin generates invite tokens; managers use `/invite/:token` to verify access
- **Low-stock alerts**: Customizable thresholds per property/amenity — notifications triggered automatically when stock drops below minimum
- **Marketplace**: Products offered by the cleaning company, with cart and order placement
- **Notifications**: Bell icon with unread badge, tracks low-stock and order status updates
- **Order management**: Create and track supply orders per property
- **Back buttons**: All sub-pages have back navigation

### Admin Credentials (initial)
- Username: `admin`
- Password: `SupplyTrack2025!`
- URL: `/admin/login`

### Data Models
- Properties, Amenities, Inventory Logs, Thresholds, Marketplace Items, Orders, Notifications, AdminUsers, ManagerInvitations

### Session Store
- Uses `connect-pg-simple` with PostgreSQL session table
- `session` table created manually (not via `createTableIfMissing` due to esbuild bundling)

### Key Routes (frontend)
- `/` — Role selection (Cleaner or Property Manager, with "Invite Only" badge for manager)
- `/admin/login` — Admin login page
- `/admin` — Admin dashboard (invitations + profile)
- `/invite/:token` — Manager invite verification page
- `/cleaner` — Cleaner dashboard (inventory check, manage properties, manage amenities)
- `/manager` — Manager dashboard
- `/manager/properties` — Manage properties
- `/manager/properties/:id` — Property detail + threshold settings
- `/manager/inventory` — Inventory history
- `/manager/thresholds` — Global threshold management
- `/marketplace` — Supply marketplace with cart
- `/manager/orders` — Order history
- `/notifications` — Notification center

### Key API Routes (backend, all under `/api`)
- `POST /auth/admin/login`, `POST /auth/logout`, `GET /auth/me`
- `GET /invitations/verify/:token`
- `GET/POST /admin/invitations`, `DELETE /admin/invitations/:id`
- `PUT /admin/profile`
- `GET/POST /properties`, `GET/PUT/DELETE /properties/:id`
- `GET/POST /amenities`, `PUT/DELETE /amenities/:id`
- `GET/POST /inventory`, `GET /inventory/latest`
- `GET/POST /thresholds`
- `GET/POST /marketplace`, `PUT/DELETE /marketplace/:id`
- `GET/POST /orders`, `PATCH /orders/:id/status`
- `GET /notifications`, `PATCH /notifications/:id/read`
- `GET /dashboard/summary`, `GET /dashboard/low-stock`

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
