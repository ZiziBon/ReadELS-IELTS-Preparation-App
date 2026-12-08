# OverIELTS

IELTS Academic progress tracker with coach Zokir. Log your Reading, Listening and Writing practice every day, see your history and weekly reports, build vocabulary, and earn XP, streaks and badges.

## Using it

Double-click **OverIELTS.exe**. Everything is saved in the `data` folder next to it:

- `data/overielts-data.json`: your logs, words, reports and settings
- `data/backups/`: one automatic copy per day (the last 14 are kept)
- `data/zokir-key.bin`: your Claude API key, encrypted (only if you add one)

Keep `OverIELTS.exe` and `data` together. To move to another computer, copy both, or use **Settings → Export backup / Import backup** (old ReadELS backups import too).

## What's inside

Each skill has the same three pages: **Daily log**, **History** and **Weekly report**.

- **Reading:** passages with question types, wrong answers, time and problems. Estimated reading band.
- **Listening:** sections by Part 1–4 with question types, wrong answers and problems. Estimated listening band.
- **Writing:** Task 1 and Task 2 with question type, topic, words, minutes, the four criterion bands (overall is worked out for you), who marked it, problems and notes.
- **Vocabulary:** word list and practice drills.
- **Home:** level, XP, streak, daily quests across all skills, habit garden and badges.

## Settings

- **Colour theme:** Garden, Sea Glass, Lavender, Desert Clay, Sakura or Graphite, plus a custom accent colour, light/dark mode and text size
- **Daily goals:** Reading passages (default 3), Listening sections (default 2), Writing tasks (default 1). Meeting any one goal keeps your streak alive; set Listening or Writing to 0 to leave it out.
- **Zokir's written reports:** optional. Paste an Anthropic API key to get written weekly reports for each skill.

## For developers

```
npm install
npm start          # run from source
npm run icons      # rebuild icons from assets/logo.svg
npm run dist       # build OverIELTS.exe (copied into this folder)
```

Files: `main.js` (window, saving, backups, Claude API), `preload.js` (bridge), `app/` (`core.js` Reading, Vocabulary, game layer and settings; `listening.js`; `writing.js`; `boot.js` startup), `assets/` (logo and icons).
