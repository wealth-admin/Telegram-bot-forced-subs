# Gateflow — Telegram Video Gate

Gateflow is a self-hosted Telegram video unlock dashboard. It has no Replit runtime dependency and is ready to run as a single Render web service.

## What changed

- Added an admin password wall before the control room.
- First-time password defaults to `////////` unless `ADMIN_PASSWORD` is set.
- Added a password reset/change flow that requires the old password and a new password.
- Added an editable **Unlock prompt text** field in Channel setup. Leave it empty to remove the first sentence from the bot's unlock message.
- The frontend is built into the API server, so Render only needs one web service.
- Added a Vite development proxy for local frontend work.

## Local run

1. Copy `.env.example` to `.env` and set `DATABASE_URL` and `TELEGRAM_BOT_TOKEN`.
2. Install packages: `pnpm install`
3. Apply the database shape: `pnpm db:push`
4. Build everything: `pnpm build`
5. Start the combined app: `PORT=5000 pnpm start`
6. Open `http://localhost:5000`

The first login is `////////` when `ADMIN_PASSWORD` is not set. Change it immediately from the login screen's **Forgot / change password** flow.

For frontend-only hot reload, run the API on port 5000 and `pnpm dev:frontend` in a second terminal. Vite runs on port 5173 and proxies `/api` to the API.

## Render

- **Build command:** `pnpm install --frozen-lockfile && pnpm db:push && pnpm build`
- **Start command:** `pnpm start`
- **Environment variables:** `DATABASE_URL`, `TELEGRAM_BOT_TOKEN`, and a strong `ADMIN_PASSWORD`

Use a persistent Render Postgres database. `TELEGRAM_BOT_TOKEN` is a secret and should only be added in Render's environment settings.# Telegram-bot-forced-subs
