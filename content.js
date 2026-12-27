let minLikes = 3;
let maxLikes = null;   // null = no upper limit
let isEnabled = true;
let dimMode = false;   // false = hide (default, same as before), true = fade out
let filterTimeout = null;
let lastUrl = location.href;
let autoScrollLock = false;
let lastReportedCount = -1;
let lastMatches = -1;       // most matching cards seen so far
let cardsAtLastMatch = 0;   // total cards when that number last grew

// Stop auto-loading after this many new cards without a single new match.
const MAX_FRUITLESS_CARDS = 300;

const DIM_OPACITY = '0.2';

function toMin(v) {
  const n = parseInt(v, 10);
  return isNaN(n) ? 0 : Math.max(0, n);
}

function toMax(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = parseInt(v, 10);
  return isNaN(n) ? null : Math.max(0, n);
}

chrome.storage.sync.get(['minLikes', 'maxLikes', 'isEnabled', 'dimMode'], (result) => {
  if (result.minLikes !== undefined) minLikes = toMin(result.minLikes);
  if (result.maxLikes !== undefined) maxLikes = toMax(result.maxLikes);
  if (result.isEnabled !== undefined) isEnabled = result.isEnabled;
  if (result.dimMode !== undefined) dimMode = !!result.dimMode;
  filterItems(true);
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.minLikes !== undefined) minLikes = toMin(changes.minLikes.newValue);
  if (changes.maxLikes !== undefined) maxLikes = toMax(changes.maxLikes.newValue);
  if (changes.isEnabled !== undefined) isEnabled = changes.isEnabled.newValue;
  if (changes.dimMode !== undefined) dimMode = !!changes.dimMode.newValue;
  resetAndFilter();
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getFilteredCount') {
    sendResponse({ count: getHiddenCount() });
  }
});

function getHiddenCount() {
  return document.querySelectorAll('[data-vinted-filtered="true"]').length;
}

// Sent to the popup (live counter) and the background worker (icon badge).
function notifyPopup(force) {
  const count = getHiddenCount();
  if (!force && count === lastReportedCount) return;
  lastReportedCount = count;
  chrome.runtime.sendMessage({ action: 'countUpdated', count: count }, () => {
    void chrome.runtime.lastError;
  });
}

function unfilter(el) {
  el.style.display = '';
  el.style.opacity = '';
  el.style.transition = '';
  el.removeAttribute('data-vinted-filtered');
}

function applyFilter(el) {
  if (dimMode) {
    el.style.display = '';
    el.style.transition = 'opacity 0.2s';
    el.style.opacity = DIM_OPACITY;
  } else {
    el.style.opacity = '';
    el.style.display = 'none';
  }
  el.setAttribute('data-vinted-filtered', 'true');
}

function resetAndFilter() {
  lastMatches = -1;
  document.querySelectorAll('[data-vinted-filtered]').forEach(unfilter);
  if (isEnabled) {
    filterItems(true);
  } else {
    notifyPopup(true);
  }
}

// Returns only the outermost product cards. Vinted's hashed class names
// (e.g. "HmDNda_feed-grid__item" and "HmDNda_feed-grid__item-content") would
// otherwise match twice per card with a loose [class*=...] selector.
function getCards() {
  const primary = document.querySelectorAll('[data-testid="grid-item"]');
  if (primary.length > 0) return Array.from(primary);

  const fallback = Array.from(
    document.querySelectorAll('.feed-grid__item, [class*="feed-grid__item"]')
  ).filter(el => !/feed-grid__item-[a-z]/.test(el.className)); // drop "-content", keep "--full-row"
  return fallback.filter(el => !fallback.some(other => other !== el && other.contains(el)));
}

// Parses "27", "1 234", "1,2K", "1.2k", "3M" etc.
function parseCount(str) {
  if (!str) return null;
  const m = str.replace(/\s/g, '').match(/(\d+(?:[.,]\d+)?)([kKmM]?)/);
  if (!m) return null;
  let num = m[1];
  const suffix = m[2].toLowerCase();
  if (suffix) {
    num = parseFloat(num.replace(',', '.'));
    return Math.round(num * (suffix === 'k' ? 1000 : 1000000));
  }
  // No suffix: separators are thousand separators ("1.234" / "1,234")
  return parseInt(num.replace(/[.,]/g, ''), 10);
}

function getLikeCount(card) {
  // Seller showcase blocks ("closet promotion", full-row) hold several
  // products; judging them by the first product's likes is wrong -> keep them.
  if (/feed-grid__item--full-row/.test(card.className) ||
      card.querySelectorAll('button[data-testid$="--favourite"]').length > 1) {
    return null;
  }

  const likeBtn = card.querySelector(
    'button[data-testid$="--favourite"], ' +
    'button[data-testid*="favourite" i], button[data-testid*="favorite" i], ' +
    'button[aria-label*="favourite" i], button[aria-label*="favorite" i], ' +
    'button[aria-label*="kedvenc" i], button[aria-label*="favori" i], ' +
    'button[aria-label*="favorito" i], button[aria-label*="ulubion" i]'
  );
  if (!likeBtn) return null; // not a product card (banner, promo) -> keep visible

  const fromText = parseCount(likeBtn.textContent.trim());
  if (fromText !== null) return fromText;

  // Text is empty: Vinted shows no number for 0 likes, but double-check the
  // aria-label in case the number was moved there (e.g. "favourited by 27 users").
  const fromAria = parseCount(likeBtn.getAttribute('aria-label') || '');
  return fromAria !== null ? fromAria : 0;
}

function triggerNativeScrollLoad() {
  if (autoScrollLock) return;
  autoScrollLock = true;

  window.scrollBy(0, 2);
  setTimeout(() => {
    window.scrollBy(0, -2);
    setTimeout(() => {
      autoScrollLock = false;
    }, 600);
  }, 100);
}

function filterItems(forceNotify) {
  if (!isEnabled) return;

  const items = getCards();
  let visibleBelowTop = 0;
  let matches = 0;

  for (const card of items) {
    const likes = getLikeCount(card);
    const shouldFilter = likes !== null &&
      (likes < minLikes || (maxLikes !== null && likes > maxLikes));

    if (!shouldFilter) matches++;

    if (shouldFilter) {
      if (!card.getAttribute('data-vinted-filtered')) applyFilter(card);
      // Dimmed cards still take up space, so they count for auto-loading.
      if (dimMode && card.getBoundingClientRect().bottom > 0) visibleBelowTop++;
    } else {
      if (card.getAttribute('data-vinted-filtered')) unfilter(card);
      // Count only visible cards that are on screen or below it, so the
      // auto-load also kicks in when everything below the viewport is hidden.
      if (card.getBoundingClientRect().bottom > 0) visibleBelowTop++;
    }
  }

  notifyPopup(forceNotify === true);

  if (matches > lastMatches || items.length < cardsAtLastMatch) {
    lastMatches = matches;
    cardsAtLastMatch = items.length;
  }
  const stillWorthLoading = items.length - cardsAtLastMatch < MAX_FRUITLESS_CARDS;

  if (items.length > 0 && visibleBelowTop < 4 && stillWorthLoading) {
    triggerNativeScrollLoad();
  }
}

const debouncedFilter = () => {
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    resetAndFilter();
    return;
  }
  if (filterTimeout) clearTimeout(filterTimeout);
  filterTimeout = setTimeout(filterItems, 50);
};

const observer = new MutationObserver(debouncedFilter);
// Observe the root element so the filter survives a replaced <body>.
observer.observe(document.documentElement, {
  childList: true,
  subtree: true
});
