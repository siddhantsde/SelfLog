# AGENTS.md — Engineering & Design Rules for Selflog

## 1. Tech Stack (Non-Negotiable)
- Framework: Next.js (App Router) + TypeScript + Tailwind CSS + Framer Motion + Lucide React.
- Deployment & Backend: `@opennextjs/cloudflare` + Cloudflare D1 (`DB`) + Cloudflare R2 (`MEDIA_BUCKET`) + Drizzle ORM.
- Auth: Better Auth initialized PER REQUEST (never module-level singleton) with 30-day DB-backed sessions (`expiresIn: 2592000`, `updateAge: 86400`, `storeSessionInDatabase: true`, `cookieCache` disabled) and `cf-connecting-ip` client IP header.
- AI: Google Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite` via `src/lib/gemini.ts` REST helper) server-side ONLY.
- Payments: Dodo Payments / Paddle Merchant of Record webhooks updating `user_settings.plan_tier`.

## 2. Visual Design System (Match `DESIGN.md` & `stitch-design/` 1:1)
- Always inspect `DESIGN.md` and `stitch-design/*.html` before writing UI components.
- Style: Soft Editorial Stationery — split tinted header band + lifted cream sheet (`rounded-t-[28px]`), crisp `1.25px` solid outlines, `20px` card radius, ZERO heavy drop shadows, minimum 40–50% open breathing room.
- Day Palette: Band `#F7C59F` (Home / Journal) / `#C5E3D3` (Calendar) / `#FBE29D` (Analytics), Sheet `#FDFBF7`, Cards `#FFFFFF`, Ink/Borders `#1F1D1B`, Muted `#6F6A64`, Primary CTA `#E88D67`.
- Night Palette: Band `#26211D`, Sheet `#141312`, Cards `#1E1C1A`, Text `#F3EFE9`, Borders `#34302C`, Muted `#9B948C`, Primary CTA `#E89976`.
- Fonts: `Instrument Serif` (daily chapter titles & editorial headings) + `Plus Jakarta Sans` (UI, dates, body, tabular numbers).
- Responsive Rule: Every screen must look native at BOTH `390px` mobile (floating bottom pill nav, one-hand thumb reach) and `1440px` desktop (220px left sidebar, max-width 1040px airy workspace).

## 3. Security, Privacy & Stability Guardrails
- Every `/api/*` route MUST verify the authenticated Better Auth session on the server and scope ALL D1 queries by `eq(table.userId, session.user.id)`.
- NEVER expose `GEMINI_API_KEY`, `BETTER_AUTH_SECRET`, or payment webhook secrets to client bundles (never prefix with `NEXT_PUBLIC_`).
- NEVER run AI calls on an entry where `silent_paper === 1` or when `user_settings.global_silent_paper === 1`.
- Enforce Free vs. Pro limits and daily AI rate limits strictly on the server (never UI-only hiding).
- Audio recorder must gracefully support both Chrome (`audio/webm`) and iOS Safari (`audio/mp4`) with clear fallback messaging if microphone permission is denied.
- Every view must implement clean Empty States, Loading Skeletons, and Friendly Error States.
- Never delete or break existing working vertical slices when adding new features.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
