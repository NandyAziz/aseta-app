---
description: "Summarize the current session's changes and update PROJECT_STATE.md before the session closes. Use at the end of a work session or when handing work to another agent."
agent: build
---
Review the changes made in this session and update `PROJECT_STATE.md` in place.

1. Identify every file changed in this session and group the finished work by
   feature using the existing `### Heading (YYYY-MM-DD)` style.
2. Move completed checklist items out of `📋 Next Tasks (Roadmap)` into
   `✅ Completed Features`; record newly discovered follow-ups in the roadmap
   instead of dropping them.
3. Keep the document accurate against the current code. If code and docs disagree,
   report the mismatch instead of guessing.
4. Change only `PROJECT_STATE.md` — no code, config, or other docs. Add no new
   dependencies and do not touch `package-lock.json`.
5. Finish with the list of updated sections. Do not claim the handoff is done
   until `PROJECT_STATE.md` matches the actual repository state.
