# Windows checklist

These are the things no automated test can prove. Do them once, on your own PC. Parts A to C take about an hour, mostly waiting; do A first, because it decides whether you can trust the alarm.

**Use Forty Preview for A and B.** It installs beside your real app, with its own data, and never touches your training history. Get it from the newest green *Build Windows app* run on GitHub, on the branch `forty`: under *Artifacts*, download `Forty-Preview-Setup`. Windows will warn about an unsigned app: *More info → Run anyway*.

The Preview starts quiet on purpose. In its *Settings*, turn on *Always on* before you begin. It never starts with Windows; only the real app does, so that step is in part C.

**For every alarm test:** in *Life → Meds*, type `Test 1 mg, 1 tablet every day at …` with a time two or three minutes from now, and press *It’s right, start the alarm*. The sound gets louder after 1 minute and is on every screen, at its harshest, after 3. End an alarm by holding *Taken*. When you're finished, *End* the test medicine.

## A. The alarm rings

| # | Do this | It should |
| --- | --- | --- |
| 1 | *Meds → Will it ring? → Ring a test alarm* | Go from gentle to harsh in 10 seconds. Answer *Yes, clearly* only if you did hear it |
| 2 | Settings: closing the window *hides it in the tray*. Close the window and wait for the dose | Ring, with the alarm window on top |
| 3 | Minimize Forty and work in another program | Ring on top, and typing in the other program must not answer it |
| 4 | Start a game in **fullscreen** (first borderless, then exclusive if it has that) | Be heard over the game. In exclusive fullscreen the window may stay hidden behind the game; the sound must not |
| 5 | Lock the PC with `Win+L` one minute before | Be heard on the lock screen. The window is there when you unlock |
| 6 | Ignore it for 10 minutes | Never stop, never get quieter |
| 7 | While it rings, end *every* Forty Preview task in Task Manager, then open the app | Ring again within seconds, for the same dose |
| 8 | Start a Gym game, then let a dose come due | Pause the game. After you answer, the game goes on and lost time isn't counted |
| 9 | Snooze three times | Offer only *Quiet for 2 minutes* after that, and always come back |

## B. The awkward cases

| # | Do this | It should |
| --- | --- | --- |
| 10 | Mute Windows. Wait for a dose | Warn you 5 minutes before, and still show the window. You hear nothing: that is what *Raise the volume* is for |
| 11 | Turn on *Raise the volume*, set Windows to 5 %, use the **speakers**, ignore the alarm for 3½ minutes | Rise slowly to your limit, then go back to 5 % when you answer |
| 12 | Same with headphones | **Not** raise the volume. If it does, turn the option off and tell me the model |
| 13 | Unplug the headphones while it rings | Go on through the speakers within a few seconds |
| 14 | Two monitors: ignore an alarm for 3 minutes | Show on both. Then unplug one while it rings: it must still be on the other |
| 15 | Put the PC to sleep before a dose, wake it 10 minutes after | Ring within about 15 seconds of waking, once, even if two doses were missed. The older one is listed in Meds to fill in |
| 16 | *Meds → If the PC sleeps → test it* | Wake by itself after 2 minutes. Many laptops can't: then keep the option off and use the phone backup |
| 17 | *Meds → Phone backup → Set it up*, send the test, then lock the PC and ignore a dose | Reach the phone 5 minutes after the dose, without the medicine's name. Answer on the PC: no more messages |

## C. The upgrade from 1.3.0 (your real app)

Do this only after A went well, once the new version is released.

1. In 1.3.0, write down: your streak, how many review cards you have (Review), your chess stars, and one of your playlists.
2. Copy the folder `%APPDATA%\Mind Gym` somewhere safe. Forty also makes its own copy, but two are better than one.
3. Let it update (or run `Forty-Setup-2.1.0.exe`).
4. The tour opens and names what it found: rounds, cards, topics, chess lessons, streak. Compare with step 1.
5. Look in *Gym*: Stats, Review, Chess, your playlist. If you saved API keys, Settings still says they are saved.
6. Restart the PC and sign in. Forty starts by itself, and a dose that was ringing before the restart rings again.

**If anything is missing, stop and don't train.** Quit from the tray and keep the folder from step 2. Nothing is deleted: 2.0 keeps a copy of the 1.3 files in `backups`.

## C2. The new name (from 2.0.0 or 1.3.0)

| # | After the update to 2.1.0 | It should |
| --- | --- | --- |
| 25 | Desktop, Start menu, pinned taskbar button | Say Forty with the orange ring. Windows can show the old icon until you sign in again. A pinned button must still open the app |
| 26 | Restart the PC and sign in | Start by itself, once. *Meds → Will it ring?* says it starts with Windows |
| 27 | Windows' list of installed apps | Show Forty once, and no Mind Gym |
| 28 | Your folder `%APPDATA%\Mind Gym` | Still be there under its old name, and in use |

## D. How it feels

| # | Do this | The goal |
| --- | --- | --- |
| 18 | *Settings → Appearance → Quality → Full*. Drag the window, scroll Today, open Search | Smooth. In Preview, *Glass gallery* has a frame counter: 60 per second on a gaming PC |
| 19 | The same with *Auto* on a laptop without a separate graphics card | Usable. Auto steps down by itself when frames run slow; Settings says which level you have |
| 20 | Task Manager, with Forty in the tray for 5 minutes | Under 1 % processor |
| 21 | Open the app after a restart of the PC | Home usable in under 2 seconds. The very first start is slower |
| 22 | Windows *Contrast themes*: turn one on | Plain colours, no glass, everything readable |
| 23 | Focus Point running, Forty maximized | Focus Point's breaks still come. Only an alarm may cover one |
| 24 | `Ctrl+Shift+Space` in another program | The capture line opens, and closing it puts you back where you were |
| 25 | *Settings → Appearance*: move the pointer over the preview, drag *Clear glass* | The lines bend at the edge of the glass, and the bar changes as you drag |
| 26 | Press and hold a page in the bar, then drag along it | It swells like a drop, follows the pointer, and opens the page where you let go |
| 27 | *Customize* on Home: drag a card, pull its corner, press Done, restart Forty | The page is how you left it |
| 28 | Start a focus session, put the PC to sleep for a few minutes | The timer stands still while it sleeps |

Tell me the number and what happened for anything that doesn't match, and I'll fix it.
