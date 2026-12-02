---
name: muster-session
description: Write or edit a Muster session file (sessions/*.json) for TS Cleopatra Sea Cadets. Use when asked to make a new Muster session, lesson, quiz or activity, or to change an existing one.
---

# Writing a Muster session

A session is one JSON file in `sessions/`. `SESSION_FORMAT.md` is the contract. Read it in full
before writing, and read `sessions/online-safety.json` as the worked example of tone, pacing and notes.

## 1. Pin down the brief

Get these before writing (ask once, in one message, only for what is missing):
- Topic and the 2 or 3 things cadets should leave knowing
- Length in minutes (default 45) and age range (default cadets 10 to 18)
- Teams or individuals (default teams)
- Phones or not. Every session must still run with no phones and no internet.

## 2. Plan the timings

Rough minutes per step, use these to fit the length:
- cover + join: 3 to 4
- content slide: 2 to 4
- word-cloud or poll: 2
- find-it: 2 to 3 each
- swipe-sort: about 40 seconds per item
- quiz: about 45 seconds per question
- chat-reaction: about 25 seconds per line
- submit (team task): its timer plus 2 to 3 to judge
- scoreboard: 1
- order, pin, grid: 2 each. scale, type-answer, guess: 1 to 2 each
- qa (questions from the room): 5 to 8

Shape that works: hook, teach, practise (find-it, swipe), make (submit), second topic, quiz, final
scores, takeaways, where to get help. Put a scoreboard after the first half and a final one near the end.
Mark one step at the end "(cut this if short on time)" in its notes.

## 3. Rules for the content

- Sea Cadets voice: plain, short, sentence case, no em dashes, no emoji. British spelling.
- Titles have no full stop. Subtitles are one line.
- Notes: first line is the step name in CAPS, then what to do, then "Say:" lines.
- Realistic for cadets: staff message cadets through Stack TeamApp, never WhatsApp or text.
  Never use a real cadet's or volunteer's details, or real people from the unit.
- Mock messages imitate an app's style but never use real logos. Web addresses are plain text.
- find-it: at least 2 untagged decoy parts per message, so tapping everything scores badly.
  Each tag needs an explanation. Players get one pick per tag.
- Mix easy and hard. Include some legit messages in swipe-sort so the lesson is "check", not "panic".
- quiz: 2 or 4 options per question, never 3. True or False is fine. 15 to 20 seconds each.
- Answer timers (`seconds`, see SESSION_FORMAT.md): find-it 15 to 30 depending on length, swipe 10 per
  message, quiz 15 to 20, chat votes 20, polls 20. They only apply with phones.
- submit: `perTeam: true`, a timer, and hints. Volunteers each tap their favourite entry; every vote gives
  that team `votePoints` (default 250).
- Newer types (see SESSION_FORMAT.md and `sessions/step-types-demo.json` for one of each):
  `order` (put in order), `scale`, `pin` (tap a picture), `type-answer`, `guess` (a number),
  `qa` (questions with upvotes), `grid` (2 by 2). An open text wall is `submit` with
  `perTeam: false` and `votePoints: 0`. Use them where they teach better than a quiz, not for variety alone.
- Pictures: `image` { src, alt } on content, order, type-answer, quiz questions; required on pin.
  Files go in `public/images/`, path `images/name.jpg`, under about 300KB. Always write `alt`.
- Answer timers for newer types: order 45, scale 20, pin 20, type-answer 30, guess 30, grid 60.
- Icons are lucide icon names (lucide.dev), kebab-case.
- Safeguarding steps (help, where to report) go at the end and stay display-only.

## 4. Check and preview

Sid can also open the file in the builder (`/builder/`, Sessions, Open a .json file), tweak it, and
run it straight away as a draft with Run on big screen, phones included, before it is committed.


1. `npm run check` must print `ok`. Fix every error.
2. `npm run dev`, open `/host/`, pick the session, "Run without phones", and click through every step.
   Nothing should overflow or need scrolling.
3. If phones matter, test with "Start with phones" and a phone on the join QR code.

## 5. Ship

If you changed `SESSION_FORMAT.md` or added a field, update the player too (and the reverse).
Commit to main. Pushing deploys GitHub Pages, and the new session appears in the host's session picker.
