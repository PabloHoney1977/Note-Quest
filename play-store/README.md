# Note Garden — Google Play listing

Everything to paste into Play Console → **Grow users → Store presence → Main store listing**.
The pictures in this folder are made by `STORE=play node scripts/shoot-screenshots.cjs` and
`node scripts/play-graphics.cjs` (both draw the real app; nothing is mocked up).

| Field | Value | Limit |
|---|---|---|
| App name | `Note Garden: Read Music Notes` | 30 (uses 29) |
| Short description | `Read the notes on the staff in a fun music game for kids. Treble & bass clef.` | 80 (uses 77) |
| App icon | `play-icon-512.png` | 512 × 512 |
| Feature graphic | `play-feature-graphic-1024x500.png` | 1024 × 500 |
| Phone screenshots | `phone-1-gameplay.png` … `phone-7-bassclef.png`, in that order | 1080 × 2160 |
| Category | **Education** · tags: Music, Educational | |
| Contact email | support@highlandmusicapps.com | |
| Website | https://highlandmusicapps.com | |
| Privacy policy | https://highlandmusicapps.com/privacy.html (already covers Note Garden on Android) | |

Tablet screenshots are optional and left out on purpose: the game is a phone-width column, so on a
tablet-shaped picture half of it is empty.

## Full description (paste as is)

```
Note Garden teaches kids to read music, and turns the practice into a game they want to play.

A note appears on the staff — tap its letter name. Get it right to build your streak, fill the confetti meter, and collect stickers. Every correct answer also helps you build your very own instrument in the Instrument Workshop: choose a guitar, violin or banjo, pick its shape, color and strings, then tap to play it!

IT TEACHES, NOT JUST TESTS
• "Every Good Boy Does Fine" and "FACE", with notes you can tap to hear
• Miss a note? The game stops, shows you why, and brings that note back a little later

FREE
• All the treble-clef notes on the staff, plus Middle C and D
• Lessons, and help after every missed note
• Endless mode with score, streak and best score
• One Timed round every day
• Sticker rewards and the Instrument Workshop
• A daily streak, with one missed day a week forgiven
• A grown-ups page with your child's progress and an optional daily reminder

NOTE GARDEN PRO (one-time purchase — no subscription)
• Bass clef, and treble + bass mixed
• Notes above and below the staff
• Sharps & flats
• Timed (60-second) and Lives games, as often as you like

Made for young musicians, piano students and their teachers. No ads. No accounts. No tracking. Purchases and links out of the app are behind a grown-ups-only question.
```

## The Pro purchase on Google Play

Product id **`note_quest_pro_unlock`** (the same as on the App Store — RevenueCat matches them up),
name **Note Garden Pro**, price **$4.99**. The control panel (`highland-app-ops`, fact sheet
`apps/note-garden.yml`) creates it once the first build is uploaded; nothing to type by hand.
