# Muster

Live classroom platform for TS Cleopatra Sea Cadets. One big screen runs a presenter-led session;
cadets join on their phones for quizzes, word clouds, polls and activities.

- Big screen (host): `/host/`
- Phones (players): `/` (or scan the QR code on the join step)
- Session builder: `/builder/` (edit, preview, check and download session files)

Read `MUSTER_BRIEF.md` for the full brief and `SESSION_FORMAT.md` for the session file format.

## Running it

```
npm install
npm run dev          # local dev server: http://localhost:5173/host/
npm run check        # checks every session file against the format
npm run build        # production build into dist/
```

Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`.

## Making a new session

Two ways, both produce a file for `sessions/`:

1. **Builder** (`/builder/`): open an existing session or start new, edit each step in a form, see it
   on a big-screen preview, and fix anything in the problem list. Work saves in the browser as you go.
   Every session you edit is kept as a draft in that browser (Sessions button lists drafts and
   built-in sessions). Drafts show in the host's list on the same computer, marked Draft, and
   "Run on big screen" opens one there. Drafts work with phones: the host sends the session to the
   game (`sessionJson`). To make one permanent, download the `.json`, put it in `sessions/` and push.
2. **Claude**: the `muster-session` skill (`.claude/skills/muster-session/SKILL.md`) tells Claude how
   to write a session: brief, timings, house style, checks. Ask Claude Code in this repo for a session
   on a topic.

`npm run check` validates every file and prints a rough length in minutes.

## No phones, no internet

Muster always runs without phones: on the start screen pick **Run without phones**. Every step works
on the big screen; quizzes and polls become hands-up, and the scoreboard is kept by hand.

The app caches itself in the browser, so once the host page has been opened online on the big screen,
it still loads with no internet. If the internet drops mid-session, the host carries on; phones catch up
when it returns. The menu (Esc) also has **Carry on without phones**.

If the host page is refreshed by accident, the start screen offers **Resume** at the same step.

## Controls (big screen)

| Action | Keys |
|---|---|
| Next | Right, Space, Page Down, Enter, clicker, swipe left, tap the right edge |
| Back | Left, Page Up, swipe right, tap the left edge |
| Presenter notes | N |
| Fullscreen | F |
| Scoreboard: add 100 to team 1 to 6 | 1 to 6 |
| Scoreboard: take 100 from team 1 to 6 | Shift + 1 to 6 |
| Menu, end session | Esc, or tap the game code chip |

On the join screen, tap a nickname twice to remove that player. On the Scam Factory wall, tap an
entry to hide it (tap again to show it).

## Scoring

- Quiz: 500 to 1000 for a correct answer, faster is more.
- Find it: +100 per R found, -50 per wrong tap, never below 0 per message.
- Team score: average of its players' scores (fair on uneven teams) plus manual points.
- One click on the manual scoreboard is 100 points, so a manual point is worth about one quiz answer.
  Change `MANUAL_POINT` in `src/session.ts` if you want a different size.

## Phones: Firebase setup

See `SETUP.md`. Until `src/firebase-config.ts` holds a config, Muster runs in no-phones mode only.

## Testing with the Firebase emulator

```
npx firebase-tools emulators:start --only auth,database --project demo-muster
VITE_EMULATOR=1 npm run dev
```

## Code map

- `src/host/`: big screen. `HostApp.tsx` (start screen, navigation, keys), `Steps.tsx` (one view per step type)
- `src/play/`: phones
- `src/session.ts`: positions within each step, scoring, word filter
- `src/live.ts`: Firebase (optional at every point)
- `database.rules.json`: Realtime Database security rules
- `src/builder/`: session builder (`fields.ts` describes the form for each step type)
- `src/validate.js`: session checks and timing estimates, shared by the builder and `npm run check`
- `scripts/check-sessions.mjs`: session validator
