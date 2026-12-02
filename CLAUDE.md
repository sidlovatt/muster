# Muster

Live classroom platform for TS Cleopatra Sea Cadets: big screen + cadets' phones.

- Start with `MUSTER_BRIEF.md` (what to build, stack, data model, Friday priorities).
- `SESSION_FORMAT.md` is the contract for session files. Keep the player and the format in step:
  if you change one, update the other.
- To write or edit a session, use the `muster-session` skill (`.claude/skills/muster-session/SKILL.md`).
- A new step field or type needs: `src/types.ts`, `SESSION_FORMAT.md`, `src/validate.js`, the player,
  and the builder form in `src/builder/fields.ts`.
- Sessions live in `sessions/`. `online-safety.json` is the first, needed Friday 4 December 2026.
- Design: Sea Cadets house style (cyan, navy, yellow, white, Arial; see the brief). No emoji in the UI.
- Writing in the UI: plain, short, sentence case, no em dashes.
- Never break offline mode: the host must always be able to run a session with no phones and no internet.
- Logo background: `assets/SCC_slide_background.jpg`.
