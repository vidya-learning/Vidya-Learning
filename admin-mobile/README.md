# Vidya Admin — Organisation Mobile App

Expo / React Native admin app for **Admins / Principals**. Shares the student app's **Terracotta + Cream** design system, fonts (Manrope + Inter) and API client conventions.

## Scope (this iteration)

- **Admin signup** — registers a school/organisation and creates its first `ADMIN` account.
- **Admin signin** — email/password login, rotating refresh tokens, persisted session.
- **Admin dashboard** — organisation snapshot with placeholders for student/faculty/result/announcement actions (next iterations).
- **Super Admin console** - separate sign-in for the single platform operator (hard-coded, env-overridable account). It sits above organisations. The Super Admin never takes part in school activity; each organisation's principal runs its students, faculty and results.
  - **Create Organisation** (all fields required): full school name, short name (2-8 chars, `a-z0-9`, auto-suggested from school name and checked for availability; editable) used as the principal login id, principal name, school code, board (select **Other** to enter a custom board), district, state, mandal/block, address, pincode, contact email, contact phone.
  - On create the backend assigns an internal `orgCode` (`ORG000001` format) and provisions the principal `ADMIN` account. The console shows the credentials to hand over: **User ID** `principal@<shortName>.org` and a one-time **temporary password** (principal signs in via the normal org sign-in and should change password after first login).

## Run

```bash
npm install
cp .env.example .env   # EXPO_PUBLIC_API_URL=http://localhost:4000
npm run web            # Expo web
npm start              # Expo Go / dev build
npm run typecheck
npm test               # auth/session regression tests
npm run lint
```

API: `/api/v1/admin/auth/{signup,login,refresh,logout,me}` for organisations and
`/api/v1/super-admin/auth/{login,me}` for the platform console (see `admin-backend/docs/api-guide.md`).

Demo principal (after `npm run db:seed` in `student-backend/`): `principal@vidya.test` / `PrincipalDemo1!`.

Super Admin defaults (override with `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` in the API
environment): `superadmin@vidya.app` / `SuperAdmin@123`. Open it from
**Organisation sign in → Super Admin console**.

## Structure

## Staff account management

Principals and teachers use the same sign-in screen. After signing in:

- Principals/admins can create students and teachers in their linked school.
- Teachers can create students in their linked school.
- **Edit Profile** saves name, email, phone and designation/subject.
- Email/password changes require the current password. A password change
  revokes refresh sessions and signs out the current app.
- Roles and school assignments cannot be changed through profile editing.

Account creation uses a password entered by the creator, returns no login
tokens, and preserves the creator's session. New students complete onboarding
in the student portal. Existing demo credentials remain available; migration
`012_staff_provisioning.sql` links the demo teacher to the principal's school.

Backend routes: `POST /api/v1/admin/students`, `POST /api/v1/admin/teachers`,
and `PATCH /api/v1/admin/profile`. Run backend migrations before starting.

The app source is split into a UI layer (`frontend/`) and a data/API layer
(`src/backend/`), so screens never talk to axios or Redux directly.

```
App.tsx                             fonts, phone frame, providers

src/frontend/                       presentation only
  navigation/RootNavigator.tsx      auth-gated stack
  navigation/types.ts               screen param list
  screens/                          login, signup, dashboard, super admin console
  components/                       BrandMark, FormField
  constants/colors.ts               design tokens

src/backend/                        data, state and API access
  api/apiClient.ts                  axios instance + token refresh + endpoints
  api/superAdminClient.ts           separate axios client for the platform console
  hooks/useAdminAuth.tsx            auth context consumed by screens
  hooks/useSuperAdminAuth.tsx       super admin auth context
  store/index.ts                    Redux Toolkit store
  store/slices/adminAuthSlice.ts    session, profile and status state
  store/slices/superAdminAuthSlice.ts  platform-owner session state
  types/auth.ts                     request/response types shared with the API
  types/superAdmin.ts               super admin request/response types

assets/                             logo and static files
```

Rule of thumb: add UI to `frontend/`, add requests/state/types to `src/backend/`.
A new screen imports `useAdminAuth` (or a future hook) and never calls the API
client directly.
