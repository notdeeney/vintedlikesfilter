let minLikes = 3;
let isEnabled = true;
let filterTimeout = null;
let lastUrl = location.href;
let autoScrollLock = false;
let lastReportedCount = -1;

chrome.storage.sync.get(['minLikes', 'isEnabled'], (result) => {
  if (result.minLikes !== undefined) {
    const v = parseInt(result.minLikes, 10);
    minLikes = isNaN(v) ? 0 : v;
  }
  if (result.isEnabled !== undefined) {
    isEnabled = result.isEnabled;
  }
  filterItems();
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.minLikes !== undefined) {
    const v = parseInt(changes.minLikes.newValue, 10);
    minLikes = isNaN(v) ? 0 : v;
  }
  if (changes.isEnabled !== undefined) {
    isEnabled = changes.isEnabled.newValue;
  }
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

function notifyPopup() {
  const count = getHiddenCount();
  if (count === lastReportedCount) return;
  lastReportedCount = count;
  chrome.runtime.sendMessage({ action: 'countUpdated', count: count }, () => {
    void chrome.runtime.lastError;
  });
}

function resetAndFilter() {
  document.querySelectorAll('[data-vinted-filtered]').forEach(el => {
    el.style.display = '';
    el.removeAttribute('data-vinted-filtered');
  });
  if (isEnabled) {
    filterItems();
  } else {
    notifyPopup();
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

function filterItems() {
  if (!isEnabled) return;

  const items = getCards();
  let visibleBelowTop = 0;

  for (const card of items) {
    const likes = getLikeCount(card);
    const shouldHide = likes !== null && likes < minLikes;

    if (shouldHide) {
      if (card.style.display !== 'none') {
        card.style.display = 'none';
        card.setAttribute('data-vinted-filtered', 'true');
      }
    } else {
      if (card.getAttribute('data-vinted-filtered')) {
        card.style.display = '';
        card.removeAttribute('data-vinted-filtered');
      }
      // Count only visible cards that are on screen or below it, so the
      // auto-load also kicks in when everything below the viewport is hidden.
      if (card.getBoundingClientRect().bottom > 0) visibleBelowTop++;
    }
  }

  notifyPopup();

  if (items.length > 0 && visibleBelowTop < 4) {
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
observer.observe(document.body, {
  childList: true,
  subtree: true
});
