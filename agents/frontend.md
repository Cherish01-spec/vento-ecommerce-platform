# Vento — Frontend Rules (`frontend/`)

Follow `agents/README.md`. Track tasks in `agents/progress-frontend.md`.

- **Stack:** React + Vite SPA (`react-router-dom` and lightweight icons).
- **Theme 11 (Hyper-Liquid Chroma & Neon):** Use tokens from `agents/specs.md` in `src/styles/tokens.css` with Light default and `[data-theme="dark"]` persisted in `localStorage`.
- **Visual balance:** Reserve `--vento-chroma-grad` for the logo, hero accents, active borders/badges, and key CTAs. Keep product cards, tables, and checkout forms on flat neutral surfaces (`--bg-surface`, `--bg-elevated`).
- **Contrast:** Dark text (`#05050A`) on Cyan (`#00E5FF`) and Lime (`#A3E635`) fills; white text (`#FFFFFF`) on Pink (`#FF007F`) fills.
- **Demo badge:** Show a subtle "Demo Mode — No Real Charges" badge/banner when `GET /api/health` returns `demoMode: true`.
- **Required auth flows:**
  - `/login`: email/password form + compact role summary boxes (`CUSTOMER`, `STAFF`, `ADMIN`) below linking to `/demo-credentials`.
  - `/demo-credentials`: role-grouped table with copyable Email/ID and Password buttons + "Use on Login" shortcut (hidden when `demoMode` is `false`).
  - `/verify-otp`: 6-digit OTP input, countdown timer, Resend OTP button, and copyable Demo OTP box with Copy button when `demoOtp` is returned.
- **Cart & checkout:** Guest cart in `localStorage`, merged via `POST /api/cart/merge` after OTP verification. Checkout supports Stripe Sandbox (when configured) or Demo Checkout Modal (*Success / Decline / Pending*) plus COD. Keep test card hints (`4242 4242 4242 4242`) strictly inside the sandbox banner.
- **UX & verification:** Add loading skeletons, empty states, inline validation errors, toast feedback, and responsive layouts at 390px, 768px, and 1280px+. Run `npm run build` in `frontend/` before finishing.
