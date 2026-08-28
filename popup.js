document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('minLikes');
  const toggle = document.getElementById('toggleEnabled');
  const saveBtn = document.getElementById('save');
  const status = document.getElementById('status');
  const hiddenCountEl = document.getElementById('hiddenCount');

  chrome.runtime.onMessage.addListener((message) => {
    if (message.action === 'countUpdated' && hiddenCountEl) {
      hiddenCountEl.textContent = message.count;
    }
  });

  const queryCurrentCount = () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0] || !tabs[0].id) {
        hiddenCountEl.textContent = '0';
        return;
      }
      chrome.tabs.sendMessage(tabs[0].id, { action: 'getFilteredCount' }, (response) => {
        if (chrome.runtime.lastError || !response) {
          hiddenCountEl.textContent = '0';
        } else {
          hiddenCountEl.textContent = response.count;
        }
      });
    });
  };

  chrome.storage.sync.get(['minLikes', 'isEnabled'], (result) => {
    if (result.minLikes !== undefined) {
      input.value = result.minLikes;
    }
    if (result.isEnabled !== undefined) {
      toggle.checked = result.isEnabled;
    }
    queryCurrentCount();
  });

  const saveSettings = () => {
    const rawVal = parseInt(input.value, 10);
    const value = isNaN(rawVal) ? 0 : Math.max(0, rawVal);
    input.value = value;

    chrome.storage.sync.set({ minLikes: value }, () => {
      status.textContent = 'Saved!';
      setTimeout(() => {
        status.textContent = '';
      }, 800);
    });
  };

  toggle.addEventListener('change', () => {
    chrome.storage.sync.set({ isEnabled: toggle.checked }, () => {
      status.textContent = toggle.checked ? 'Filter enabled' : 'Filter disabled';
      setTimeout(() => {
        status.textContent = '';
      }, 800);
    });
  });

  saveBtn.addEventListener('click', saveSettings);

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      saveSettings();
    }
  });
});