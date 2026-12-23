# Backend Setup Guide

## Prerequisites

- Node.js 20+ (Node 22 recommended)
- PostgreSQL 14–17 running locally

## First-Time Local Setup

1. Create shared `../.env` and service `.env` files from the backend directory:
   ```bash
   node ../scripts/setup-env.mjs
   ```
2. Ensure PostgreSQL has the `vidya` role and `vidya` database matching `../.env`:
   ```sql
   CREATE USER vidya WITH PASSWORD 'vidya' CREATEDB;
   CREATE DATABASE vidya OWNER vidya;
   ```
3. Install dependencies, migrate schema, and seed demo data:
   ```bash
   npm install
   npm run db:migrate
   npm run db:seed
   ```
4. Start development server:
   ```bash
   npm run dev
   ```
   This runs two processes: the Student API on `:4000` and the Admin API on
   `:4100` (gRPC on `:50051` and `:50052`). Use `npm run dev:student`,
   `npm run dev:admin` or `npm run dev:legacy` to run a single process.
   Verify `GET http://127.0.0.1:4000/health/db` and
   `GET http://127.0.0.1:4100/health/db` both return `{"status":"ok","database":"up"}`.

See [services.md](./services.md) for the split backend architecture and gRPC contracts.

## Quality Checks

```bash
npm run typecheck
npm test
npm run build
```
