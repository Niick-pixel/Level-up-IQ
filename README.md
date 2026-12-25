# Forty

<img src="assets/icon.png" width="96" alt="A ring, 40 percent lit">

*When your mind says you’re done, you’re at 40 %.* Until version 2.1 this app was called Mind Gym.

A Windows app with two sides. **Life** runs the day: plans, habits, notes, and a medicine alarm that keeps ringing until you answer it. **Gym** keeps my own thinking sharp: quick games, chess, and a big bank of topics to be curious about.

Forty is a sibling of [Focus Point](https://github.com/Niick-pixel/Focus-purpose): same themes, same kind of installer and updates, and it's built to stay out of Focus Point's way (see [Plays well with Focus Point](#plays-well-with-focus-point)).

> **Version 2.3.** What changed: [`CHANGELOG.md`](CHANGELOG.md). Why it's built this way: [`docs/DECISIONS.md`](docs/DECISIONS.md). What to try on a real PC: [`docs/WINDOWS_CHECKLIST.md`](docs/WINDOWS_CHECKLIST.md).

The two sides are kept apart: no game ever shows up in Life, and no plan or medicine in Gym. Only three things cross over: a ringing alarm, a habit that can tick itself after training (off by default), and `Ctrl+Shift+K`, which searches both.

| Keys | |
| --- | --- |
| `Ctrl+1`, `Ctrl+2` | Life, Gym |
| `Ctrl+K`, `Ctrl+Shift+K` | Search this side, search both |
| `Ctrl+Shift+Space` | Quick capture, from anywhere in Windows |

## Life

- **Home.** Where things stand: what changed this week, today, sleep, water, habits, medicine, a chart over time, this week's three, dates coming up, the Forty score, goals, projects and what you wrote on this day before.
- **Today.** Your whole day on one screen, in up to 14 tiles you can move, resize or hide: the date and what's next, medicine, the plan with a top three, *Clear your head*, water, habits and The List, then sleep, movement, reading, mood, days since, one line a day and the year.
- **Medicine.** Daily, some weekdays, every few days or hours, days on and off, or when needed. The full story is in [The medicine alarm](#the-medicine-alarm).
- **Plan.** Your week or the month, on one page. In the week you drag, resize or use the keyboard; moving a repeating plan asks which ones. The month is coloured by what was done, habits, sleep or mood, with *What affects what*, which stays silent until both sides have five days.
- **Your real calendar.** Google or Outlook events next to your plans, read-only, through the calendar's private link. Off until you add one.
- **Dates that matter.** Birthdays, trips, renewals and deadlines, with the days to go and a reminder before.
- **Days off** that don't break a habit's run, and a way to fill in a day you forgot.
- **A week you type into.** *Pickleball fri 12pm* flies to its day. Click a plan for a small panel, drag it to another hour, drag one without a time onto the clock.
- **A realistic day.** Today, Plan and the morning check-in say when a day is too full, using how long things really took you. *Make room* helps you choose what can wait, and something put off three times asks to be made smaller.
- **Habits** each have a page: best weekday, usual gaps, 20 weeks, and a smaller version for hard days that also counts.
- **Weekly review.** Five minutes: your week, what went well, what slipped, three things for next week.
- **A new year in five minutes.** From mid-December to the end of January: a look back, your word, which goals come along, and first steps. Nothing in the old year changes.
- **Projects.** The tasks, notes, map and focus time of one thing, linked to a goal if you like.
- **Focus.** A timer on one task, and planned against real time.
- **Now.** A tab at the edge of every Life page: what's next, the next dose, quick add.
- **Year.** A life wheel, up to five goals with a next step and a path of months and weeks, a heatmap, and *Copy for Claude*, which only ever contains the wheel, your word and your goals.
- **Notes.** Markdown notes with `#tags`, search and a daily note. The other side is the map: mind maps that lay themselves out and export to PNG or Markdown.
- **Me.** Trends, patterns (only after 21 days of data, and never "causes"), and backup, restore and export.
- **Quick capture** reads English and Spanish, mixed, offline: "dentista martes 4pm", "team call thu 11am for 45 min". It shows what it understood and asks when it isn't sure.
- **How much it bothers you**, chosen for each thing: quiet, nudge, nag, or never stop.

## The medicine alarm

It ends only when you answer. Everything about it is built around that:

- It runs in the main process with its own window. If a page crashes or hangs, it still rings. A watchdog checks at least every 15 seconds.
- Every step is written to disk first, so after a crash, a restart or sleep it continues where it was. Doses that came due while the PC was off are listed for you to fill in, never guessed.
- It gets louder after 1 minute and shows on every screen after 3. After three snoozes it can only be made quiet for 2 minutes at a time.
- **Its limits:** the PC has to be on and Forty running. A muted PC stays silent unless you turn on *Raise the volume* (never on headphones). *Meds → Will it ring?* shows all of this for your PC and has a real test.
- **Phone backup** sends a message through [ntfy](https://ntfy.sh/) 5, 10, 15 and 20 minutes after a dose you didn't answer. The messages say only "Time for your 08:00". They are planned up to 48 hours ahead, so they arrive even if the PC is off.

Forty reminds you. It doesn't give medical advice and never works out or changes a dose.

## Gym

- **176 game types, seeded, and all but three playable fully offline** (the picture quizzes need the internet the first time).
  - **Logic:** Sudoku (generated with a unique solution, graded by the techniques it needs, from singles to X-wings and Swordfish, with hints that explain the next step), logic grids (zebra, unique solution guaranteed), knights and knaves, Mastermind, Tower of Hanoi, syllogisms, spot the fallacy (46 fallacies), and **24 puzzles from Simon Tatham's Portable Puzzle Collection** (Solo, Keen, Towers, Unequal, Pattern, Loopy, Light Up, Bridges, Net, Tents, Range, Galaxies, Magnets, Signpost, Dominosa, Filling, Palisade, Undead, Mines, Pearl, Tracks, Unruly, Map, Mosaic). Since 2.4 also killer sudoku, star battle, nurikabe, hitori, shikaku, numberlink, battleships, yajilin, heyawake, sokoban, lights out, peg solitaire, river crossings and water jugs.
  - **Math:** mental math sprint, Countdown numbers and the 24 game (a solver proves every puzzle solvable), Fermi estimation (scored on log error), sequences, Kakuro (unique solution), probability intuition (predict, then watch it simulated), orders of magnitude, and "more dots" (number sense). Since 2.4 also 2048, magic squares, number pyramids, broken calculator, percent sprint, fraction duel, prime or not, guess the angle and make change.
  - **Language:** Countdown letters, anagrams, word ladder, Wordle-style, cryptograms (public-domain quotes), mini crosswords from the keyword bank, etymology, and remote associates (three words, one link). Since 2.4 also word search, spelling hive, letter grid, hangman, word groups, synonym sprint, sentence scramble, idioms, spot the typo and Spanish pairs.
  - **Memory:** dual n-back, digit span (forwards and backwards), Corsi blocks, card pairs, Kim's game, a memory-palace trainer, "yesterday" recall of facts from 1, 3 and 7 days ago, and Simon (with tones). Since 2.4 also names and faces, shopping list, story recall, what changed, melody memory, dark path, order the scenes and where was it.
  - **Attention and speed:** Stroop (with a colour-blind mode), Schulte tables, Flanker, Go/No-Go, reaction time (simple and choice), visual search, RSVP speed reading with comprehension questions, task switching, trail making (1 → A → 2 → B…), and Set. Since 2.4 also track the dots, odd one out, stop signal, ten seconds, rhythm tap, hue sort, double task and count the crowd.
  - **Spatial:** 3D mental rotation, 15-puzzle, Rush Hour (every puzzle's minimum move count is exact), map geography. Since 2.4 also tangram, pentominoes, block fit, jigsaw, laser mirrors, paper folding, cube nets and cross-sections.
  - **Strategy:** rated chess puzzles (Lichess database), a full game against Stockfish at your level with an optional coach (hints, take-backs, live evaluation, a move-by-move review), Reversi, Checkers (English draughts) and Mancala against a computer that searches deeper as you level up, Connect Four against minimax, and Nim with a "discover the winning rule" mode. Since 2.4 also Go on a 9×9 board, Gomoku, Hex, Dots and Boxes, Ultimate tic-tac-toe, Nine Men’s Morris, Battleship, Quarto, Backgammon and Fox and Hounds against the computer, and FreeCell and Klondike, where every deal can be won.
  - **Knowledge:** trivia (two open databases plus an offline bank), guess the Wikipedia article, chronology ("On this day" or an offline set), flags, capitals, higher or lower, and three picture quizzes: art through time (The Met and the Art Institute of Chicago), name that species (iNaturalist, Costa Rica by default) and "What am I looking at?" (NASA's Astronomy Picture of the Day). Since 2.4 also country outlines, elements, bones and organs, constellations, who invented it, currencies, world languages and landmarks.
  - **Deep thinking:** explain it back (Feynman technique), steelman the other side, first principles, and a no-AI challenge of the day. Since 2.4 also How sure are you? (are you right as often as you feel?), spot the bias, five whys, pre-mortem, thought experiments and a decision lab.
  - **Riddles and lateral thinking:** 112 riddles, 42 situation puzzles and 50 rebuses.
- **Every puzzle has a seed code** like `stroop:4:k9x2mf`. Replay it, or share it, and you get exactly the same puzzle.
- **Daily Mix that adapts.** Warm-up → logic → memory → extra rounds for your weakest skills while time allows → today's keyword (explained back) → something to think about → something to watch. It favours weaker skills, mostly skips games you played in the last 3 days, varies the keyword's domain, fits the length you set, and puts due reviews first.
- **More ways to play:** Pick a skill (three rounds), Marathon (game after game until you stop), your own playlists, Random anything, Rabbit hole.
- **Spaced repetition (FSRS).** Key facts from keyword sessions and your video summaries become review cards that come back just before you'd forget them. Grade Again / Hard / Good / Easy (each shows when the card returns); set your target recall and new cards per day.
- **Streaks that allow rest.** Days trained in a row, with rest days (1 a week by default) that don't break it. You can hide streaks.
- **Curiosity map.** Every keyword you've explored, clustered by domain and linked where topics are related, plus the frontier: unexplored topics one step from what you know.
- **Chess Academy.** 36 lessons in 6 units, from how each piece moves to tactics, openings and endgames:
  - **The pieces:** collect the stars with each piece, in the fewest moves.
  - **The rules:** capturing, check, getting out of check, checkmate, stalemate, castling, en passant, promotion.
  - **Basic checkmates:** back-rank mates, the two-rook ladder, queen + king and rook + king against a king that defends itself.
  - **Tactics** from real Lichess puzzles: hanging pieces, mate in one and two, forks, pins, skewers, discovered attacks, deflection.
  - **Openings:** principles, then the Italian, Ruy López, Queen's Gambit, London, Sicilian Najdorf and Caro-Kann, with the idea behind every move.
  - **Endgames:** promotion, king-and-pawn and rook endgames.
  - Stars and progress are saved; lessons count as training time.
- **Reminders and check-ins.** Up to six reminders a day, on the days you choose, with Forty's own sound (chime, bell, marimba or soft) and quiet hours. Each one asks for a short check-in (5 minutes by default) of quick games from different skills; any training counts, and if you already trained since the last one it doesn't bother you. **Mandatory mode** brings the window forward and keeps reminding every few minutes until it's done, with a limited number of snoozes.
- **Always on (the default since 1.2).** Forty starts with Windows (minimized on the taskbar), and closing the window minimizes it instead of quitting, so reminders always work. You can choose *Hide in the tray* or *Quit* instead. Quitting tells you which dose it would miss. The taskbar button fills toward your daily goal and shows an orange dot when a check-in is waiting; the tray tooltip and menu show today's progress and the next check-in. Quitting from the tray asks first, because it stops reminders. Downloaded updates install by themselves after 10 idle minutes.
- **Named difficulty.** Adaptive (default) or Easy / Medium / Hard / Expert, which keep levels in that band and still adjust inside it. Every game's intro shows the level's name and one-click presets.
- **Adaptive levels.** Each skill (logic, math, language, memory, attention, spatial, strategy, knowledge, deep thinking) has its own rating. New rounds aim for about 75 % success, the "hard but doable" zone. You can bias it easier or harder.
- **Thinking timer.** Hints and "show solution" stay locked for the first N seconds, so you try first.
- **Auto-pause.** If the window loses focus (a Focus Point break, a notification, Alt+Tab), the round pauses. Paused time never counts.
- **Keyword bank: 1,541 topics across 33 domains**, from entropy to the Maya numerals, from Costa Rica's abolished army to the Voynich manuscript.
  - Fuzzy search with aliases and typos, plus domain filters.
  - Random picks: fully random, within a domain, **outside my comfort zone** (favours domains you've explored least), and **rabbit hole** (follow the related-topics graph).
  - **Keyword of the day**, the same all day.
- **Keyword sessions.** Pick a keyword and go through seven steps:
  1. **Predict** what it is before reading anything.
  2. **Learn** from the Wikipedia summary, its lead image, and key facts from Wikidata.
  3. **Quiz:** 5–8 questions, some built from the summary and facts, some bonus trivia.
  4. **Puzzle tie-in:** a short related game.
  5. **Explain it back** from memory. It's checked against the summary's key ideas, and you see what you covered and missed (or, with Claude on, graded for understanding). You can also talk it through in **Socratic mode**.
  6. **Watch:** matching videos from your channels and the Internet Archive.
  7. **Remember:** key facts become review cards.

  Offline, the session still works from the keyword bank alone.
- **Add your own keywords** from Wikipedia (search, or roll a random article), and let any keyword suggest more topics from its Wikipedia links.
- **Watch and learn.** The latest videos from 36 curated channels (Veritasium, Kurzgesagt, 3Blue1Brown, PBS Space Time and more; switch any off or add your own), public-domain documentaries from the Internet Archive, and, with your own optional key, YouTube search.
  - Each keyword session suggests matching videos. Add them to your watch-later list; videos always open in your browser.
  - When you've watched one: three recall questions (the main idea, one fact, and which topic it was about). Your answers become a review card and an entry in **Things I've learned**.
- **Optional Claude features** (off by default, with your own Anthropic API key). See [Optional: Claude](#optional-claude).
- **Optional API keys** (YouTube Data API, NASA, Anthropic) are encrypted with Windows' own protection (DPAPI through Electron `safeStorage`) and never written to settings or shown again.
- **On this day**, on the Train page, when online.
- **Stats that stay on your computer.** Minutes per day (7/30/90 days), streaks, most played, personal bests, the skill radar now vs 30 days ago with each skill's trend, keywords explored over time, reviews due in the next 14 days, recall rate, videos watched, and "thinking without AI" time. Every chart has a table view and keyboard-focusable values. Export everything (cards, reviews and watch list included) to JSON or CSV.
- **Five themes:** Night, Dusk, Forest and Sand, the same as Focus Point, and Day. On top of that your own colour for each side, background, type, size, corners, spacing and order of the bar, saved as setups. Cards on both Homes, Today, Calendar, Year and Stats can be moved, resized, hidden and added. Contrast is checked by the tests, also for text over glass. The glass has three levels (Full, Balanced, Off) and picks one by itself.
- **Keyboard first.** Ctrl+K searches, Esc pauses, and every game plays without a mouse.
- **Private and offline-first.** No accounts, no telemetry. Online sources only enrich: each one can be turned off, there's a full offline mode, and everything fetched is cached so it still works without a connection.

## Optional: Claude

Forty is about thinking without AI, so AI is strictly opt-in and never does the thinking for you. Turn on *Settings → Keys and Claude* and paste your own [Anthropic API key](https://platform.claude.com/) (it's encrypted like the other keys; usage is billed to your Anthropic account). Then, in keyword sessions:

- **Grade with Claude.** Your explain-it-back answer is graded for meaning instead of word overlap: a score, what you got, what you left out, anything that's wrong, and one question to think about next. The offline word check stays one click away and takes over if Claude can't be reached.
- **Socratic mode.** A tutor that only asks questions. It's told never to give answers, and the app also drops any sentence in its reply that isn't a question, so it can't hand you one.
- **More questions by Claude** after the quiz, and **a riddle** about a related topic at the end. They're written from the topic's Wikipedia summary, checked (four distinct options, one answer, a riddle mustn't name its answer), labelled "written by Claude", and don't affect your ratings.

What is sent, and only when you press one of those buttons: the topic, its Wikipedia summary and the text you wrote for that exercise. Nothing else, and nothing in the background. Requests go from the main process to `api.anthropic.com` only, and are capped at 60 a day. The model is Claude Opus 5.5 (`claude-opus-5-5`, chosen from Anthropic's docs in September 2026) with structured JSON output. If Claude declines a request, Anthropic's server-side fallback retries it on another model. Without a key, or offline, everything else works exactly the same.

## Plays well with Focus Point

Focus Point holds its breaks while a fullscreen game or video is in front. Forty is screen time, not rest, so it makes sure it never looks fullscreen:

- It opens in a normal window.
- A maximized window normally stops at the taskbar, which is fine. With an auto-hidden taskbar, or on a monitor without one, a maximized window would cover the whole screen and Focus Point would wait. In that case Forty maximizes to one pixel short of the screen (Settings → *Keep Focus Point breaks working when maximized*, on by default).
- True fullscreen (F11) is off unless you turn it on, and Settings warns that it delays Focus Point breaks.
- Since 1.2, reminders, the tray icon and start-with-Windows are **on by default** (Forty is meant to be a daily habit, and reminders only work while it runs); one *Always on* switch turns them all off. A minimized window never looks fullscreen to Focus Point. Mandatory check-ins bring the window forward, which can interrupt a Focus Point break, so they stay a separate opt-in with a warning; quiet hours apply to every reminder.

## Online sources

| Source | Used for | License | Limits we respect |
| --- | --- | --- | --- |
| [Wikipedia](https://en.wikipedia.org/) | Summaries, images, "On this day", topic search | CC BY-SA 4.0 (credited on every summary) | Identified User-Agent, ≤ 4 requests/s |
| [Wikidata](https://www.wikidata.org/) | Key facts, dated quiz questions | CC0 | One small query at a time, cached 30 days |
| [Open Trivia DB](https://opentdb.com/) | Bonus trivia, the trivia game | CC BY-SA 4.0 | One request every 5.5 s, session tokens |
| [The Trivia API](https://the-trivia-api.com/) | The trivia game | CC BY-NC 4.0 (fine while Forty is free) | One request every 2 s |
| YouTube channel feeds | Latest videos from curated channels | YouTube Terms of Service (we only link out) | Cached 6 h; a failing feed falls back to its last copy |
| YouTube Data API (your key, optional) | Video search in the Watch step | YouTube API Services Terms | Cached 7 days, at most 20 searches a day |
| [Internet Archive](https://archive.org/) | Documentary films | Only items marked public domain, CC0, CC BY or CC BY-SA (or the Prelinger Archives) | One request every 1.5 s, cached 14 days |
| [The Met](https://www.metmuseum.org/hubs/open-access) | Art quiz | CC0 (Open Access objects only) | ≤ 2 requests/s, cached 30 days |
| [Art Institute of Chicago](https://api.artic.edu/docs/) | Art quiz | CC0 (public-domain works only) | ≤ 60 requests/min, identified with `AIC-User-Agent` |
| [iNaturalist](https://www.inaturalist.org/) | Species quiz | Per photo: CC0, CC BY or CC BY-NC only, author credited | ≤ 1 request/s, lists cached 30 days |
| [NASA APOD](https://apod.nasa.gov/) | Space quiz | Per image, credit shown | DEMO_KEY (or yours); batches cached a year; switches to the new endpoint on 2026-12-01 |
| [Lichess](https://lichess.org/) | Daily puzzle; offline puzzle pack from the CC0 database | CC0 | One request at a time, 1 min pause after a 429 |
| [ntfy](https://ntfy.sh/) (optional, off by default) | Phone backup for the medicine alarm | Apache 2.0 / GPL-2.0; you can use your own server | Only while a dose is planned; no medicine names |
| Your own calendar (optional, off by default) | Events in Plan and Today | Your data; the link stays encrypted on your PC | About once an hour, only the links you added |
| [Anthropic API](https://www.anthropic.com/) (your key, optional, off by default) | Claude grading, Socratic mode, riddles and questions | [Anthropic's terms](https://www.anthropic.com/legal) apply to what you send | Only when you press a Claude button; at most 60 requests a day |

All requests happen in the main process, only to these hosts, and are cached on disk. The pages themselves can't reach the network. The *Verify online sources* workflow checks every endpoint weekly from GitHub Actions.

**Stockfish** (GPL-3.0) is not bundled. The first time you play it, Forty downloads the unmodified official release (1.8 MB, from GitHub or its npm mirror on jsDelivr), checks it against SHA-256 fingerprints pinned in the code, and runs it in a separate Web Worker. You can remove it from the Licenses page.

The star patterns in *Constellations* come from [d3-celestial](https://github.com/ofrohn/d3-celestial) (BSD 3-Clause, © 2015 Olaf Frohn) and are part of the app.

REST Countries was planned, but its free API was switched off in September 2026. Forty ships its own country list (195 countries, capitals and flags) instead.

## Install (Windows)

Download the latest **`Forty-Setup-x.y.z.exe`** from the [Releases page](https://github.com/Niick-pixel/Level-up-IQ/releases/latest) and run it. After that, the app keeps itself up to date over the air: it checks GitHub Releases every few hours, downloads new versions in the background, tells you once with a notification, and installs them when you quit (or right away from *Restart to update* on Train or in Settings). An update never installs while an alarm rings or a dose is less than 30 minutes away. You can turn updates off in Settings.

> Windows SmartScreen may warn you because the app isn't code-signed. Click *More info → Run anyway*.

**Publishing a new version:** bump `version` in `package.json` and get it onto `main` (merge a pull request). The *Build Windows app* workflow notices that version has no release yet, builds the installer, creates the `vX.Y.Z` tag and a GitHub Release, and attaches the installer plus the `latest.yml` update manifest.

## Run from source

```bash
npm install
npm start
npm test
```

Other scripts:

| Script | What it does |
| --- | --- |
| `npm run keywords:build` | Rebuilds `assets/keywords.json` from the shards in `data/keywords/` and validates them |
| `npm run words:build` | Rebuilds the English word lists in `assets/packs/words-en.json` |
| `npm run countries:build` | Rebuilds `assets/packs/countries.json` from `data/countries.txt` |
| `npm run verify:providers` | Checks every online source live (needs internet) |
| `npm run icons` | Redraws the app and tray icons |
| `npm run dist` | Builds the Windows installer into `dist/` |
| `npm run dist:preview` | Builds *Forty Preview*, a separate app with its own data |
| `npm run alarm:demo` | Shows the real alarm window with everything squeezed into 60 seconds |
| `npm run smoke` | Opens every page and saves screenshots in `smoke/` |
| `npm run life:check`, `alarm:check` | Use Life, Gym and the alarm in the real app and check what happens |
| `npm run a11y:check`, `perf:check` | Accessibility on every page; startup time and idle use |
| `npm run play:check` | Plays every game with random clicks and keys and looks for errors |
| `npm run fit:check` | Opens every page and game at two window sizes and checks that nothing scrolls |
| `npm run upgrade:check` | Uses the released 1.3.0, then opens the same data with this version |

Set `MIND_GYM_DATA_DIR` to keep data somewhere other than `%APPDATA%/Mind Gym` while developing.

## Adding keywords

Keywords live in `data/keywords/<domain>.txt`, one per line:

```
id | Term | alias; alias | tag, tag | difficulty 1-5 | related-id, related-id | Wikipedia title (optional)
entropy | Entropy | second law of thermodynamics | thermodynamics | 3 | maxwells-demon, arrow-of-time |
```

Then run `npm run keywords:build`. The build fails on duplicate ids, duplicate Wikipedia titles, related ids that don't exist, and empty domains. Wikidata IDs aren't typed by hand: run the *Verify online sources* workflow with "Save keyword Wikidata IDs" ticked, and it resolves every title and commits the IDs.

## How it's built

| Part | File |
| --- | --- |
| App start, window, tray, updates, security policy | `src/main/main.js` |
| Shared core: settings, safe files, backups, secrets, protocol, window guard | `src/main/core/` |
| The alarm: rules (pure), dose times, service, window, phone, Windows helpers | `src/main/core/alarms/`, `src/renderer/alarm/`, `assets/windows/` |
| Life: SQLite database and its migrations, plans, habits, medicine, notes, maps, nags | `src/main/life/`, `src/renderer/life/` |
| Reading typed lines in English and Spanish; repeating rules | `src/main/life/capture.js`, `src/shared/recurrence.js` |
| Gym: stats, ratings, keywords, sessions, reviews, reminders | `src/main/gym/`, `src/renderer/gym/` |
| Online sources: base, rate limiter, one file per source | `src/main/gym/providers/` |
| Games (pure logic in `logic.js`, UI in `index.js`) and shared engines | `src/renderer/gym/games/` |
| Chess Academy: the course as data | `src/renderer/gym/academy/lessons.js` |
| Optional Claude features | `src/main/gym/ai.js` |
| Stockfish download and checks | `src/main/gym/engines.js` |
| The frame around both sides: navigation, search, routes | `src/renderer/shell.js`, `src/shared/routes.js` |
| The glass kit (`liquid/`, rules in `CLAUDE.md`), the wallpaper, quality, motion, controls | `src/renderer/ui/` |
| Cards you can arrange, and Personalization | `src/renderer/ui/board.js`, `src/renderer/ui/look.js`, `src/shared/look.js` |
| Pure helpers used on both sides of the bridge | `src/shared/` |
| Every bridge call, with argument checks | `src/preload.js`, `ipc.js` in `core`, `life` and `gym` |
| Simon Tatham's puzzles | `.github/workflows/build-tatham.yml`, `scripts/tatham-presets.cjs` |

Life's data is in `life.db`, with every dose written a second time to `doses.jsonl`. Gym's data stays in the same JSON files as 1.x. `test/boundaries.test.js` fails if Life and Gym import from each other.

The renderer is plain JavaScript modules with no framework and no bundler. Games load on demand. Pages run with `contextIsolation`, `sandbox`, no Node access, and a strict Content Security Policy. The renderer can't reach the network at all; external links open in your browser, and only for a short list of known sites.

## License

MIT. Word list from [an-array-of-english-words](https://www.npmjs.com/package/an-array-of-english-words) (MIT). Theme colours shared with Focus Point.
