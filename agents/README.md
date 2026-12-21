# Vento — Universal Agent Instructions

Single entry point for **all** AI models and coding agents (Codex, Antigravity, Claude, Gemini, Cursor, etc.).

## Read Order
0. `agents/project-goal.md` — detailed product vision, target users, engineering pillars, non-goals, and definition of done.
1. `agents/specs.md` — locked decisions, MongoDB schemas, API contract, Theme 11 CSS tokens.
2. `agents/credentials.md` — seeded RBAC demo accounts and Demo OTP behavior.
3. `agents/frontend.md` (for `frontend/`) and/or `agents/backend.md` (for `backend/`).
4. `agents/progress-frontend.md` and/or `agents/progress-backend.md` — active task checklists.
5. `agents/handoff.md` — latest session log from prior runs.

## Universal Non-Negotiable Rules
1. **Strict 3-folder layout.** Only use `frontend/`, `backend/`, and `agents/` (plus root `.gitignore` and `README.md`). Do not create `AGENTS.md`, `GEMINI.md`, `.agent/`, `.agents/`, `.codex/`, `docs/`, `client/`, or `server/`.
2. **No real secrets or live keys.** Commit only `backend/.env.example`. Do not commit `.env` files or `sk_live_` keys.
3. **Demo safety flag.** Gate `/demo-credentials`, `demoOtp`, and `/api/checkout/demo-confirm` strictly behind `DEMO_MODE=true`.
4. **Integer money only.** Store prices, discounts, shipping, tax, and totals as integer `*Cents`. Recalculate totals on the server; do not trust client totals or roles.
5. **Safe stock and idempotent orders.** Reserve stock atomically (`stockQty - reservedQty >= qty`), snapshot order/address data, and deduplicate payment confirmations/webhooks.
6. **Scoped edits and honest verification.** Only touch files required by the active task. Run relevant build/boot/test checks and report exact results (plus anything skipped).
7. **Sync before stopping.** Update checkboxes in the matching `agents/progress-*.md` file and append an entry to `agents/handoff.md`.
8. **Model attribution.** Whenever checking off a task in `agents/progress-*.md`, append ` — *(by: <Tool / Model>, YYYY-MM-DD)*` to that line, and include `- **Model:** <Tool / Model>` in every `agents/handoff.md` entry. If your runtime does not expose the exact model ID, write `<Tool> / model-not-exposed` instead of guessing.
