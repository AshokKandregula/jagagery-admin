# learnings.md — jagagery-admin (Slop Meter)

Every time **the founder corrects an agent**, or **a task or check fails for a
reason that had to be diagnosed**, add one row below before finishing the task.
The goal is that each row ends as an automatic check, so it never happens again.

- **Type:** `correction` (the founder had to correct, redo or reject work) or
  `failure` (a task, check or run failed and needed a diagnosis).
- **Status:** `check` = an automatic check now catches it · `rule` = written in
  `CLAUDE.md` or `impossible.md`, not checked automatically yet · `open` =
  nothing prevents it yet.
- Newest last. Never delete a row; update its status when a check lands.
- Something that cannot or must not be done goes in [`impossible.md`](impossible.md).

## Slop Meter

| Week (from Monday) | Corrections | Failures | Now `check` |
|--------------------|-------------|----------|-------------|
| 2026-12-21 | 0 | 1 | 0 |

## Log

| Date | Type | What happened | Root cause | Prevention | Status | Ref |
|------|------|---------------|------------|------------|--------|-----|
| 2026-12-22 | failure | `npm run e2e` failed all 15 tests in the cloud box before any page opened | The pinned Playwright 1.66.1 wants browser build 1260 and ffmpeg 1013; the box has 1243 and 1011. The reference images also differ there on unchanged `main` (known: fonts) | In the cloud, run `e2e/` with a config outside the repo that sets `launchOptions.executablePath` to the installed browser and `video: 'off'`; judge the reference images in CI only | open | #13 |
