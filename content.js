let minLikes = 3;
let isEnabled = true;
let filterTimeout = null;
let lastUrl = location.href;
let autoScrollLock = false;

chrome.storage.sync.get(['minLikes', 'isEnabled'], (result) => {
  if (result.minLikes !== undefined) {
    minLikes = parseInt(result.minLikes, 10);
  }
  if (result.isEnabled !== undefined) {
    isEnabled = result.isEnabled;
  }
  filterItems();
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.minLikes !== undefined) {
    minLikes = parseInt(changes.minLikes.newValue, 10);
  }
  if (changes.isEnabled !== undefined) {
    isEnabled = changes.isEnabled.newValue;
  }
  resetAndFilter();
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getFilteredCount') {
    const count = document.querySelectorAll('[data-vinted-filtered="true"]').length;
    sendResponse({ count: count });
  }
});

function notifyPopup() {
  const count = document.querySelectorAll('[data-vinted-filtered="true"]').length;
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

function getLikeCount(card) {
  const likeBtn = card.querySelector(
    'button[data-testid*="favourite"], button[data-testid*="favorite"], ' +
    'button[aria-label*="favourite"], button[aria-label*="favorite"], ' +
    'button[aria-label*="kedvenc"], button[aria-label*="favori"], ' +
    'button[aria-label*="favorito"], button[aria-label*="ulubion"]'
  );
  if (!likeBtn) return null;

  const digits = likeBtn.textContent.replace(/\D/g, '');
  return digits ? parseInt(digits, 10) : 0;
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

  const items = document.querySelectorAll('[data-testid="grid-item"], .feed-grid__item, [class*="feed-grid__item"]');
  let visibleCount = 0;

  for (let i = 0; i < items.length; i++) {
    const card = items[i];
    const likes = getLikeCount(card);

    if (likes === null) {
      visibleCount++;
      continue;
    }

    if (likes < minLikes) {
      if (card.style.display !== 'none') {
        card.style.display = 'none';
        card.setAttribute('data-vinted-filtered', 'true');
      }
    } else {
      visibleCount++;
      if (card.style.display === 'none') {
        card.style.display = '';
        card.removeAttribute('data-vinted-filtered');
      }
    }
  }

  notifyPopup();

  if (items.length > 0 && visibleCount < 4) {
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