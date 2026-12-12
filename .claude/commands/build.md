---
description: Start or resume the autonomous SukatShare build from where it left off
---

Build SukatShare autonomously per CLAUDE.md and .claude/PRPs/plans/sukatshare-build-plan.md.

1. Read `.claude/PRPs/plans/PROGRESS.md` (if it doesn't exist, start at Phase 0) and the current phase's section of the plan.
2. Run `git status` and `git stash list`. If an interrupted run left work behind:
   - Commit changes in logical groups if their workspace's lint, typecheck and tests pass. Otherwise finish them first.
   - Restore a `wip:` stash named in PROGRESS.md.
3. Continue the current phase. Commit every logical change. Pass the phase gate, then move to the next phase.
4. Keep PROGRESS.md current: after each task, record what's done and the exact next step.
5. When Phase 10's handoff is written, stop the loop.
