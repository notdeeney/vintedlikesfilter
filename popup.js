document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('minLikes');
  const saveBtn = document.getElementById('save');
  const status = document.getElementById('status');

  chrome.storage.sync.get(['minLikes'], (result) => {
    if (result.minLikes !== undefined) {
      input.value = result.minLikes;
    }
  });

  saveBtn.addEventListener('click', () => {
    const value = parseInt(input.value, 10) || 0;
    chrome.storage.sync.set({ minLikes: value }, () => {
      status.textContent = 'Saved successfully!';
      setTimeout(() => {
        status.textContent = '';
      }, 1500);
    });
  });
});