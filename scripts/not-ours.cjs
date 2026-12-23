// In development Electron warns about insecure pages, and that warning code itself stumbles over the glass
// kit's image filters. It doesn't exist in the installed app. Only this one message is left out of the checks.
module.exports = (m) => /Failed to construct 'URL': Invalid URL/.test(m.message) && /sandbox_bundle/.test(m.sourceId || '');
