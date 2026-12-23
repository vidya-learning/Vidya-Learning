# Vidya Superadmin Mobile

Standalone Expo app for platform operations: superadmin sign in, organisation provisioning and editing, platform account management, app settings and security events.

```sh
npm install
cp .env.example .env
npm run web
# or npm start
npm run typecheck
npm test
```

Set `EXPO_PUBLIC_API_URL` to the platform API origin (defaults to `http://localhost:4101`). Routes used include `/api/v1/super-admin/auth/*`, `/api/v1/super-admin/organisations/*`, and the platform-scoped accounts, settings and events routes under `/api/v1/management/*`.
