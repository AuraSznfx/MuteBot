// MuteBot background worker. No network calls. Two jobs:
// 1. Show how many comments were muted on the current tab as a badge on the icon.
// 2. Turn MuteBot on for extra sites the user adds with "Mute comments on this site".
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg && msg.type === 'mb-count' && sender.tab) {
    const n = msg.count || 0;
    const text = n === 0 ? '' : n > 999 ? '999+' : String(n);
    chrome.action.setBadgeText({ tabId: sender.tab.id, text });
    chrome.action.setBadgeBackgroundColor({ tabId: sender.tab.id, color: '#C9A227' });
    if (chrome.action.setBadgeTextColor) chrome.action.setBadgeTextColor({ tabId: sender.tab.id, color: '#0B0B0F' });
    return;
  }
  if (msg && msg.type === 'mb-add-site' && msg.origin) {
    addSite(msg.origin, msg.tabId).then(() => reply({ ok: true }), e => reply({ ok: false, error: String(e) }));
    return true; // async reply
  }
  if (msg && msg.type === 'mb-remove-site' && msg.origin) {
    const id = 'site-' + new URL(msg.origin).hostname;
    chrome.scripting.unregisterContentScripts({ ids: [id] }).catch(() => {}).then(() =>
      chrome.permissions.remove({ origins: [msg.origin + '/*'] })).then(() => reply({ ok: true }), () => reply({ ok: true }));
    return true;
  }
});

async function addSite(origin, tabId) {
  const id = 'site-' + new URL(origin).hostname;
  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: [id] }).catch(() => []);
  if (!existing.length) {
    await chrome.scripting.registerContentScripts([{
      id, matches: [origin + '/*'], js: ['content.js'], runAt: 'document_start', persistAcrossSessions: true
    }]);
  }
  if (tabId) await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] }).catch(() => {});
  const { addedSites = [] } = await chrome.storage.sync.get({ addedSites: [] });
  if (!addedSites.includes(origin)) await chrome.storage.sync.set({ addedSites: [...addedSites, origin] });
}
