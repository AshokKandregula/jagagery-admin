# impossible.md — jagagery-admin

Things an agent **cannot do** here, or **must never attempt**. Read this before
starting a task. When you hit a new one, add it here and log the event in
[`learnings.md`](learnings.md).

## Tests

- Tests never call the network or a running backend: mock `src/staffApi.ts` / `src/api.ts`.
- Never skip or loosen a test to get green.

## Code

- Sign-in, token handling and order transitions are protected unless the task names them.
- No route outside the staff sign-in gate; no destructive action without a confirmation step.
- No new dependency without the founder's decision.

## Running it

- Manual checks need a staff account in the local database; agents cannot create one (the founder does).

## Windows shell traps

- In Git Bash call `npm.cmd` / `npx.cmd`; plain `npm` is not found.
- `npx` with a quoted argument (`-t "two words"`) breaks in Git Bash: run it from PowerShell.
- `grep -P` is not supported here; use `grep -E` or the search tool.

## Protected code

- Never add the `protected-code-ok` label to a pull request, and never take a path out of `.github/protected-paths`: only the founder approves protected code. CI (`.github/protected_paths.py`) fails a PR that changes protected code or anything in `.github/` until the founder adds that label.
