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
- **Login screen**: Always shown at `/`; split-panel design (branded left + form right); three tabs: Cleaner / Manager / Admin
- **Cleaner view**: Registered cleaners sign in with username+password; guest cleaners enter name only; mobile-friendly inventory form
- **Cleaner accounts**: Admin invites cleaners; cleaner follows invite link → creates account (name, username, password) at `/invite/:token`
- **Property Manager dashboard**: Invite-only access; overview of all properties and stock levels
- **Admin panel** (8 tabs):
  - **Inventory**: Full stock overview across all properties — color-coded cards (ok/low/critical/unchecked) with expandable amenity detail; **"Notify Manager" button** on low/critical-stock properties opens restock dialog
  - **Properties**: Full CRUD for properties; add/edit/delete properties without requiring a manager; assign existing invited managers or enter manually; `managerName`/`managerEmail` are now nullable
  - **Products**: Product catalog management for all amenities/supplies carried; full CRUD with price, unit, category, description, stock toggle; search and category filter pills; clicking stock badge toggles inStock via API
  - **Invitations**: Create and manage manager + cleaner invites; role selector dropdown; table shows role + status
  - **Team**: List of all registered cleaner accounts
  - **Invoices**: Full invoice management — summary cards (total, awaiting payment, collected); status filter pills (All/Draft/Sent/Approved/Paid); table with view, mark-paid, delete actions; invoice detail dialog showing line items
  - **Payments**: Stripe integration status + step-by-step setup instructions. Admin adds `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` to Replit Secrets manually (no Replit integration used)
  - **Profile**: Update admin username, email, password
- **Restock notification flow**: Admin clicks "Notify Manager" on a low-stock property → dialog pre-fills low-stock items with quantities and prices → "Send Notification & Create Invoice" creates an invoice (status=sent) and sends a notification to the manager
- **Manager invoice approval**: Manager sees `restock_request` notifications with special card showing invoice total; "View Invoice" opens full line-item detail; "Approve Restock" marks invoice as approved and auto-marks notification as read
- **Invite-only manager access**: Admin generates invite tokens; managers use `/invite/:token` to verify access
- **Cleaner invite with account creation**: Admin sends cleaner invite; cleaner creates account on invite page
- **Low-stock alerts**: Customizable thresholds per property/amenity — notifications triggered automatically when stock drops below minimum
- **Marketplace**: Products offered by the cleaning company, with cart and order placement
- **Notifications**: Bell icon with unread badge, tracks low-stock and order status updates
- **Order management**: Create and track supply orders per property
- **Back buttons**: All sub-pages have back navigation
- **Route guards**: `/cleaner` and `/manager` require authentication (redirect to `/` if not logged in)
- **Session**: Role stored in sessionStorage (clears on new tab/session) so login screen always shows fresh

### Admin Credentials
- Username: `Ejferguson`
- Password: `Squirt@321`
- URL: `/admin` (redirects to `/admin/login` if not authenticated)

### Data Models
- Properties, Amenities, Inventory Logs, Thresholds, Marketplace Items, Orders, Notifications, AdminUsers, ManagerInvitations (with `role` column: manager|cleaner), Cleaners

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
- `GET /stripe/status` — returns `{ configured: boolean }`
- `POST /stripe/invoices/:id/checkout` — creates a Stripe checkout session for a single invoice; returns `{ url }`
- `POST /stripe/bulk-checkout` — creates a Stripe checkout session for multiple invoices; body: `{ invoiceIds, successUrl, cancelUrl }`; returns `{ url }`
- `POST /stripe/webhook` — receives Stripe `checkout.session.completed` events; requires raw body (registered before `express.json()`); marks invoices paid, deducts inventory, delivers orders

### Stripe Setup (manual — no Replit integration)
- Add `STRIPE_SECRET_KEY` (starts with `sk_live_` or `sk_test_`) to Replit Secrets
- Add `STRIPE_WEBHOOK_SECRET` (starts with `whsec_`) to Replit Secrets after creating the webhook in Stripe Dashboard
- Webhook endpoint: `<origin>/api/stripe/webhook`, listens for `checkout.session.completed`
- Instructions are also shown in the admin Payments tab

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
