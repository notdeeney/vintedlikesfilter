let minLikes = 3;

chrome.storage.sync.get(['minLikes'], (result) => {
  if (result.minLikes !== undefined) {
    minLikes = parseInt(result.minLikes, 10);
  }
  filterItems();
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.minLikes) {
    minLikes = parseInt(changes.minLikes.newValue, 10);
    document.querySelectorAll('[data-vinted-filtered]').forEach(el => {
      el.style.display = '';
      el.removeAttribute('data-vinted-filtered');
    });
    filterItems();
  }
});

function getLikeCount(card) {
  const likeBtn = card.querySelector('button[aria-label*="favourite"], button[aria-label*="favorite"], button[aria-label*="kedvenc"], button[data-testid*="favourite"], button[data-testid*="favorite"]');
  if (!likeBtn) return 0;

  const countText = likeBtn.textContent.trim();
  const parsed = parseInt(countText, 10);
  return isNaN(parsed) ? 0 : parsed;
}

function filterItems() {
  const items = document.querySelectorAll('[data-testid="grid-item"], .feed-grid__item, [class*="feed-grid__item"]');

  items.forEach(card => {
    const likes = getLikeCount(card);
    if (likes < minLikes) {
      card.style.display = 'none';
      card.setAttribute('data-vinted-filtered', 'true');
    } else {
      card.style.display = '';
      card.removeAttribute('data-vinted-filtered');
    }
  });
}

const observer = new MutationObserver(() => {
  filterItems();
});

observer.observe(document.body, {
  childList: true,
  subtree: true
});