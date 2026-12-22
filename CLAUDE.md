# jagagery-admin — agent rules

Mill operations console for staff. **Consumes** the API contract
(`/api/staff/`). React 18 + Vite 5 + TypeScript 5; Vitest 2 + Testing Library.
Full explanations: [`docs/AGENT-GUIDE.md`](docs/AGENT-GUIDE.md). If they
differ, this file wins.

## Before anything else, read

1. `../jagagery/CLAUDE.md`, then `../jagagery/docs/project-context.md`
2. The contract `../jagagery/contract/openapi.yaml`
3. `../jagagery/docs/standards/00-common.md` + `frontend-react.md` (rule ids FE-xx)
4. `impossible.md` (never attempt) and `learnings.md` (past mistakes), then the
   code and tests of the screen you will change

## Operating mode (Class 2)

One feature or fix → one branch (`feat|fix|chore/<slug>`) → one PR. A human
reviews and merges. **Never:** push to `main`, merge or approve your own PR,
enable auto-merge, change branch protection, edit CI to make a check pass,
skip/delete/weaken a test, `--no-verify`, force-push.

## Protected code — do not touch unless the task names it

- sign-in: `src/components/Login.tsx`, `src/components/Signup.tsx`
- the token handling in `src/staffApi.ts`
- `src/transitions.ts` (which order status may follow which)
- CI fails a PR that changes these or `.github/` until the founder adds the `protected-code-ok` label; never add it yourself

This console has no payment code; refunds and payments are backend-only.

## Forbidden patterns

- A route that shows staff data outside the sign-in gate; every page takes
  `onAuthLost` (FE-14)
- Secrets in source, tests or fixtures; anything in `VITE_*` ships to the browser
- An endpoint or field that is not in the contract: `src/staffApi.ts` (staff)
  and `src/api.ts` (catalog) mirror it; the backend owns the shape
- Adding or loosening an order status transition, or a destructive action
  (delete, cancel, stock write-off) without a confirmation step
- Hard-coded colours or fonts: design-system tokens (FE-39 to FE-41)
- Editing the old twin of a screen, or adding a parallel `*Revamp`/`*V2` file:
  change the file the live route renders (FE-02, FE-04)
- Data loading outside `useResource` + `staffApi`; logic in components instead
  of pure, tested modules (FE-11, FE-12)
- `any`, `@ts-ignore`, non-null `!`, `console.*`, commented-out code (FE-32, FE-35, FE-36)
- Tests that touch the network, a real backend or today's date: mock the client
- Drive-by refactors or unrelated clean-ups in a task PR

## API contract

`src/staffApi.ts` and `src/api.ts` mirror `../jagagery/contract/openapi.yaml`.
Need something the contract lacks? That is a backend change first, in
`jagagery-backend`.

## Stop and ask

Protected code · anything not in the contract · a new or looser status
transition, or a destructive staff action · a new dependency, env variable,
secret, build or CI change · how sign-in, tokens or personal data are stored or
sent (DPDP) · no design token for what you need · a UI request whose interaction is not spelled out (confirm
it, or sketch it, before building) · an ambiguous brief · a
failing test unrelated to your change.

## Learnings and impossible things (Slop Meter)

Before you finish a task, add a row to `learnings.md` if the founder corrected
you, or a task or check failed for a reason you had to diagnose: what
happened, root cause, the rule or check that now prevents it, status. Add what
cannot or must not be done to `impossible.md`. A repeat becomes a check.

## Commands

```bash
npm install
npm test                                   # all tests (vitest run)
npx vitest run src/transitions.test.ts     # one test file (seconds)
npx vitest run -t "GST rate"               # tests whose name matches
npx tsc -b                                 # type check only
npm run build                              # tsc -b && vite build (must be clean)
npm run dev                                # dev server
npm run e2e                                # Playwright browser tests, fake backend (e2e/)
```

Browser tests answer every API call from `e2e/fakeBackend.ts`; an unknown call fails.
Visual reference images are made and compared on Linux in CI only; never commit
images made on Windows or macOS (`npm run e2e:update` runs on Linux).

Test first: write the test beside the code (`*.test.ts(x)`), run it and see it
fail, then make it pass. Run the one file while working, `npm test` and the build before the PR.

## Definition of done

1. `npm test` passes and `npm run build` is clean
2. New behaviour has a test; a bug fix has a test that failed before the fix
3. Only contract endpoints and fields; every screen behind staff sign-in
4. No secrets, `console.log`, commented-out code or unrelated files
   (`dist/`, `*.tsbuildinfo` are build output)
5. PR opened from a branch with the template (`.github/pull_request_template.md`)
   filled in, assumptions listed, screenshots if the UI changed; CI `test` green
6. An agentic lesson or a founder correction is recorded in the hub
   (`../jagagery/docs/class3/journal.json`)

## Where things are

`src/main.tsx`, `App.tsx`, `AppRevamp.tsx` entry and routes · `Layout*.tsx`
shell · `staffApi.ts` staff client · `api.ts` catalog client ·
`useResource.ts` data loading · `transitions.ts` status rules ·
`components/` Login, Signup · `pages/` one file per screen · `styles.css` ·
layout, CI and protection detail in [`docs/AGENT-GUIDE.md`](docs/AGENT-GUIDE.md).

This file must stay under 120 lines (CI checks it).
