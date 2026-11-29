document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('minLikes');
  const toggle = document.getElementById('toggleEnabled');
  const saveBtn = document.getElementById('save');
  const status = document.getElementById('status');
  const hiddenCountEl = document.getElementById('hiddenCount');
  let statusTimer = null;
  let autoSaveTimer = null;

  const showStatus = (text) => {
    status.textContent = text;
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      status.textContent = '';
    }, 800);
  };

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
    if (autoSaveTimer) clearTimeout(autoSaveTimer);
    const rawVal = parseInt(input.value, 10);
    const value = isNaN(rawVal) ? 0 : Math.max(0, rawVal);
    input.value = value;

    chrome.storage.sync.set({ minLikes: value }, () => {
      showStatus('Saved!');
    });
  };

  toggle.addEventListener('change', () => {
    chrome.storage.sync.set({ isEnabled: toggle.checked }, () => {
      showStatus(toggle.checked ? 'Filter enabled' : 'Filter disabled');
    });
  });

  saveBtn.addEventListener('click', saveSettings);

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      saveSettings();
    }
  });

  // Auto-save while typing / using the arrows (debounced so storage.sync
  // write quotas aren't hit), just like the toggle saves instantly.
  input.addEventListener('input', () => {
    if (autoSaveTimer) clearTimeout(autoSaveTimer);
    if (input.value === '') return;
    autoSaveTimer = setTimeout(saveSettings, 500);
  });
});
