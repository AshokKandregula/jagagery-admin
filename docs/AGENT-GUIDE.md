# jagagery-admin — agent guide (detail)

> The short, binding rules are in [`../CLAUDE.md`](../CLAUDE.md); read that first.
> This guide keeps the full explanations. If the two ever differ, `CLAUDE.md` wins.
> The PR template is [`.github/pull_request_template.md`](../.github/pull_request_template.md)
> (GitHub fills it in on every new PR).

**Role:** Mill operations console (staff). **Consumes** the API contract (`/api/staff/`).
**Stack:** React 18 + Vite 5 + TypeScript 5, React Router 6. Tests: Vitest 2 + Testing Library (jsdom).

> Project-wide rules, the API contract (`../jagagery/contract/openapi.yaml`) and
> the design system (`../jagagery/docs/design/`) live in the **hub**
> (`../jagagery/CLAUDE.md` → `docs/project-context.md`). Read that first.

## Operating mode: Class 2

You are handed **one independent feature or fix** and work on your own from
brief to finished pull request. A human does not watch the steps — they review
the PR. So the PR must stand on its own: tested, green, scoped, and honest about
what was assumed.

- You **may**: create a branch, edit code and tests, commit, push the branch,
  open and update the PR.
- You **may not**: push to `main`, merge or approve your own PR, enable
  auto-merge, bypass or change branch protection, edit CI to make a check pass,
  skip/delete/weaken a failing test, or use `--no-verify` / force-push to `main`.
- Human review is the gate. GitHub enforces green CI; a human reads the PR and
  merges it. You never merge, even when every check is green.

## Golden rules

1. **Never touch sign-in or the order state machine** unless the task
   explicitly says so: `src/components/Login.tsx`, `src/components/Signup.tsx`,
   the token handling in `src/staffApi.ts`, and `src/transitions.ts` (which order
   status may follow which). This console has no payment code — refunds and
   payments are backend-only.
2. **No secrets in the repo.** No keys, tokens or real credentials in source,
   tests or fixtures. Anything in a `VITE_*` variable ships to the browser.
3. **The contract is the source of truth.** `src/staffApi.ts` (staff
   endpoints) and `src/api.ts` (public catalog) mirror
   `../jagagery/contract/openapi.yaml`. Never guess an endpoint or a
   field — the backend owns the shape.
4. **Money is display-only here.** Prices and totals come from the API as
   decimal strings (₹, 2 dp). Show them; never treat a client-computed total as
   the truth — the server recomputes every amount at checkout. Totals worked out
   on the client are a preview only and are never sent to the API as amounts.
5. **Every screen stays behind staff sign-in.** Never add a route that renders
   staff data without it. UI from design-system tokens, not freehand.

## Workflow for every task

1. **Read first.** Hub context (`../jagagery/docs/project-context.md`), the
   contract (`../jagagery/contract/openapi.yaml`), this file, and the code +
   tests of the area you will change.
2. **Branch** from up-to-date `main`: `feat/<slug>`, `fix/<slug>` or
   `chore/<slug>`. One task = one branch = one PR.
3. **Test first.** Write or extend the failing test next to the code (`*.test.ts` / `*.test.tsx`), then
   implement until it passes (red → green → refactor). Tests must not depend on
   today's date, the network, or a running backend — mock the API client.
4. **Thin vertical slice.** One small user-visible behaviour end to end. No
   drive-by refactors or unrelated clean-ups.
5. **Backend first.** If the API does not offer what you need, do not invent
   it here — the change starts in `jagagery-backend` (see "Stop and ask").
6. **Verify locally** — everything in "Definition of done".
7. **Open the PR** using `.github/pull_request_template.md`, then check CI. If the check fails,
   fix the cause and push again; never leave a red PR as "done".

## Stop and ask (do not guess)

Stop, and put the question in the PR description or ask the human, when:

- the task needs a change in protected code (sign-in, token handling, order transitions);
- the task needs an endpoint, field or behaviour that is **not in the contract**
  — that is a backend change first;
- it needs a new dependency, a new env variable/secret, or a build/CI change;
- it adds or loosens an order status transition, or a destructive staff action
  (delete, cancel, stock write-off) without a confirmation step;
- it changes how sign-in, tokens or personal data are stored or sent (DPDP);
- the design system has no token/component for what the task needs;
- the brief is ambiguous enough that two reasonable readings give different code;
- an existing test fails for a reason unrelated to your change.

## Layout

```
index.html · vite.config.ts · tsconfig.json · package.json
src/
  main.tsx · App.tsx · AppRevamp.tsx    entry + routes
  Layout.tsx · LayoutRevamp.tsx         console shell
  api.ts                                public catalog client
  staffApi.ts                           staff API client + token   ← token code protected
  useResource.ts                        shared data-loading hook
  transitions.ts                        order status state machine ← protected
  components/Login.tsx · Signup.tsx     staff sign-in              ← protected
  pages/                                one file per screen: Orders, OrderDetail,
                                        Products, ProductCreate, Inventory, Batches,
                                        LotRecord, Compliance, Discounts, Wholesale,
                                        Overview (+ `*Revamp.tsx` variants)
  styles.css                            styles
  test-setup.ts                         Vitest setup
```

- Tests sit beside the code they cover (`staffApi.test.ts`,
  `transitions.test.ts`, `pages/*.test.tsx`, `components/*.test.tsx`).
- Data access goes through `useResource` + `staffApi`; keep logic in pure,
  unit-tested modules, not in components.
- React/TS conventions; small components; clear names; comments explain *why*.

## Build & test

```bash
npm install
npm test          # vitest run — must pass
npm run build     # tsc -b && vite build — must be clean (this is the type check)
npm run dev       # local dev server
npm run e2e       # Playwright browser tests (e2e/), fake backend, Chromium
npm run e2e:update  # remake reference images: Linux (CI image) only
```

### Browser tests (Playwright)

- `e2e/` holds the browser tests: `order-flow.spec.ts` (the staff journey: sign in →
  overview → orders → order detail → a status transition; also cancelling, a refused
  sign-in, an expired token, a transition the server refuses, server errors and final
  states), `guard.spec.ts` (the fake backend refuses other hosts) and
  `visual.spec.ts` (reference images of the key screens at 1280x800).
- The tests run against the production build (`vite build && vite preview` on port
  4175), started fresh by Playwright on every run.
- Every API call is answered by `e2e/fakeBackend.ts` with contract-shaped data from
  `e2e/fixtures.ts`. An API call it does not know, or a request to another host,
  fails the test: a new endpoint needs a route and a fixture there, shaped exactly
  like its schema in `../jagagery/contract/openapi.yaml`.
- **Visual references are made on Linux in CI.** `visual.spec.ts` is skipped on
  Windows and macOS; never commit images made there. Images live in
  `e2e/__screenshots__/` (no platform in the name) and must match exactly
  (`threshold: 0`, `maxDiffPixelRatio: 0`). To make or change them, let the CI run
  fail, take the images from its `playwright-results` artifact, commit them, re-run.
- First run on a machine: `npx playwright install chromium`. Results go to
  `test-results/` (a screenshot per step) and `playwright-report/`; both are ignored
  by git and uploaded by CI.
- Vitest does not run `e2e/` (`vite.config.ts` excludes it), so `npm test` is unchanged.
- Limit: `e2e/` is not type-checked. `tsconfig.json` covers `src` only, and checking
  the tests would need `@types/node`, which is not a dependency. Playwright strips
  the types and runs them, so a type error there shows only as a runtime failure.
- A test marked `test.fail(...)` records a known gap: it must keep failing until
  the fix lands, and the fix removes that line.

## Definition of done

1. `npm test` passes.
2. `npm run build` is clean (no TypeScript errors).
3. New behaviour has a test; a bug fix has a test that failed before the fix.
4. Only contract endpoints/fields are used.
5. No secrets, no `console.log`, no commented-out code, no unrelated files
   (`dist/` and `*.tsbuildinfo` are build output — do not commit changes to them).
6. Work is on a branch and opened as a **pull request with assumptions noted**.
   Never push to `main`.
7. The `test` CI check is green on the PR.

## CI and branch protection

`.github/workflows/ci.yml` runs on every PR and on push to `main`:

| Check | What it runs |
|-------|--------------|
| `test` | `npm ci` → `npm test` → `npm run build` (Node 20) |
| `e2e` | `.github/workflows/e2e.yml`: `npm ci` → install Chromium → `npm run e2e`; uploads `test-results/` and `playwright-report/` (14 days) |

`e2e` is a separate workflow because the local CI (`jagagery-ci`) runs `ci.yml`
only. Branch protection should require `e2e` as well as `test`.

`main` is protected: PR required, `test` required with the branch up to date,
conversations resolved, no bypass (admins included), no force pushes. GitHub
does not enforce an approval (one account cannot approve its own PRs), so the
human review is the merge itself. Details and the readiness checklist are in
the hub: `../jagagery/docs/CLASS2-SETUP.md`.
