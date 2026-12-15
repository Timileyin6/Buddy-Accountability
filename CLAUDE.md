# Project: Buddy

A scheduling app with an AI planning assistant and accountability partners.
Mobile-first installable web app (PWA) with a desktop layout at ≥1024px.

## Source of truth
- `design/*.dc.html` are the approved designs. Treat them as specs: read the markup for exact
  colours, spacing, radii, font sizes and copy. They will NOT run on their own (they need a
  design runtime) — never try to serve or import them.
- `design/Desktop*.html` (plain `.html`, not `.dc.html`) are extra desktop designs drawn later in the
  same style. They are static and DO open directly in a browser. Same authority as the `.dc.html` files.
- `design/screenshots/Calendar planner app design.html` is the whole design canvas as one self-contained
  page. It runs in a browser; each screen is an `<iframe>` whose `title` is the screen name
  (e.g. "Desktop · Home"). Use it (via Playwright) to take reference screenshots for visual comparison.
- `docs/DECISIONS.md` = the owner's answers to design questions. They override the design files and the spec.
- `docs/DESIGN_SPEC.md` = tokens, components, screen-to-file map, behaviours.
- `docs/BUILD_PLAN.md` = the phases. Work on ONE phase at a time, only the phase you are asked for.

## Stack (do not change without asking)
- Next.js (App Router) + TypeScript (strict) + Tailwind CSS
- Supabase: Postgres, Auth (email + password and Google only), Row Level Security, Realtime, Edge Functions / cron
- date-fns for dates, zod for validation. **No rrule library**: repeating tasks are expanded into dates
  in ONE place, the Postgres function `expand_tasks` (see DESIGN_SPEC → Repeating tasks)
- AI assistant: Groq free tier to start (OpenAI-compatible API, a Llama model with tool calling),
  called server-side only. ALL AI code lives in `lib/ai/provider.ts` behind one interface, so the
  provider can be swapped by editing that file and the env vars (AI_PROVIDER, AI_API_KEY, AI_MODEL).
- Vitest for unit tests, Playwright for end-to-end and visual checks
- Deploy on Vercel

## Rules
1. Before coding a phase: read the relevant design files, then write a short plan and wait for approval.
2. Match the designs exactly: Poppins font, white background, black primary buttons, task colours
   only from the user's categories. Where a design uses a colour, tint or small shadow that the spec
   does not list, **the design wins** (see DESIGN_SPEC → Extra colours). Add nothing beyond what the
   designs show: no other colours, shadows, gradients or emoji.
3. Build reusable components first (`components/ui`), then screens from them. No copy-pasted styling.
4. All data access goes through typed functions in `lib/data/`. No Supabase calls inside components.
5. Every table has RLS enabled. A user can only read their own rows, except what a partner is
   allowed to see through the `get_partner_*` functions (see DESIGN_SPEC → Privacy).
6. Never expose secrets to the browser. API keys live in server code and `.env.local` only.
7. Store times as UTC `timestamptz`; display in the user's timezone.
8. Accessibility: real buttons and links, labels on inputs, `aria-label` on icon-only buttons,
   keyboard use. Sizes and text colours follow the designs exactly, even where a button is under
   44px or text contrast is under 4.5:1 (owner's decision, 2026-12-14).
9. After each phase: run `npm run lint`, `npm run typecheck`, `npm test`, fix everything,
   then summarise what changed and what is left. Commit with a clear message.
10. If something in the design is ambiguous, ask — do not invent features.
11. The owner is a beginner. When a step needs them to do something outside the code (create an
    account, copy a key, click a setting), stop and give numbered, plain instructions, then wait.
12. Explain errors in plain words and say what you changed to fix them.
