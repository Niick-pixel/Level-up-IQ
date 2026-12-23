// How the checks end: a good run quits the way you do, so a quit that gets stuck fails the check.
// (app.exit() skips the app's own goodbyes, and on Windows it left the process hanging.)
const { app } = require('electron');

module.exports = (code) => { if (code) app.exit(code); else app.quit(); };
