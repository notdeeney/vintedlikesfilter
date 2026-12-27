// Shows the number of filtered items on the toolbar icon, per tab.
// chrome.action needs no extra permission, so this adds no install warning.

chrome.action.setBadgeBackgroundColor({ color: '#007782' });
if (chrome.action.setBadgeTextColor) {
  chrome.action.setBadgeTextColor({ color: '#ffffff' });
}

function formatBadge(count) {
  if (!count) return '';
  if (count > 999) return '999+';
  return String(count);
}

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message.action !== 'countUpdated' || !sender.tab || sender.tab.id === undefined) {
    return;
  }
  chrome.action.setBadgeText({
    tabId: sender.tab.id,
    text: formatBadge(message.count)
  });
});

// Saves a value typed just before the popup was closed.
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'popup') return;
  let pending = null;
  port.onMessage.addListener((message) => {
    pending = message.pending;
  });
  port.onDisconnect.addListener(() => {
    if (pending) chrome.storage.sync.set(pending);
  });
});
