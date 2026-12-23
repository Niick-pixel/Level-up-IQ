# Mind Gym 2.0: Phase 0 plan

Status: **waiting for approval.** No app code has changed. Branch `rework/v2`, cut from `main` at v1.3.0 (`78bc131`).
Baseline there: 166 of 166 tests pass.

"The spec" below is the 2.0 rework brief. Section numbers (§) refer to it.

---

## 1. Decisions I need before Phase 1

| # | Question | My recommendation |
|---|---|---|
| 1 | §4.1 puts 15 tiles on Today. §2 says you stopped opening the app because Home had about 20 equal cards. | Build all 15, but switch on 7 at first: date hero, plan (with Top 3), medicine strip, brain dump, water, habits, The List. The rest are one click away. |
| 2 | §5.4 removes snooze after three uses. In a long meeting the only ways left to silence it are "Taken" and "Skip", so the design pushes you to record something false. | Keep the three snoozes. After that, offer **Quiet for 2 minutes**, unlimited, sound only, window stays. It never gives up, and you never have to lie to it. |
| 3 | §5.6 raises the Windows volume at 3 minutes. With headphones on, that can hurt your ears. | Ramp over 10 seconds, stop at a cap you choose (60 % at first), and don't raise it when the output is a headset. |
| 4 | §3 moves the code into `gym/` folders, but §1 rule 6 says to change tests only when behaviour changes. 16 test files import by path. | Allow one mechanical commit that changes import paths only, with every assertion untouched. |
| 5 | You can't try anything until Phase 8, on a machine where it replaces your real app. | Build a separate **Mind Gym Preview**: own app ID, own data folder, no auto-update. It installs beside 1.3.0 from Phase 1 on and can't touch your data. |
| 6 | Android or iPhone? | Needed before Phase 7. ntfy documents instant delivery and a Do Not Disturb override for Android only. I found no equivalent for iPhone, so I wouldn't promise it there. |

If you just say "go", I'll use the recommendations.

---

## 2. Section 2, checked

| Claim | Result |
|---|---|
| Mandatory check-in goes silent at midnight | **Confirmed.** Fired at 23:50, then 0 times in the next 10 hours. |
| Newer slot marks the older one `missed`; quiet hours silence everything | **Confirmed** by reading `reminders.js`. |
| Corrupt file reads as empty and is then overwritten | **Confirmed.** A truncated `stats.json` became `{"days":{}}`, no copy kept. |
| Reminder sound depends on the main window's page | **Confirmed.** |
| Update can restart the app near a dose | **Confirmed, and there are three paths, not one:** `maybeInstallUpdate`, a click on the "update ready" notification, and `autoInstallOnAppQuit`. All three need the block. |
| `confirmQuit` only knows about training reminders | **Confirmed.** `closeAction: 'quit'` also skips it entirely. |
| Check-in button overlaps the time chips | **Confirmed.** 3 px at 1280×820. |
| Home has about 20 cards and 10 links | **Confirmed.** 18 cards, 10 links. |
| Lens recipe refracts under our CSP | **Confirmed** in Electron 44.4.5 on Linux. Caveats in section 6. |
| `node:sqlite` works in the main process | **Confirmed.** SQLite 3.53.4 on Node 24.21, with FTS5 full-text search and accent-insensitive matching. |
| `chrono-node` reads English and Spanish | **Only partly.** See below. |
| Default branch on GitHub is the old one | **Confirmed.** A one-click change for you in the repo settings. |

### chrono-node gets some Spanish wrong, silently

| Text (written on a Tuesday, 10:00) | chrono says | Should be |
|---|---|---|
| cena mañana a las 8 **de la noche** | tomorrow **08:00** | 20:00 |
| pastilla **pasado** mañana 8am | **tomorrow** 08:00 | the day after |
| médico el 5 de enero a las 3 **y media** | 03:00 | 15:30, or ask |
| team call thu 11am **for 45 min** | also returns a second date | a duration |

These are wrong answers that look right, and they are exactly the kind that matter for a medicine. So capture gets our own layer in front: normalise the Spanish (`de la noche`, `y media`, `pasado mañana`, `mediodía`), pull out recurrence and duration, then call chrono on what's left. Anything ambiguous, such as "a las 3" with no morning or afternoon, is marked **unsure** in the preview and has to be confirmed.

---

## 3. Where I disagree, or see a gap

1. **No sign-in, no alarm.** Windows Update can restart the PC overnight. Until you sign in, no normal app runs. Sleep and PC-off have the same result. Phone backup is the only real answer, so onboarding should recommend it to anyone who adds a medicine, while keeping it off until you say yes.
2. **"Save before sound" needs one exception.** If the disk is full or the database is broken, the alarm must ring anyway and say it couldn't save. A storage error can never cause silence.
3. **"No path out of `ringing`" conflicts with "ring only the latest after days off".** I resolve it with a fourth *open* state, `unconfirmed`. It is not an answer. It stays in the window and on Meds until you fill it in. It is only used for doses overtaken by a newer one while the app wasn't running.
4. **"Every 8 hours" can't be a wall-clock time.** Fixed times follow the clock on the wall. Intervals count real elapsed hours, so a flight or a clock change can't squeeze two doses together.
5. **The alarm must not steal the keyboard.** If it takes focus while you're typing, holding `Enter` could answer it. It appears without focus. Hold-Enter works once you click it or press the alarm shortcut.
6. **Some games can still hide it.** A window can't be drawn over true *exclusive* fullscreen. The sound still plays. Borderless games are fine.
7. **Unsigned app plus PowerShell.** The installer isn't code-signed. Scheduled tasks and a volume helper can make antivirus suspicious. Both stay opt-in, and the alarm never depends on either.
8. **`life.db` is not encrypted.** It will hold medicine and mood in plain form in your Windows profile, like most desktop apps. `node:sqlite` has no encryption. BitLocker covers a stolen PC. Exports get a clear warning.
9. **This repo is public.** No real medicine names, screenshots of your data or exports go into it. Screenshots use demo data only.
10. **The Gym navigation has to exist from Phase 1**, not 7, or the app has no working menu in between. Phase 1 moves the existing pages under it unstyled. Phase 7 reorganises and restyles them.
11. **The alarm won't trigger the game auto-pause by itself.** Games pause when the window loses focus, and by point 5 the alarm doesn't take focus. It needs its own explicit pause signal.

---

## 4. File map

```
src/main/
  main.js                 start-up wiring only
  core/   windows.js  storage.js (json-file + recovery)  backup.js  updates.js  bus.js
          alarms/  engine.js (pure)  schedule.js (pure)  service.js (timers, power, watchdog)
                   window.js  volume.js  wake.js  phone.js
  life/   db.js  migrations/  plans.js  habits.js  daily.js  notes.js  maps.js  meds.js  ipc.js
  gym/    today's stats, rating, srs, session, media, reminders, providers/ …
src/renderer/
  index.html  shell.js    title bar, Life | Gym switch, routing, search
  ui/                     glass kit: lens.js, aurora.js, components, tokens.css
  life/                   today/ week/ year/ maps/ notes/ meds/ me/
  gym/                    train, games/ (all 93), chess, learn, review, stats
  alarm/  capture/        separate small windows with their own minimal preload
src/shared/               recurrence.js, capture/ (en, es), dates.js, plus what is there now
```

- `core` knows neither space. Life and Gym talk only through `core/bus.js`: `alarm:active`, `alarm:clear`, `training:minutes`.
- `test/boundaries.test.js` fails if `life` and `gym` import each other, or if `core` imports either.
- The alarm and capture windows get their own preloads with only the calls they need.
- **Data folder:** `app.setPath('userData', <appData>/Mind Gym)` runs before the single-instance lock. That also keeps `Local State`, which holds the key that decrypts your saved API keys.

### Old links

| Old | New |
|---|---|
| `#/` | Life → Today |
| `#/mix` `#/checkin` `#/marathon` `#/playlists` `#/skill/…` | `#/gym/train/…` |
| `#/games` `#/play/…` | `#/gym/games`, `#/gym/play/…` |
| `#/chess…` | `#/gym/chess…` |
| `#/keywords` `#/keyword/…` `#/map` `#/watch…` `#/learned` | `#/gym/learn/…` |
| `#/review` `#/cards` `#/stats` | `#/gym/review`, `#/gym/stats` |
| `#/settings` `#/licenses` `#/whats-new` | unchanged, shared |

Each old link is a redirect with a test. The focus map lives at `#/life/maps`, so it can't collide with the old `#/map`.

---

## 5. Data

`life.db` in the data folder. WAL mode, `synchronous=FULL`, foreign keys on. Schema version in `PRAGMA user_version`; every migration runs in a transaction after a backup.

```sql
-- Medicine
medicines      (id, name, strength, form, colour, shape, notes, stock, refill_at, status /* draft|active|paused|ended */, created_at)
med_schedules  (id, medicine_id, kind /* daily|weekdays|every_n_days|every_n_hours|cycle|as_needed */,
                rule_json, amount, instructions, valid_from, valid_to, min_gap_min)
                -- never edited in place: a change closes one row and opens another, so history keeps its meaning
dose_events    (seq INTEGER PRIMARY KEY, id UNIQUE, dose_key, medicine_id, schedule_id, due_at, due_local,
                type /* rang|snoozed|muted|taken|skipped|unconfirmed|undone */, at, taken_at, reason, source /* pc|import */)
                -- triggers refuse UPDATE and DELETE

-- Plans
plans          (id, title, start_date, start_time, duration_min, rule_json, until, annoy, goal_id, notes, deleted_at)
plan_changes   (plan_id, date, new_date, new_time, new_duration, cancelled)   -- "this one only"
plan_done      (plan_id, date, done_at)
list_items     (id, text, position, postponed, done_at, sent_to, created_at)
top_three      (date, slot, text, ref_kind, ref_id, done_at)

-- Day
metrics        (date, kind /* water|sleep_min|move_min|mood|energy */, value, updated_at)
daily_line     (date, text)
habits         (id, name, rule_json, annoy, gym_minutes, position, archived_at)
habit_log      (habit_id, date, done_at)
books          (id, title, author, pages, current_page, finished_at)   reading_log (book_id, date, pages)
counters       (id, name, started_at)                                  counter_slips (counter_id, at, note)

-- Year, maps, notes
years          (year, word, main_goal_id)      goals (id, year, title, next_action, done_at, position)
wheel          (month, area, score)
maps           (id, year, title)               map_nodes (id, map_id, parent_id, text, position, folded, link_kind, link_id)
notes          (id, title, body, pinned, daily_date, updated_at)       note_tags  note_links  notes_fts (FTS5)

settings       (key, value_json)               app_log (at, kind, detail)
```

- **Dose identity** is `schedule_id | local date | slot`, or `schedule_id | #n` for intervals. That key is what stops double alarms when the clock moves back.
- **Second copy:** each dose event is also appended to `doses.jsonl`. If the database has to be restored from yesterday, today's doses are merged back in. A restore never rewinds dose history.
- **Backups:** daily, 14 kept, made with SQLite's backup API plus copies of the Gym files. Integrity check at start-up.
- **Gym files** keep their format and names. `readJson` changes so that a damaged file is kept as `.corrupt-<date>`, the last good backup is restored, and you're told. A *missing* file is still a normal first run.
- **Upgrade test:** a fixture folder written by the real v1.3.0 code (history, ratings, cards, chess progress, playlists, keywords, settings, `secrets.bin`), opened by 2.0 and compared field by field.

---

## 6. The two hard parts

### Alarm engine
`engine.js` takes the schedules, the event list and the time, and returns what should be happening now. It holds no state of its own, so a crash loses nothing: the same inputs give the same answer. `service.js` does the rest: a precise timer to the next event, a 15-second safety check, resume/unlock/clock-change checks, the window heartbeat, and `shell.beep()` if the window or its audio dies.

| When a dose comes due… | Result |
|---|---|
| …with the app running | Rings until answered |
| …and an older one is still unanswered | One window, both shown, the old one marked late, with the "don't double up" line |
| …while the app was off, more than once | The latest rings, the earlier ones become unconfirmed |
| …in an hour skipped by daylight saving (02:30) | Rings at the first moment that exists |
| …in an hour that happens twice | Rings once |

Shutdown is never blocked: the app won't use Electron's `query-session-end` hook to delay Windows.

### Glass
- The recipe bends light correctly, and a 300×300 map takes about 20–35 ms to build, so maps are cached per size and built off the critical path.
- Pushing strength from 70 to 130 made the bend obvious but **folded the image** into flat streaks near the rim. The fix is a displacement curve limited by rim width. That is Phase 1 tuning work.
- On an empty page the lens was invisible, which confirms §6.3: the aurora isn't decoration, the glass needs it.
- Linux here renders in software, so I can judge the look but **not** 60 fps. The Preview build has a frame counter in `#/dev/glass` for that.

---

## 7. Phases

Same order as the spec, with three changes: the Preview build arrives in Phase 1, the Gym menu moves to Phase 1 (gap 10), and the capture parser is written and tested in Phase 2, before medicine drafts depend on it.

| Phase | Main proof it's done |
|---|---|
| 1 Glass + shell | `#/dev/glass`, both menus, every old link redirects, contrast test covers the brightest and darkest aurora. **Stop.** |
| 2 Storage + parser | v1.3 upgrade test, corrupt-file tests, 80+ capture sentences |
| 3 Medicine | Every §5.8 test, plus `npm run alarm:demo`. You run it on Windows. |
| 4 Today + capture | A full simulated day by keyboard |
| 5 Week + Year | Drag and keyboard give the same result; this one / following / all |
| 6 Maps, Notes, Me | Undo and accent-insensitive search |
| 7 Gym + phone | Old links again, ntfy cancel and reschedule against a test server |
| 8 Polish + release | Your Windows checklist. **Ask before merging.** |

The version stays 1.3.0 until Phase 8. Building on other branches never publishes: the workflow releases only from `main` or a `v*` tag.

---

## 8. Risks

| Risk | What I'll do |
|---|---|
| An alarm fails silently | Heartbeat, beep fallback, second journal, health panel that shows the last real sound test |
| You trust it more than it deserves | Setup says plainly what it can't do: PC off, not signed in, not home. Until you've run the Windows checklist, keep your current medicine reminder. |
| Losing data on upgrade | Pinned folder, backup before the first migration, fixture test |
| Glass is slow or hard to read | Three quality levels, auto-downgrade, contrast tests, text never directly on a lens |
| Too much nagging, so you mute everything | Today starts small, "Never stop" is medicine-only by default, warning past three others |
| ntfy limits (250 messages a day, 10 s to 3 days ahead, a burst limit of 60) | 4 messages per dose over 48 h covers about 30 doses a day; requests are queued. Self-hosting supported. |

## 9. What I can't prove from here

I work on Linux with no speakers. These need your PC: real sound, volume control, two monitors, exclusive fullscreen, the lock screen, waking from sleep, start-up with Windows, the blended title-bar buttons, how the alarm and Focus Point stack, and frame rate. The GitHub Windows runner can at least start the real app and take screenshots on Windows, so I'll add that check in Phase 1.
