---
description: Pause the autonomous build safely so /loop /build can resume it later
---

Pause the build safely:

1. Don't start any new task. Finish the current task only if it is a few minutes from passing its checks.
2. Commit everything that passes its workspace's lint, typecheck and tests, using normal scoped Conventional Commits. Never commit failing code. Stash anything unfinished with `git stash push -u -m "wip: <task>"`.
3. Stop any dev servers or watchers you started. Leave Docker running.
4. Update `.claude/PRPs/plans/PROGRESS.md` with:
   - a "Paused" entry with the date and time
   - the current phase and the last finished task
   - the stash name, if any
   - the exact next step
5. Stop the loop, so no further wakeups fire. Reply with a 3-line summary: where it stopped, what's stashed, and what runs next.
