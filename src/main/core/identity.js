// Which app this is: the real Forty, or "Forty Preview", which installs beside it with its
// own data folder, never updates itself and never touches the real one's files.
//
// Until 2.1 the app was called Mind Gym. The id, the data folder, the program file (executableName
// in package.json) and the wake task keep that name: Windows' autostart entry and pinned taskbar
// buttons point at the file, and a new folder would look like lost data.
// It must be set before the single-instance lock and before anything reads a file. The folder also
// holds the key Windows uses to decrypt saved API keys, so it has to stay the same folder.
const path = require('path');

const REAL = { id: 'com.mindgym.app', name: 'Forty', folder: 'Mind Gym', preview: false };
const PREVIEW = { id: 'com.mindgym.preview', name: 'Forty Preview', folder: 'Mind Gym Preview', preview: true };

/** @param {{ mindGymChannel?: string }} pkg  the packaged package.json */
const identityOf = (pkg) => (pkg?.mindGymChannel === 'preview' ? PREVIEW : REAL);

function pinIdentity(app, pkg, env = process.env) {
  const who = identityOf(pkg);
  app.setName(who.name);
  app.setAppUserModelId(who.id);
  app.setPath('userData', env.MIND_GYM_DATA_DIR || path.join(app.getPath('appData'), who.folder));
  return who;
}

/** First run of the Preview: stay quiet, because the real app already starts with Windows and reminds you. */
const PREVIEW_DEFAULTS = { launchAtLogin: false, dailyReminder: false, trayIcon: false, closeAction: 'quit', autoUpdate: false, persistNotice: false };

module.exports = { pinIdentity, identityOf, REAL, PREVIEW, PREVIEW_DEFAULTS };
