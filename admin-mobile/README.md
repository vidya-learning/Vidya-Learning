# Vidya Admin — Organisation Mobile App

Expo / React Native admin app for **Admins / Principals**. Shares the student app's **Terracotta + Cream** design system, fonts (Manrope + Inter) and API client conventions.

## Scope (this iteration)

- **Admin signup** — registers a school/organisation and creates its first `ADMIN` account.
- **Admin signin** — email/password login, rotating refresh tokens, persisted session.
- **Admin dashboard** — organisation snapshot with placeholders for student/faculty/result/announcement actions (next iterations).

## Run

```bash
npm install
cp .env.example .env   # EXPO_PUBLIC_API_URL=http://localhost:4100
npm run web            # Expo web
npm start              # Expo Go / dev build
npm run typecheck
npm test               # auth/session regression tests
npm run lint
```

API: `/api/v1/admin/auth/{signup,login,refresh,logout,me}` for organisations.


Demo principal (after `npm run db:seed` in `student-backend/`): `principal@vidya.test` / `PrincipalDemo1!`.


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
  screens/                          login, signup, dashboard
  components/                       BrandMark, FormField
  constants/colors.ts               design tokens

src/backend/                        data, state and API access
  api/apiClient.ts                  axios instance + token refresh + endpoints
  hooks/useAdminAuth.tsx            auth context consumed by screens
  store/index.ts                    Redux Toolkit store
  store/slices/adminAuthSlice.ts    session, profile and status state
  types/auth.ts                     request/response types shared with the API

assets/                             logo and static files
```

Rule of thumb: add UI to `frontend/`, add requests/state/types to `src/backend/`.
A new screen imports `useAdminAuth` (or a future hook) and never calls the API
client directly.
