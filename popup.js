document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('minLikes');
  const toggle = document.getElementById('toggleEnabled');
  const saveBtn = document.getElementById('save');
  const status = document.getElementById('status');
  const hiddenCountEl = document.getElementById('hiddenCount');

  chrome.storage.sync.get(['minLikes', 'isEnabled'], (result) => {
    if (result.minLikes !== undefined) {
      input.value = result.minLikes;
    }
    if (result.isEnabled !== undefined) {
      toggle.checked = result.isEnabled;
    }
  });

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0] && tabs[0].id) {
      chrome.tabs.sendMessage(tabs[0].id, { action: 'getFilteredCount' }, (response) => {
        if (chrome.runtime.lastError || !response) {
          hiddenCountEl.textContent = '0';
        } else {
          hiddenCountEl.textContent = response.count;
        }
      });
    }
  });

  toggle.addEventListener('change', () => {
    chrome.storage.sync.set({ isEnabled: toggle.checked }, () => {
      status.textContent = toggle.checked ? 'Filter enabled' : 'Filter disabled';
      setTimeout(() => { status.textContent = ''; }, 1200);
    });
  });

  saveBtn.addEventListener('click', () => {
    const value = parseInt(input.value, 10) || 0;
    chrome.storage.sync.set({ minLikes: value }, () => {
      status.textContent = 'Saved successfully!';
      setTimeout(() => { status.textContent = ''; }, 1200);
    });
  });
});