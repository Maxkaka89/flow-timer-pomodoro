document.addEventListener('DOMContentLoaded', async () => {
  const themeToggle = document.getElementById('guide-theme-toggle');

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light';
    if (themeToggle) {
      themeToggle.checked = theme === 'dark';
    }
  }

  const { uiTheme = 'light' } = await chrome.storage.sync.get({ uiTheme: 'light' });
  applyTheme(uiTheme);

  themeToggle?.addEventListener('change', async () => {
    const nextTheme = themeToggle.checked ? 'dark' : 'light';
    applyTheme(nextTheme);
    await chrome.storage.sync.set({ uiTheme: nextTheme });
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync' || !changes.uiTheme) {
      return;
    }

    applyTheme(changes.uiTheme.newValue || 'light');
  });
});
