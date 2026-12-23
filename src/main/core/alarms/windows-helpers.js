// Two optional Windows helpers, both off at first: raising the volume, and waking a sleeping PC.
// They are small PowerShell scripts in assets/windows, run with fixed arguments. The alarm never
// depends on them: if they fail, it rings anyway and the Meds page says what didn't work.
const { execFile } = require('child_process');
const path = require('path');

function runner({ platform = process.platform, scripts, exec = execFile }) {
  return (script, args, timeout = 30000) => new Promise((done, fail) => {
    if (platform !== 'win32') { fail(new Error('This only works on Windows.')); return; }
    const ps = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    exec(ps, ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(scripts, script), ...args], { timeout, windowsHide: true }, (err, out, stderr) => {
      if (err) fail(new Error(String(stderr || err.message).split('\n')[0].trim() || 'It didn’t work.'));
      else { try { done(out.trim() ? JSON.parse(out.trim().split(/\r?\n/)[0]) : null); } catch { done(null); } }
    });
  });
}

/** Raises the volume for an alarm and puts it back afterwards, also if Mind Gym was closed meanwhile. */
class Volume {
  constructor({ run, load, save }) { Object.assign(this, { run, load, save }); this.queue = Promise.resolve(); }

  #next(fn) { this.queue = this.queue.then(fn, fn); return this.queue; }

  get() { return this.run('volume.ps1', ['get']); }

  raise(cap) {
    return this.#next(async () => {
      if (this.load()) return; // already raised: the first level is the one to go back to
      const before = await this.get();
      if (!before || before.headset) return;
      this.save({ level: Math.round(before.level * 100), muted: before.muted }); // saved first, so a crash can't leave it loud
      await this.run('volume.ps1', ['raise', '-Level', String(cap)]);
    });
  }

  restore() {
    return this.#next(async () => {
      const b = this.load();
      if (!b) return;
      await this.run('volume.ps1', ['restore', '-Level', String(b.level), '-Muted', b.muted ? '1' : '0']);
      this.save(null);
    });
  }
}

const stamp = (ms) => { const d = new Date(ms); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };

/** Wakes the PC two minutes before each of the next doses. */
class Wake {
  constructor({ run, name, exe }) { Object.assign(this, { run, name, exe }); this.last = null; }

  async set(times) {
    const list = [...new Set(times.map(stamp))].slice(0, 20).join(',');
    if (list === this.last) return;
    if (list) await this.run('wake.ps1', ['set', '-Name', this.name, '-Times', list, '-Exe', this.exe]);
    else await this.clear();
    this.last = list;
  }

  async clear() { await this.run('wake.ps1', ['clear', '-Name', this.name]); this.last = ''; }

  sleep() { return this.run('wake.ps1', ['sleep', '-Name', this.name], 4 * 60 * 60 * 1000); }
}

/** What a wake test showed, honestly: only waking close to the planned minute counts. */
function wakeResult({ planned, resumed }) {
  if (resumed == null) return { ok: false, text: 'The PC never went to sleep, so this test says nothing.' };
  const late = Math.round((resumed - planned) / 1000);
  if (Math.abs(late) <= 90) return { ok: true, text: 'The PC woke up by itself.' };
  return late < 0 ? { ok: false, text: 'The PC woke up before the planned time, so something else woke it. Try again without touching it.' }
    : { ok: false, text: `The PC didn’t wake up by itself. It was asleep ${Math.round(late / 60)} min past the planned time.` };
}

module.exports = { runner, Volume, Wake, wakeResult, stamp };
