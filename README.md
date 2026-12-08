# Property Portal

A web first property portal for Yangon and Mandalay with public listing search, owner tools, guest favorites and inquiries, and admin moderation.

## Requirements

- Node.js 20.19 or newer
- npm

## Run locally

1. Install root dependencies with `npm install`.
2. Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`. Set non-demo secrets in the backend for your environment (PowerShell: `Copy-Item backend/.env.example backend/.env; Copy-Item frontend/.env.example frontend/.env`).
3. Run `npm --prefix backend install`.
4. Run `npm --prefix backend run db:migrate` and `npm --prefix backend run db:seed`. Prisma 7 generates the client explicitly as part of these scripts.
5. Run `npm --prefix frontend install`.
6. Run `npm run dev` from the repository root. The frontend is at <http://localhost:5173> and the API at <http://localhost:4000>.

Demo accounts are seeded only when `NODE_ENV` is not `production`. The login page shows demo quick-fill options when `VITE_SHOW_DEMO_LOGINS=true`.

## Backend tests

Run `npm --prefix backend test`. The tests cover auth, listing create/submit/approve, favorites, and inquiries against the real Express app. Each test file migrates its own throwaway SQLite database in the system temp folder, so your `dev.db` is never touched.

## Project structure

- `frontend/` React 19 + Vite + TypeScript + Tailwind CSS v4
- `backend/` Express + TypeScript + Prisma 7 + SQLite
- `mobile/` placeholder for a later client; it will consume `/api/v1`

The API base path is `/api/v1`. Uploaded photos are written to `backend/uploads/` in development. Demo property illustrations are generated locally during seeding, so the browse screens do not depend on hotlinked stock photos.
