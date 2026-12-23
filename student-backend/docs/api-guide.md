# Vidya API Guide

## Swagger / OpenAPI Docs

When running locally (`npm run dev` or `npm start`), interactive API documentation is served at:

- Swagger UI: `http://localhost:4000/docs`
- OpenAPI JSON: `http://localhost:4000/docs-json`

## Authentication Flow

1. **Login**: `POST /api/v1/auth/login` with provisioned student credentials (`student@vidya.test` / `StudentDemo1!` after seeding).
2. **Access Token**: Include `Authorization: Bearer <accessToken>` on protected routes (default TTL `15m`).
3. **Refresh Token**: Rotate expired access tokens via `POST /api/v1/auth/refresh` (default TTL `30d`).
4. **Logout**: Revoke refresh session via `POST /api/v1/auth/logout`.
5. **Sibling Switcher (Parent multi-child phone)**:
   - `GET /api/v1/auth/siblings`: lists children linked in the same family (`student_family_links`).
   - `POST /api/v1/auth/link-sibling`: verifies another child's email & password once, links both accounts under one family, and switches to that child.
   - `POST /api/v1/auth/switch-sibling`: issues a fresh session for a linked child on the same phone (`403` if unlinked).
   - `DELETE /api/v1/auth/siblings/:studentId`: unlinks a non-active child from the family switcher.

## Admin Authentication Flow

Admins / Principals use a separate route group under `/api/v1/admin/auth`:

1. **Signup**: `POST /api/v1/admin/auth/signup` with `name`, `email`, `password`, `schoolName`, `district`, and optional `schoolCode`, `mandal`, `address`, `phone`. Creates the organisation (`School`), the `ADMIN` user, and an `AdminProfile` in one transaction, then returns `{ accessToken, refreshToken, user }`.
2. **Login**: `POST /api/v1/admin/auth/login` with admin credentials. Only `ADMIN` / `SUPER_ADMIN` accounts may sign in; student/teacher credentials are rejected with `401`.
3. **Session**: `GET /api/v1/admin/auth/me` returns the authenticated admin plus the linked school/organisation.
4. **Refresh / Logout**: `POST /api/v1/admin/auth/refresh` and `POST /api/v1/admin/auth/logout` behave like the student equivalents.

Student routes reject admin tokens with `403`, and admin routes reject student tokens with `403`.

## Super Admin Authentication Flow

The platform super administrator is a single, hard-coded operator (env-overridable)
that sits **above** organisations and never takes part in school activity.

1. **Login**: `POST /api/v1/super-admin/auth/login` with the super-admin email and
   password. Returns `{ accessToken, tokenType, expiresIn, user }`. The token is
   long-lived (`SUPER_ADMIN_TOKEN_TTL`, default `12h`) and there is no refresh token;
   sign in again when it expires.
2. **Session**: `GET /api/v1/super-admin/auth/me` returns the operator identity and
   capabilities (`organisations:create`, `app:settings`, `security:events`, …).
   School admin, teacher and student tokens receive `403`.

Defaults (override with `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` before deploying):

| Role | Email | Password |
| --- | --- | --- |
| Super Admin | `superadmin@vidya.app` | `SuperAdmin@123` |

## Super Admin Organisation Management

Super Admin can create and list school/organisation records and provision the
principal login for each organisation.

### Endpoints

- `GET /api/v1/super-admin/organisations` — list organisations (newest first).
- `GET /api/v1/super-admin/organisations/suggest-short-name?schoolName=...` — suggest an available short name for the principal login id (checks DB for conflicts).
- `POST /api/v1/super-admin/organisations` — create an organisation and provision the principal ADMIN account. Returns the created organisation plus one-time principal credentials.

All endpoints require a Super Admin bearer token.

### Create organisation fields (all required)

| Field | Format / notes |
| --- | --- |
| `schoolName` | Full organisation/school name (2-160 chars). |
| `shortName` | 2-8 chars, lowercase letters/numbers only (`a-z0-9`). Used as the principal login id. Editable; UI suggests an available value from the school name. |
| `principalName` | Principal full name (2-120 chars). |
| `schoolCode` | School/UDISE code (4-40 chars, unique). |
| `board` | One of `CBSE`, `ICSE`, `AP_STATE_BOARD`, `TS_STATE_BOARD`, `TN_STATE_BOARD`, `KA_STATE_BOARD`, `KL_STATE_BOARD`, `MH_STATE_BOARD`, `OTHER`. |
| `customBoard` | Required when `board` is `OTHER` (board/affiliation name). |
| `district` | District (2-120 chars). |
| `state` | State (2-80 chars). |
| `mandal` | Mandal/block (2-120 chars). |
| `address` | School address (5-300 chars). |
| `pincode` | 6-digit pincode. |
| `contactEmail` | Valid email address. |
| `contactPhone` | Valid phone number (6-20 chars). |

### System-generated / response

- `orgCode` — internal unique organisation identifier, format `ORG000001` (auto-incremented, 6 digits).
- `principalAccount.email` — organisation/principal user id: `principal@<shortName>.org` (e.g. `principal@zpghs.org`).
- `principalAccount.temporaryPassword` — strong random temporary password (returned once; not stored in plain text).
- The principal account is created as a normal `ADMIN` (email verified) linked to the school, so the principal signs in via the existing admin login (`POST /api/v1/admin/auth/login`) and can change the password after first login.

Example create request:

```json
{
  "schoolName": "ZPHS Gajuwaka",
  "shortName": "zpghs",
  "principalName": "Rama Rao",
  "schoolCode": "AP-VSP-001",
  "board": "CBSE",
  "district": "Visakhapatnam",
  "state": "Andhra Pradesh",
  "mandal": "Gajuwaka",
  "address": "Main Road, Gajuwaka",
  "pincode": "530026",
  "contactEmail": "principal@zpghs.org",
  "contactPhone": "9876543210"
}
```

### Demo accounts

After `npm run db:seed`:

| Role | Email | Password |
| --- | --- | --- |
| Student (Class 8) | `student@vidya.test` | `StudentDemo1!` |
| Student Sibling (Class 6) | `diya.student@vidya.test` | `StudentDemo1!` |
| Principal (admin) | `principal@vidya.test` | `PrincipalDemo1!` |
| Teacher (faculty) | `teacher@vidya.test` | `TeacherDemo1!` |

The Teacher account carries the `TEACHER` role for the upcoming faculty surface; teacher auth endpoints are not implemented yet.

## Postman Collection

Import [`postman/Vidya-API.postman_collection.json`](../postman/Vidya-API.postman_collection.json) and globals from `postman/globals/` to test Health, Auth, Students, Schools, Curriculum, and Notifications endpoints.
