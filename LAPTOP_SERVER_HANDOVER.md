# Handover: run TikTok Hook Finder 24/7 on this laptop

Paste this whole file into a new Claude Code session that runs ON THE LAPTOP (desktop-a5bebud).

## Goal
The laptop serves https://tiktok.timo-mail.me around the clock, so the main PC (desktop-go3qd37) can be off.
Done = the URL loads after the Cloudflare login, the app's API calls work, and everything restarts by itself after a reboot.

## How it works (already built and tested on the main PC, 2026-12-10)
- Client: `bun client/dev-server.ts` on :3000. It forwards `/api/*` to the API on :3001 (same origin, no CORS).
- API: `bun --cwd server src/api.ts` on :3001. It needs `.env` and `server/.env` (API keys; the API also checks its own API key).
- `client/app.js` uses `https://tiktok.timo-mail.me/api` on that hostname.
- Cloudflare tunnel `tiktok`, id `d1e01f74-87de-47dc-9a6d-892d1e829ac9`, DNS CNAME already set.
  On the main PC: `C:\Users\tscho\.cloudflared\tiktok.yml` + `d1e01f74-87de-47dc-9a6d-892d1e829ac9.json` (tunnel credentials, secret).
- Cloudflare Access app "tiktok" with policy "TikTok app - only me" protects the hostname. Nothing to change there.
- Inbound connections to the laptop (SSH, any TCP port) time out from the main PC, even with the firewall off, cause unknown.
  Tailscale works between both machines (main PC 100.73.128.16, laptop 100.121.49.94). Do not open ports; the tunnel is outbound only.

## Steps
1. Check tools: `bun`, `git`, `cloudflared`, `tailscale`. Install what is missing (bun: `powershell -c "irm bun.sh/install.ps1 | iex"`, cloudflared: `winget install Cloudflare.cloudflared`).
2. Get the project: `git clone https://github.com/1800RPM/tiktok-hook-finder.git C:\apps\tiktok-hook-finder`.
   The main PC has ~136 uncommitted/untracked changes plus data that is not in git (`server/data`, `client/assets`, `research/`, `.env`, `server/.env`).
   The user brings these as one zip (from the main PC, sent with `tailscale file cp` or Proton Drive). Unpack it over the clone. `output/` (7 GB) stays on the main PC.
3. `bun install` in the root, `server/` and `client/` where a package.json exists; `bunx playwright install chromium`.
4. Copy the two tunnel files into `%USERPROFILE%\.cloudflared\` and fix the `credentials-file` path in `tiktok.yml` to this laptop's user folder.
5. Autostart: three Scheduled Tasks "at startup", run whether the user is logged on or not, restart on failure:
   client (`bun client/dev-server.ts`), API (`bun --cwd server src/api.ts`), tunnel (`cloudflared tunnel --config <path>\tiktok.yml run tiktok`).
   Laptop power settings: never sleep on AC, lid close = do nothing.
6. Tell the user to stop the tunnel on the main PC (two connectors on one tunnel would split traffic between both machines).
7. Test: `curl -s -o NUL -w "%{http_code}" https://tiktok.timo-mail.me/` must be 302 (Access login); `curl localhost:3000/api/formats` must answer from the API (401 without key is fine). Reboot once and test again.
