# Muster session format (v1)

A Muster session is one JSON file in `sessions/`. It is the contract between three authors:
sessions hand-written by Claude, the future manual builder, and the Muster player itself.
Everything a session needs (slides, activities, presenter notes) lives in this one file.

## Top level

```json
{
  "format": "muster-session/1",
  "id": "online-safety",
  "title": "Staying safe online",
  "description": "Scams and people you don't know. 45 minutes, cadets 10 to 18.",
  "author": "PO (SCC) Lovatt",
  "audience": "Cadets 10-18",
  "durationMinutes": 45,
  "settings": {
    "teams": true,
    "strap": { "label": "WORRIED?", "text": "Tell any volunteer. You won't be in trouble." }
  },
  "steps": [ ... ]
}
```

- `id`: kebab-case, unique, matches the file name.
- `settings.teams`: if true, the host sets up teams on the night and players pick one when they join.
- `settings.strap`: the navy message strap shown at the bottom of every big-screen step.

## Steps

Every step has these common fields:

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Unique within the session, kebab-case |
| `type` | yes | One of the types below |
| `title` | yes | Big-screen title. Sentence case, no full stop |
| `subtitle` | no | One line under the title |
| `notes` | yes | Presenter notes. First line CAPS step name, then what to do and "Say:" lines |
| `scored` | no | If true, results add to player and team scores |

Steps are display-only or interactive. On a display-only step, phones show "Eyes on the big screen".
On an interactive step, phones switch to the matching control. The host always controls the pace.

Each interactive step moves through phases, advanced by the host with Next:
`open` (phones can answer) then `reveal` (answers shown, phones locked). Steps with several
items (`swipe-sort`, `quiz`, `chat-reaction`) run open and reveal per item.

**Answer timers (phones only).** With phones, an open item reveals by itself when every player has
answered (after 1.5s) or when its time runs out, whichever comes first. The countdown shows on the big
screen and on phones; at zero, phones lock. Set `seconds` (0 = no limit):
- `find-it`: `seconds` on the step, default 30
- `swipe-sort`: `seconds` on the step, per message, default 10
- `quiz`: `seconds` on each question, default 20
- `chat-reaction`: `seconds` on each `vote`, default 20 (flag lines have no timer)
- `poll`: `seconds` on the step, default no limit
- `order` 45, `scale` 20, `pin` 20, `type-answer` 30, `guess` 30, `grid` 60: `seconds` on the step
- `qa` has no timer: close it with Next
Without phones nothing is timed: the host clicks on as usual.

### Display-only types

**`cover`**: title slide. Fields: `tagline` (string, shown in a navy pill).

**`join`**: shows the QR code, the game code and the live player count, plus teams if enabled.
No extra fields.

**Pictures.** `content`, `order`, `type-answer` and quiz questions take an optional `image`, and `pin`
needs one: `{ "src": "images/name.jpg", "alt": "What the picture shows" }`. The picture sits beside the
content on the big screen. For a session in `sessions/`, put the file in `public/images/` and use the path
`images/name.jpg`. Keep pictures under about 300KB. The builder can also upload a picture, which it
shrinks and saves inside the session as a data URL: fine for drafts and the shared library, but move it to
`public/images/` before adding the session to `sessions/`. `alt` is required.

**`content`**: teaching slide.
```json
{ "layout": "cards" | "rows" | "grid" | "statement",
  "items": [ { "icon": "lucide-icon-name", "heading": "Rush", "body": "One short sentence." } ],
  "banner": { "lead": "Bold lead-in.", "text": "The rest of the takeaway." },
  "statement": "Only for layout statement: one big line.",
  "image": { "src": "images/name.jpg", "alt": "..." } }
```
`cards` = 3 or 4 large cards. `rows` = up to 5 full-width rows. `grid` = 2 x 3 row cards.
`statement` = one big line, optional items underneath.

**`phone`**: a big mock phone on screen showing one message. Field: `message` (see Message).
Optional `reveal`: a line shown on the next click.

**`flip`**: a card that flips on click. Fields: `front` { heading, lines[], avatar (optional, true shows a blank
profile picture) }, `back` { heading, lines[] }.

**`timer`**: a big countdown for a breakout. Fields: `seconds`, `instructions` (string[]).

**`scoreboard`**: the team scoreboard. Field: `mode`: `"live"` (big +/- counters) or `"final"`
(reveals teams last to first).

**`checklist`**: a list to work through, e.g. phones out. Fields: `items` [{ icon, heading, body }].

### Interactive types

**`word-cloud`**: Fields: `prompt`, `maxWordsPerPlayer` (default 3), `maxLength` (default 20).

**`poll`**: Fields: `question`, `options` (string[]). Big screen shows a live bar chart.

**`find-it`**: phones show a message; players tap the parts they think are suspicious.
Fields: `message` (with tagged segments, see Message), `tags` (the tag ids to find, in reveal order),
`explanations` { tagId: "why this is a warning sign" }.
Every non-blank segment and the sender are tappable and look the same on phones. Each player gets
one pick per tag (`tags.length`), so tapping everything gains nothing. Include at least 2 untagged
segments as decoys (the checker enforces this). Big screen: during open, the number done only.
After open, a heat map (how many players picked each segment), then tagged segments light up one
tag per click with its explanation. Scored: +100 per correct tag picked, -50 per untagged pick
(minimum 0). More picks than allowed scores 0.

**`swipe-sort`**: phones swipe each message left or right.
Fields: `left` { label, icon }, `right` { label, icon },
`items` [{ message, answer: "left" | "right", explanation }].
Per item: open (phones swipe), then reveal (room split + answer + explanation).

**`submit`**: players or teams type an entry. Fields: `prompt`, `perTeam` (bool),
`maxLength`, `seconds` (optional countdown), `hint` (optional string[] shown on phones).
`votePoints` (optional, default 250; 0 turns voting off).
For an **open text wall** (everyone posts their own, no judging) use `perTeam: false` and `votePoints: 0`.
Entries appear live on the big screen as an anonymous wall (Entry 1, 2, 3), so judging is fair. Each
volunteer taps their favourite: every tap is one vote and gives that entry's team `votePoints`. The same
entry can be tapped many times. Undo takes one vote off (and its points). The leading entry turns
yellow. Show teams puts the team names on the entries once voting is done. Each entry has a Hide button.

**`chat-reaction`**: a chat plays out message by message on a big mock phone.
Fields: `app`, `contact` { name, initial }, `script`: array of
- `{ "from": "them" | "you", "text": "...", "flag": "why this is a red flag" }` (flag optional)
- `{ "vote": { "question": "...", "options": ["..."], "best": 2, "why": "..." } }`

During messages, phones show one big red flag button. The big screen shows taps per message as a
spike. On a message with a `flag`, the next click shows the reason. On a `vote`, phones switch to the
options; the next click reveals the split and the best option.

**`quiz`**: Kahoot-style. Fields: `questions` [{ question, options (2 or 4, keep it even), correct (index),
why, seconds (default 20), image (optional) }]. Phones show coloured shape buttons only. Big screen shows the
question, countdown, answer counts, then the correct answer with `why`, then the leaderboard. Once every joined player has answered, the host moves on by itself after 1.5s (every timed type above; phones only).

**`order`**: put items in order. Fields: `prompt`, `items` (3 to 8, written in the correct order),
`seconds` (default 45), `image` (optional). Phones get the items shuffled (the same shuffle for everyone,
never already right) and move them with up and down arrows, then Lock in. The reveal shows the right
order and how many got each place right. Scored: 100 per item in the right place.

**`scale`**: pick a number on a scale. Fields: `question`, `min` (default 1), `max` (default 10, at most
11 choices), `minLabel`, `maxLabel` (optional end labels), `seconds` (default 20). The big screen shows
a bar per number, and the average on reveal. Not scored.

**`pin`**: tap a spot on a picture. Fields: `prompt`, `image` (required), `target` (optional
{ x, y, r }: the right spot as percent of the picture width and height, and its radius in percent of the
width), `why` (optional, shown on reveal), `seconds` (default 20). The reveal shows every pin and the
right area. Scored (needs `target`): 300 for a pin inside it.

**`type-answer`**: type a short answer. Fields: `question`, `answers` (accepted answers; capitals,
spaces and punctuation are ignored; the first is shown on reveal), `why` (optional), `seconds`
(default 30), `image` (optional). The reveal shows how many got it and the most common wrong answers.
Scored: 500 for a right answer.

**`guess`**: guess a number. Fields: `question`, `answer` (number), `unit` (optional, e.g. "metres"),
`why` (optional), `seconds` (default 30). The reveal shows the answer and the closest three.
Scored: closest 500, second 300, third 200 (ties share the place).

**`qa`**: questions from the room. Fields: `prompt`, `maxPerPlayer` (default 3), `showNames`
(default false: anonymous). Phones ask questions and upvote others. The big screen lists them by votes;
the host ticks one as answered or hides it. Words on the filter list are refused. No timer, not scored.

**`grid`**: a 2 by 2 grid. Fields: `prompt`, `items` (1 to 8), `x` { low, high } (left and right labels),
`y` { low, high } (bottom and top labels), `seconds` (default 60). Phones place each item in turn by
tapping the grid. The reveal shows the average spot for each item. Not scored.

## Message

Used by `phone`, `find-it` and `swipe-sort`.

```json
{
  "app": "sms" | "whatsapp" | "snapchat" | "instagram" | "tiktok" | "discord" | "roblox" | "fortnite" | "email" | "teamapp",
  "sender": "Royal Mail",
  "senderDetail": "+44 7700 900123",
  "time": "18:42",
  "subject": "Only for email",
  "segments": [
    { "text": "Your parcel couldn't be delivered. " },
    { "text": "Pay within 24 hours", "tag": "rush" },
    { "text": " or it goes back to the sender." }
  ]
}
```

- `app` picks a generic chat style and colour, labelled with the app name. Never real logos.
- `segments` concatenate into the message body. Untagged messages can use one segment.
- Tags used by find-it: any string. The online safety session uses `rush`, `reward`, `request`, `real-looking`.
- `senderDetail` is the small line under the sender (a number, an email address, a username).
  It can itself be tagged by giving `senderTag`.

## Rules for authors (including Claude)

- One message per step. Card bodies are one short sentence.
- Every step has presenter notes.
- No emoji in titles, cards or buttons. Use Lucide icon names.
- Messages imitate a real app's general style but never use its logo.
- Example phone numbers from the Ofcom drama range (07700 900000 to 900999).
- Web addresses in messages are display text only and are never rendered as links.
- Keep text short enough to read from the back of a room.
