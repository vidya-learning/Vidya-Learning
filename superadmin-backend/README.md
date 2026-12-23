# Superadmin API

Standalone NestJS API for platform authentication, organisation management, and global settings. It shares the PostgreSQL database and migration lifecycle with the other backend services.

```sh
npm ci
cp .env.example .env
npm run dev
npm run typecheck
npm test
```

Set `SUPER_ADMIN_PASSWORD` and the shared `JWT_SECRET` in the environment before deployment. The default local REST port is `4101`; health checks are available at `/health` and `/health/db`.
