// The rules every JavaScript animation follows, separate from the library so they can be tested:
//   reduced motion → nothing animates, the end state is applied at once
//   window hidden  → everything running jumps to its end
//   page closed    → the same (the shell calls stopAll)
// Never await an animation before doing something that matters. The alarm doesn't use this at all.

/** @param {{ animate: Function, calm: () => boolean, hidden: () => boolean }} deps */
export function createMotion({ animate, calm, hidden }) {
  const running = new Set();

  /** Animates to `to`. `finish()` applies the end state directly when there is no motion. */
  function run(targets, options, finish = () => {}) {
    if (calm() || hidden()) { finish(); return null; }
    let a = null;
    const done = options.onComplete;
    a = animate(targets, { ...options, onComplete: (x) => { running.delete(a); done?.(x); } });
    running.add(a);
    return a;
  }

  function stopAll() {
    for (const a of [...running]) { running.delete(a); a.complete(); a.revert?.(); }
  }
  return { run, stopAll, count: () => running.size };
}
