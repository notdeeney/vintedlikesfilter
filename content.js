let minLikes = 3;
let filterTimeout = null;

chrome.storage.sync.get(['minLikes'], (result) => {
  if (result.minLikes !== undefined) {
    minLikes = parseInt(result.minLikes, 10);
  }
  filterItems();
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.minLikes) {
    minLikes = parseInt(changes.minLikes.newValue, 10);
    resetAndFilter();
  }
});

function resetAndFilter() {
  document.querySelectorAll('[data-vinted-filtered]').forEach(el => {
    el.style.display = '';
    el.removeAttribute('data-vinted-filtered');
  });
  filterItems();
}

function getLikeCount(card) {
  const likeBtn = card.querySelector(
    'button[data-testid*="favourite"], button[data-testid*="favorite"], button[aria-label*="favourite"], button[aria-label*="favorite"], button[aria-label*="kedvenc"]'
  );
  if (!likeBtn) return 0;

  const digits = likeBtn.textContent.replace(/\D/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

function filterItems() {
  const items = document.querySelectorAll('[data-testid="grid-item"], .feed-grid__item, [class*="feed-grid__item"]');

  for (let i = 0; i < items.length; i++) {
    const card = items[i];
    const likes = getLikeCount(card);

    if (likes < minLikes) {
      if (card.style.display !== 'none') {
        card.style.display = 'none';
        card.setAttribute('data-vinted-filtered', 'true');
      }
    } else {
      if (card.style.display === 'none') {
        card.style.display = '';
        card.removeAttribute('data-vinted-filtered');
      }
    }
  }
}

const debouncedFilter = () => {
  if (filterTimeout) clearTimeout(filterTimeout);
  filterTimeout = setTimeout(filterItems, 50);
};

const observer = new MutationObserver(debouncedFilter);

observer.observe(document.body, {
  childList: true,
  subtree: true
});