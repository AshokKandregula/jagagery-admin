# jagagery-admin — agent context

**Role:** Mill operations console (staff). **Consumes** the API contract (`/api/staff/`).
**Stack:** React 18 + Vite + TypeScript. Tests: Vitest + Testing Library.

> Project-wide rules, the API contract (`../jagagery/contract/openapi.yaml`) and
> the design system (`../jagagery/docs/design/`) live in the **hub**
> (`../jagagery/CLAUDE.md`). Read that first.

## Build & test

```bash
npm install
npm test          # vitest run — must pass
npm run build     # tsc -b && vite build — must be clean
npm run dev       # local dev server
```

- **Nothing is "done" without `npm test` green and `npm run build` clean.**

## Conventions

- Build the staff API client against `contract/openapi.yaml` — never guess endpoints or shapes.
- Shared `useResource` hook + `request` helper for data access; keep logic testable
  (e.g. the order status state-machine in `src/transitions.ts` is unit-tested).
- Staff screens are gated behind sign-in. UI from design-system tokens, not freehand.
- React/TS conventions; small components; clear names.

## Done = PR

Branch → implement + tests → `npm test` green + build clean → PR → green CI → review → merge.
Never push to `main`.
