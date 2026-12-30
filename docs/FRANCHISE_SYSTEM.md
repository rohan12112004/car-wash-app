# Pincode-Based Multi-Franchise System

## Before you deploy
1. Back up the database.
2. Set these environment variables on the host. Hardcoded fallbacks were removed from the source:
   - `MONGO_URI` (and optionally `MONGO_URI_FALLBACK` for a direct replica-set string)
   - `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (long random values)
   - `SMTP_PASS`
   - `UNCONFIGURED_PINCODE_POLICY` = `central` (default) or `reject`
3. Rotate the MongoDB password, the Gmail app password and both JWT secrets. They were previously in the source or `server/.env`.
4. Create the admin login once (the old `admin / admin` gate no longer exists):
   `cd server && ADMIN_LOGIN_EMAIL=you@example.com ADMIN_LOGIN_PASSWORD='strong-password' npm run create-admin`
5. Deploy frontend and backend together: bookings now require a pincode.

## Data
No migration script is needed. New fields are optional, no record is rewritten, and old bookings appear as
"Unassigned / historical" until an admin assigns them. Indexes are created by Mongoose at startup.

## Workflow
- Admin → Franchise tab → **Convert** on an inquiry: creates the owner login, franchise and pincodes together.
  Share the password with the owner yourself; it is not emailed.
- Owners sign in at `/franchise/login`.
- Public territory checks only report a pincode as available after an admin has added it
  (Franchise tab → "Territories without a franchise").

## Booking routing
| Pincode state | Result |
|---|---|
| Active, franchise active | Assigned to that franchise |
| Available or reserved, bookings on | Unassigned (central) |
| Not configured | Follows `UNCONFIGURED_PINCODE_POLICY` |
| Suspended, inactive, bookings off, or franchise suspended | Rejected |

Terminating a franchise releases its pincodes. Past bookings keep their franchise.

## API
- `GET /api/pincodes/:pincode` (public)
- `POST /api/bookings` now requires `pincode`
- Owner: `GET /api/franchise/dashboard`, `GET /api/franchise/bookings`, `PATCH /api/franchise/bookings/:id/status`
- Admin: `GET /api/admin/franchises`, `PATCH /api/admin/franchises/:id`, `POST /api/admin/inquiries/:id/convert`,
  `POST /api/admin/pincodes`, `PATCH /api/admin/pincodes/:pincode`, `PATCH /api/admin/bookings/:id/franchise`
