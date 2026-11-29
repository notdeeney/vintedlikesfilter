document.addEventListener('DOMContentLoaded', () => {
  const minInput = document.getElementById('minLikes');
  const maxInput = document.getElementById('maxLikes');
  const toggle = document.getElementById('toggleEnabled');
  const dimToggle = document.getElementById('dimMode');
  const saveBtn = document.getElementById('save');
  const status = document.getElementById('status');
  const hiddenCountEl = document.getElementById('hiddenCount');
  const counterLabel = document.getElementById('counterLabel');
  const presetButtons = document.querySelectorAll('#presets button');
  let statusTimer = null;
  let autoSaveTimer = null;

  const showStatus = (text) => {
    status.textContent = text;
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      status.textContent = '';
    }, 800);
  };

  const updateCounterLabel = () => {
    counterLabel.textContent = dimToggle.checked ? 'Faded' : 'Hidden';
  };

  const highlightPreset = () => {
    presetButtons.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.value === String(minInput.value));
    });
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

  chrome.storage.sync.get(['minLikes', 'maxLikes', 'isEnabled', 'dimMode'], (result) => {
    if (result.minLikes !== undefined) minInput.value = result.minLikes;
    if (result.maxLikes !== undefined && result.maxLikes !== null) maxInput.value = result.maxLikes;
    if (result.isEnabled !== undefined) toggle.checked = result.isEnabled;
    if (result.dimMode !== undefined) dimToggle.checked = !!result.dimMode;
    highlightPreset();
    updateCounterLabel();
    queryCurrentCount();
  });

  const readMin = () => {
    const raw = parseInt(minInput.value, 10);
    return isNaN(raw) ? 0 : Math.max(0, raw);
  };

  // Empty max field = no upper limit (stored as null).
  const readMax = () => {
    if (maxInput.value.trim() === '') return null;
    const raw = parseInt(maxInput.value, 10);
    return isNaN(raw) ? null : Math.max(0, raw);
  };

  const saveSettings = () => {
    if (autoSaveTimer) clearTimeout(autoSaveTimer);
    const minVal = readMin();
    let maxVal = readMax();
    if (maxVal !== null && maxVal < minVal) {
      maxVal = minVal; // keep the range valid instead of hiding everything
    }
    minInput.value = minVal;
    maxInput.value = maxVal === null ? '' : maxVal;
    highlightPreset();

    chrome.storage.sync.set({ minLikes: minVal, maxLikes: maxVal }, () => {
      showStatus('Saved!');
    });
  };

  const scheduleAutoSave = () => {
    if (autoSaveTimer) clearTimeout(autoSaveTimer);
    highlightPreset();
    autoSaveTimer = setTimeout(saveSettings, 600);
  };

  toggle.addEventListener('change', () => {
    chrome.storage.sync.set({ isEnabled: toggle.checked }, () => {
      showStatus(toggle.checked ? 'Filter enabled' : 'Filter disabled');
    });
  });

  dimToggle.addEventListener('change', () => {
    updateCounterLabel();
    chrome.storage.sync.set({ dimMode: dimToggle.checked }, () => {
      showStatus(dimToggle.checked ? 'Fade mode' : 'Hide mode');
    });
  });

  presetButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      minInput.value = btn.dataset.value;
      saveSettings();
    });
  });

  saveBtn.addEventListener('click', saveSettings);

  [minInput, maxInput].forEach(el => {
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveSettings();
    });
    // Auto-save while typing / using the arrows (debounced so storage.sync
    // write quotas aren't hit). An empty min field waits for input; an empty
    // max field is valid and means "no limit".
    el.addEventListener('input', () => {
      if (el === minInput && minInput.value === '') return;
      scheduleAutoSave();
    });
  });
});
