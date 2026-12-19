// Shows how many comments MuteBot hid on the current tab, as a small badge on the icon.
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || msg.type !== 'mb-count' || !sender.tab) return;
  const n = msg.count || 0;
  const text = n === 0 ? '' : n > 999 ? '999+' : String(n);
  chrome.action.setBadgeText({ tabId: sender.tab.id, text });
  chrome.action.setBadgeBackgroundColor({ tabId: sender.tab.id, color: '#C9A227' });
  if (chrome.action.setBadgeTextColor) chrome.action.setBadgeTextColor({ tabId: sender.tab.id, color: '#0B0B0F' });
});
