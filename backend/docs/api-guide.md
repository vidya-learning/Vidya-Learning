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

### Demo accounts

After `npm run db:seed`:

| Role | Email | Password |
| --- | --- | --- |
| Student | `student@vidya.test` | `StudentDemo1!` |
| Principal (admin) | `principal@vidya.test` | `PrincipalDemo1!` |
| Teacher (faculty) | `teacher@vidya.test` | `TeacherDemo1!` |

The Teacher account carries the `TEACHER` role for the upcoming faculty surface; teacher auth endpoints are not implemented yet.

## Postman Collection

Import [`postman/Vidya-API.postman_collection.json`](../postman/Vidya-API.postman_collection.json) and globals from `postman/globals/` to test Health, Auth, Students, Schools, Curriculum, and Notifications endpoints.
