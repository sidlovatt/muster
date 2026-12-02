# Muster: build brief for Claude Code

Muster is TS Cleopatra Sea Cadets' own live classroom platform. One big screen (an 84" touchscreen
running Windows or Android, or a laptop on a TV) runs a presenter-led session. Cadets join on their
phones and take part: Kahoot-style quizzes, Mentimeter-style word clouds and polls, and custom
activities such as tapping the suspicious parts of a scam message.

Owner: Sid (PO (SCC) Lovatt), GitHub `sidlovatt`. Sid runs the sessions himself.

**First deadline: Friday 4 December 2026**, for the online safety session in `sessions/online-safety.json`.

Read these first:
- `SESSION_FORMAT.md`: the session file format. This is the contract. The player must support every type in it.
- `sessions/online-safety.json`: the first real session.
- The `sea-cadets-house-style` skill (if available) for the visual design. A summary is below.

## How it works

- **Host (big screen)** at `/host`. Sid picks a session, a 4-digit game code is created, and he clicks
  through the steps. Controls: Right arrow, Space, Page Down or clicker = next. Left arrow or Page Up = back.
  Swipe left and right on touch. N toggles presenter notes. F toggles fullscreen.
- **Players (phones)** at `/` (or `/play`). Scan the QR code or type the game code, enter a nickname,
  pick a team if teams are on. Phones always follow the step the host is on. They cannot navigate.
- **Display-only steps**: phones show "Eyes on the big screen".
- **Interactive steps**: phones switch to the matching control, the big screen shows results live.
- **Offline fallback**: if Firebase can't be reached, the host still runs the whole session from the big
  screen with no phones (quiz becomes hands-up with the manual scoreboard). This must work. It is the
  safety net for Friday.

## Stack

- **Vite + TypeScript + Preact** (small and quick on an Android touchscreen browser). No UI kit.
- **Firebase Realtime Database** for live state, **Firebase Anonymous Auth** for player and host identities.
  Spark (free) plan: 100 simultaneous connections, ample for 30 cadets plus the host.
- **Hosting: GitHub Pages** via a GitHub Actions workflow. Public repo is fine; there are no secrets
  (the Firebase web config is public by design; security rules do the protecting).
- **Lucide** icons (`lucide-preact`), one set, one stroke weight.
- **QR code**: a small client-side library (e.g. `qrcode`).
- Sessions are JSON files in `sessions/`, bundled at build time and listed on the host's start screen.

Sid already has GitHub and Firebase access configured from other projects. Create a new Firebase
project called `muster` (or ask Sid which existing one to use), enable Realtime Database (region
europe-west1) and Anonymous Auth, and a new repo `sidlovatt/muster`.

## Data model (Realtime Database)

```
games/{code}
  hostUid, sessionId, createdAt, expiresAt
  state: { step: number, item: number, phase: "open" | "reveal", openedAt: serverTimestamp }
  teams/{teamId}: { name, adjust: number }          // adjust = manual +/- from the scoreboard
  players/{uid}: { nick, teamId, joinedAt, score, removed?: true }
  responses/{stepId}/{item}/{uid}: { ...answer, at: serverTimestamp }
  submissions/{stepId}/{id}: { uid, teamId, text, at, hidden?: true }
```

- `item` is the index within multi-item steps (swipe-sort items, quiz questions, chat messages); 0 otherwise.
- Security rules: only `hostUid` writes `state`, `teams`, `submissions/*/hidden` and `players/*/removed`.
  A player writes only their own `players/{uid}` (nick, teamId on join) and their own response nodes,
  and only while `state.phase == "open"` for that step and item. Validate lengths (nick 16, text 280).
- Games expire after 6 hours. Host deletes the game node when the session ends; a cleanup on host
  start removes expired games.
- Scores are computed on the host from responses and written to `players/{uid}/score` so phones
  can show "You're 4th".

## Scoring

- **Quiz**: correct answers score `round(1000 * (1 - (elapsed / limit) / 2))`, so 500 to 1000. Wrong = 0.
- **Find it**: +100 per correct tag tapped, -50 per untagged segment tapped, minimum 0 per message.
- **Team score** = average of its players' scores (so uneven teams are fair) + the team's manual `adjust`.
- **Manual scoreboard** (`scoreboard` step, mode `live`): each team shows a very large number with a
  large **-** on the left and **+** on the right. Keys: 1 to 6 adds a point to that team, Shift + 1 to 6
  removes one. Changes are written to `teams/{id}/adjust` instantly.
- **Final scoreboard**: reveals teams last to first, one per click, winner last.

## Step types: what each screen does

See `SESSION_FORMAT.md` for fields. Behaviour summary:

| Type | Big screen | Phone |
|---|---|---|
| cover, content, flip, phone, checklist | Teaching slide. Flip and phone reveal on next click | Eyes on the big screen |
| join | QR code, game code, address, live player list by team | Join form |
| timer | Large countdown, instructions | Countdown |
| word-cloud | Words grow by frequency, live | Text box, up to N words |
| poll | Live horizontal bars | Option buttons |
| find-it | Mock phone with message; live heat map on segments; reveal tag by tag with explanation | Same message, tap segments to toggle; "Done" |
| swipe-sort | Mock phone with current item; after reveal, split bar and answer with explanation | Card to swipe left or right (buttons too) |
| submit | Live wall of entries; host can hide any entry with one tap | Text box (one per team if perTeam), hint list, countdown |
| chat-reaction | Big mock phone, messages appear one per click; spike chart of red flag taps per message; flag reasons on click; votes show live split | Big red flag button; switches to vote options during a vote |
| quiz | Question, countdown, answer count; reveal: correct answer, counts per option, why; then leaderboard (top 5 players + teams) | Coloured shape buttons only (no text), then "Correct +840" or "Not this time" |
| scoreboard | Live +/- counters or final reveal | Their team's position |

Mock phone: a generic chat screen styled per `app` (colour and layout hint only, labelled with the
app name). Never use real logos. Web addresses in messages are plain text, never links.

## Design: Sea Cadets house style

Always use this. It's a display first, so everything must read from the back of a room.

- Colours only: cyan `#00AFDC` (background), navy `#0A2C5A`, yellow `#FFD100`, white `#FFFFFF`,
  body ink `#26324D`, deep sea blue `#007DA6` (small labels, sparingly). No other colours except
  the four quiz answer colours, which must be distinguishable for colour-blind players and also use
  shapes (triangle, diamond, circle, square).
- Arial throughout. Big screen sizes scale with the viewport (`clamp()`/`vw`): titles about 4vw bold
  white, card headings about 1.8vw navy, body about 1.25vw ink. Tight tracking (-0.02em) on large headings.
- White rounded cards, no borders, no shadows. Yellow circles holding navy line icons. Yellow takeaway
  banner. Navy fully-rounded message strap at the bottom of every big-screen step (from
  `settings.strap`), with the white Sea Cadets logo bottom left (`SCC_slide_background.jpg` contains
  the logo on cyan; crop or use as background).
- No emoji anywhere in the UI. No gradients, blobs, glows or accent stripes.
- Phone UI: cyan header with the game code and nickname, big touch targets (min 56px), one action per screen.
- Motion: only to show change (a new chat message sliding in, words growing, a score counting up).
  Respect `prefers-reduced-motion`.
- Before finishing any screen: remove anything decorative that doesn't help a cadet at the back of the room.

## Safeguarding

- Nicknames only. Simple word filter on nicknames and submissions. Host can remove a player.
- Submissions appear on the big screen straight away (Sid trusts his cadets); the host can hide one with a tap.
- No personal data stored. Game data deleted at the end of a session and expires after 6 hours anyway.
- Nothing is discoverable without the game code.

## Build order (Friday first)

1. **Host runs a session offline.** Load `online-safety.json`, render every step type on the big screen,
   keyboard/clicker/swipe navigation, presenter notes, manual scoreboard. Friday is now safe.
2. **Firebase + joining.** Game code, QR, join flow, teams, phones following the host.
3. **find-it, swipe-sort, quiz, chat-reaction** (the core of Friday's session).
4. **submit and word-cloud.**
5. **Deploy to GitHub Pages**, test with real phones on mobile data and on Wi-Fi.
6. **Load test**: a small script that joins 35 fake players and answers randomly, run before Friday.

Phase 2 (after Friday): a manual session builder (a form-based editor for the same JSON), a way for
Claude to author sessions (a skill that writes `SESSION_FORMAT.md`-compliant files), poll and scale
polish, images in questions, saved results.

## Done for Friday when

- [ ] The whole online safety session runs start to finish on the big screen with no internet
- [ ] 30+ phones can join with a QR code and follow along
- [ ] find-it heat map, swipe split, quiz, red flag spikes and votes work live
- [ ] Scam Factory entries appear on the wall and can be hidden
- [ ] Manual +/- scoreboard works by click, touch and keys 1 to 6 / Shift + 1 to 6
- [ ] Works in Chrome on Windows, Chrome on Android, Safari on iPhone
- [ ] Text never overflows on the big screen at 1920x1080 and 3840x2160, or on a 360px-wide phone
