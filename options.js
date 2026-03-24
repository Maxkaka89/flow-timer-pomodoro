// This script handles the logic for the options page.
// It saves user settings to chrome.storage and restores them when the page is opened.

const DEFAULT_SOUNDS = [
  { name: 'Notification', path: 'sounds/notification.mp3' },
  { name: 'Bell', path: 'sounds/bell.mp3' },
  { name: 'Chime', path: 'sounds/chime.mp3' },
  { name: 'None', path: 'none' },
];

const DEFAULT_HEALTH_SETTINGS = {
  enabled: true,
  onlyDuringWork: true,
  reminders: {
    water: { enabled: true, interval: 35 },
    move: { enabled: true, interval: 45 },
    eyes: { enabled: true, interval: 25 }
  }
};

const DEFAULT_POMODORO_SETTINGS = {
  workDuration: 25,
  shortBreakDuration: 5,
  longBreakDuration: 15,
  longBreakInterval: 4
};

document.addEventListener('DOMContentLoaded', () => {
  // --- DOM Elements ---
  const workDurationInput = document.getElementById('work-duration');
  const shortBreakDurationInput = document.getElementById('short-break-duration');
  const longBreakDurationInput = document.getElementById('long-break-duration');
  const longBreakIntervalInput = document.getElementById('long-break-interval');
  const savePomodoroSettingsBtn = document.getElementById('save-pomodoro-settings-btn');
  const saveHealthSettingsBtn = document.getElementById('save-health-settings-btn');
  const resetPomodoroSettingsBtn = document.getElementById('reset-pomodoro-settings-btn');
  const resetHealthSettingsBtn = document.getElementById('reset-health-settings-btn');
  const saveStatus = document.getElementById('save-status');
  const saveToast = document.getElementById('save-toast');
  const saveToastText = document.getElementById('save-toast-text');
  const openGuideBtn = document.getElementById('open-guide-btn');

  const soundSelect = document.getElementById('sound-select');
  const playPreviewBtn = document.getElementById('play-preview-btn');
  const uploadSoundBtn = document.getElementById('upload-sound-btn');
  const soundFileInput = document.getElementById('sound-file-input');
  const customSoundNameSpan = document.getElementById('custom-sound-name');
  const removeCustomSoundBtn = document.getElementById('remove-custom-sound-btn');

  const newSiteInput = document.getElementById('new-site');
  const addSiteBtn = document.getElementById('add-site');
  const blockedSitesList = document.getElementById('blocked-sites-list');

  const whitelistSiteInput = document.getElementById('whitelist-site-input');
  const addWhitelistSiteBtn = document.getElementById('add-whitelist-site-btn');
  const whitelistedSitesList = document.getElementById('whitelisted-sites-list');
  const settingsNewTaskInput = document.getElementById('settings-new-task-input');
  const settingsTaskPriority = document.getElementById('settings-task-priority');
  const settingsTaskDueTime = document.getElementById('settings-task-due-time');
  const settingsAddTaskBtn = document.getElementById('settings-add-task-btn');
  const settingsTaskList = document.getElementById('settings-task-list');
  const settingsTaskCompletion = document.getElementById('settings-task-completion');
  const settingsTaskCount = document.getElementById('settings-task-count');
  const themeToggle = document.getElementById('theme-toggle');
  const notificationStatusText = document.getElementById('notification-status-text');
  const refreshNotificationStatusBtn = document.getElementById('refresh-notification-status-btn');
  const notificationSessionStatus = document.getElementById('notification-session-status');
  const notificationReminderStatus = document.getElementById('notification-reminder-status');
  const notificationNextStatus = document.getElementById('notification-next-status');

  const healthEnabled = document.getElementById('health-enabled');
  const healthOnlyDuringWork = document.getElementById('health-only-during-work');
  const healthWaterEnabled = document.getElementById('health-water-enabled');
  const healthWaterInterval = document.getElementById('health-water-interval');
  const healthMoveEnabled = document.getElementById('health-move-enabled');
  const healthMoveInterval = document.getElementById('health-move-interval');
  const healthEyesEnabled = document.getElementById('health-eyes-enabled');
  const healthEyesInterval = document.getElementById('health-eyes-interval');
  const healthWaterStatus = document.getElementById('health-water-status');
  const healthMoveStatus = document.getElementById('health-move-status');
  const healthEyesStatus = document.getElementById('health-eyes-status');
  const weeklyPomodoroChart = document.getElementById('weekly-pomodoro-chart');
  const weeklyHealthChart = document.getElementById('weekly-health-chart');
  const weeklyPomodoroTotal = document.getElementById('weekly-pomodoro-total');
  const weeklyHealthTotal = document.getElementById('weekly-health-total');
  const weeklyWaterSummary = document.getElementById('weekly-water-summary');
  const weeklyMoveSummary = document.getElementById('weekly-move-summary');
  const weeklyEyesSummary = document.getElementById('weekly-eyes-summary');

  // --- Functions ---

  /**
   * Shows a confirmation message for a short duration.
   */
  let saveToastTimeout = null;

  function showSaveConfirmation(message = 'Settings saved successfully', button = null) {
    saveToastText.textContent = message;
    saveToast.classList.add('is-visible');
    saveStatus.style.opacity = 1;

    if (button) {
      button.classList.remove('is-saving');
      button.classList.add('is-saved');
      const originalLabel = button.dataset.originalLabel || button.textContent;
      button.dataset.originalLabel = originalLabel;
      button.textContent = 'Saved';

      window.setTimeout(() => {
        button.classList.remove('is-saved');
        button.textContent = originalLabel;
      }, 1400);
    }

    if (saveToastTimeout) {
      clearTimeout(saveToastTimeout);
    }

    saveToastTimeout = setTimeout(() => {
      saveToast.classList.remove('is-visible');
      saveStatus.style.opacity = 0;
    }, 1800);
  }

  function markButtonSaving(button) {
    if (!button) return;
    if (!button.dataset.originalLabel) {
      button.dataset.originalLabel = button.textContent;
    }
    button.classList.remove('is-saved');
    button.classList.add('is-saving');
    button.textContent = 'Saving...';
  }

  // --- Functions ---

  /**
   * Saves the Pomodoro settings to chrome.storage.sync.
   */
  function savePomodoroSettings() {
    markButtonSaving(savePomodoroSettingsBtn);
    const pomodoroSettings = {
      workDuration: parseInt(workDurationInput.value, 10) || DEFAULT_POMODORO_SETTINGS.workDuration,
      shortBreakDuration: parseInt(shortBreakDurationInput.value, 10) || DEFAULT_POMODORO_SETTINGS.shortBreakDuration,
      longBreakDuration: parseInt(longBreakDurationInput.value, 10) || DEFAULT_POMODORO_SETTINGS.longBreakDuration,
      longBreakInterval: parseInt(longBreakIntervalInput.value, 10) || DEFAULT_POMODORO_SETTINGS.longBreakInterval,
    };

    chrome.storage.sync.set({ pomodoroSettings }, () => {
      showSaveConfirmation('Pomodoro settings saved', savePomodoroSettingsBtn);
    });
  }

  function applyPomodoroSettingsToForm(pomodoroSettings = DEFAULT_POMODORO_SETTINGS) {
    workDurationInput.value = pomodoroSettings.workDuration;
    shortBreakDurationInput.value = pomodoroSettings.shortBreakDuration;
    longBreakDurationInput.value = pomodoroSettings.longBreakDuration;
    longBreakIntervalInput.value = pomodoroSettings.longBreakInterval;
  }

  function applyHealthSettingsToForm(healthSettings = DEFAULT_HEALTH_SETTINGS) {
    healthEnabled.checked = healthSettings.enabled;
    healthOnlyDuringWork.checked = healthSettings.onlyDuringWork;
    healthWaterEnabled.checked = healthSettings.reminders.water.enabled;
    healthWaterInterval.value = healthSettings.reminders.water.interval;
    healthMoveEnabled.checked = healthSettings.reminders.move.enabled;
    healthMoveInterval.value = healthSettings.reminders.move.interval;
    healthEyesEnabled.checked = healthSettings.reminders.eyes.enabled;
    healthEyesInterval.value = healthSettings.reminders.eyes.interval;
  }

  function getHealthSettingsFromForm() {
    return {
      enabled: healthEnabled.checked,
      onlyDuringWork: healthOnlyDuringWork.checked,
      reminders: {
        water: {
          enabled: healthWaterEnabled.checked,
          interval: Math.max(1, parseInt(healthWaterInterval.value, 10) || DEFAULT_HEALTH_SETTINGS.reminders.water.interval)
        },
        move: {
          enabled: healthMoveEnabled.checked,
          interval: Math.max(1, parseInt(healthMoveInterval.value, 10) || DEFAULT_HEALTH_SETTINGS.reminders.move.interval)
        },
        eyes: {
          enabled: healthEyesEnabled.checked,
          interval: Math.max(1, parseInt(healthEyesInterval.value, 10) || DEFAULT_HEALTH_SETTINGS.reminders.eyes.interval)
        }
      }
    };
  }

  function saveHealthSettings() {
    markButtonSaving(saveHealthSettingsBtn);
    const healthSettings = getHealthSettingsFromForm();
    chrome.storage.sync.set({ healthSettings }, () => {
      chrome.runtime.sendMessage({ type: 'UPDATE_HEALTH_REMINDERS' });
      showSaveConfirmation('Wellness settings saved', saveHealthSettingsBtn);
    });
  }

  function resetPomodoroSettings() {
    applyPomodoroSettingsToForm(DEFAULT_POMODORO_SETTINGS);
    chrome.storage.sync.set({ pomodoroSettings: DEFAULT_POMODORO_SETTINGS }, () => {
      showSaveConfirmation('Pomodoro settings reset to default');
    });
  }

  function resetHealthSettings() {
    applyHealthSettingsToForm(DEFAULT_HEALTH_SETTINGS);
    chrome.storage.sync.set({ healthSettings: DEFAULT_HEALTH_SETTINGS }, () => {
      chrome.runtime.sendMessage({ type: 'UPDATE_HEALTH_REMINDERS' });
      refreshNotificationStatus();
      showSaveConfirmation('Wellness settings reset to default');
    });
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light';
  }

  function formatMinutesUntil(timestamp) {
    if (!timestamp) {
      return 'Not scheduled';
    }

    const minutes = Math.max(0, Math.ceil((timestamp - Date.now()) / 60000));
    if (minutes <= 1) {
      return 'In about 1 min';
    }

    return `In about ${minutes} min`;
  }

  function refreshNotificationStatus() {
    if (!chrome.notifications?.getPermissionLevel) {
      notificationStatusText.textContent = 'Unable to check notification permission in this browser.';
      notificationSessionStatus.textContent = 'Unavailable';
      notificationReminderStatus.textContent = 'Unavailable';
      notificationNextStatus.textContent = 'Unavailable';
      return;
    }

    chrome.notifications.getPermissionLevel((level) => {
      chrome.storage.sync.get({
        sessionState: 'IDLE',
        healthSettings: DEFAULT_HEALTH_SETTINGS
      }, (res) => {
        const healthSettings = res.healthSettings || DEFAULT_HEALTH_SETTINGS;
        const isWorkSession = res.sessionState === 'WORK';
        const enabledReminders = Object.entries(healthSettings.reminders || {})
          .filter(([, config]) => config?.enabled)
          .map(([type]) => type);

        notificationSessionStatus.textContent = isWorkSession ? 'WORK is active' : `${res.sessionState} right now`;

        chrome.alarms.getAll((alarms) => {
          const healthAlarms = alarms
            .filter((alarm) => alarm.name.startsWith('health_reminder_'))
            .sort((a, b) => (a.scheduledTime || 0) - (b.scheduledTime || 0));
          const nextAlarm = healthAlarms[0];

          if (level === 'granted') {
            if (!healthSettings.enabled) {
              notificationStatusText.textContent = 'Notifications are allowed, but wellness reminders are turned off.';
            } else if (healthSettings.onlyDuringWork && !isWorkSession) {
              notificationStatusText.textContent = 'Notifications are allowed. Auto reminders are paused until a WORK session starts.';
            } else if (healthAlarms.length === 0) {
              notificationStatusText.textContent = 'Notifications are allowed, but no reminder is armed yet. Save wellness settings or start a WORK session.';
            } else {
              notificationStatusText.textContent = 'Notifications are allowed and wellness reminders are armed.';
            }
          } else {
            notificationStatusText.textContent = 'Notifications look blocked. Re-enable Google Chrome notifications in browser or system settings, then test again.';
          }

          if (!healthSettings.enabled) {
            notificationReminderStatus.textContent = 'Turned off';
          } else if (enabledReminders.length === 0) {
            notificationReminderStatus.textContent = 'No reminder selected';
          } else if (healthSettings.onlyDuringWork && !isWorkSession) {
            notificationReminderStatus.textContent = 'Waiting for WORK';
          } else if (healthAlarms.length > 0) {
            notificationReminderStatus.textContent = `${healthAlarms.length} reminders armed`;
          } else {
            notificationReminderStatus.textContent = 'Not armed yet';
          }

          notificationNextStatus.textContent = nextAlarm
            ? `${nextAlarm.name.replace('health_reminder_', '')} • ${formatMinutesUntil(nextAlarm.scheduledTime)}`
            : 'Not scheduled';
        });
      });

    });
  }

  function saveThemeSettings() {
    const uiTheme = themeToggle.checked ? 'dark' : 'light';
    chrome.storage.sync.set({ uiTheme }, () => {
      applyTheme(uiTheme);
      showSaveConfirmation(`Theme switched to ${uiTheme}`);
    });
  }

  /**
   * Restores all options from chrome.storage.sync and populates the input fields.
   */
  function restoreOptions() {
    chrome.storage.sync.get({
      pomodoroSettings: DEFAULT_POMODORO_SETTINGS,
      selectedSound: DEFAULT_SOUNDS[0].path,
      customSoundName: null,
      blockedSites: [],
      whitelistedSites: [],
      healthSettings: DEFAULT_HEALTH_SETTINGS,
      healthLog: {},
      pomodoroHistory: {},
      tasks: [],
      uiTheme: 'light'
    }, (res) => {
      // Restore Pomodoro settings
      applyPomodoroSettingsToForm(res.pomodoroSettings);

      // Restore Sound settings
      populateSoundList(res.customSoundName, res.selectedSound);
      updateCustomSoundUI(res.customSoundName);

      // Restore Blocked and Whitelisted sites
      renderSiteList(res.blockedSites, blockedSitesList, 'blockedSites');
      renderSiteList(res.whitelistedSites, whitelistedSitesList, 'whitelistedSites');
      renderSettingsTaskList(res.tasks);
      themeToggle.checked = res.uiTheme === 'dark';
      applyTheme(res.uiTheme);
      refreshNotificationStatus();

      applyHealthSettingsToForm(res.healthSettings);
      renderHealthStatus(res.healthLog);
      renderWeeklyInsights(res.pomodoroHistory, res.healthLog);
    });

  }

  function renderSettingsTaskList(tasks) {
    settingsTaskList.innerHTML = '';
    renderSettingsTaskSummary(tasks);

    if (!tasks || tasks.length === 0) {
      const li = document.createElement('li');
      li.textContent = 'No tasks yet.';
      li.style.justifyContent = 'center';
      li.style.color = '#6c757d';
      settingsTaskList.appendChild(li);
      return;
    }

    tasks.forEach((task) => {
      const normalizedTask = normalizeTask(task);
      const li = document.createElement('li');

      const left = document.createElement('div');
      left.style.display = 'flex';
      left.style.alignItems = 'flex-start';
      left.style.gap = '10px';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = !!normalizedTask.completed;
      checkbox.addEventListener('change', async () => {
        const { tasks: currentTasks = [] } = await chrome.storage.sync.get('tasks');
        const nextTasks = currentTasks.map((item) =>
          normalizeTask(item).id === normalizedTask.id ? { ...normalizeTask(item), completed: !normalizeTask(item).completed } : normalizeTask(item)
        );
        await chrome.storage.sync.set({ tasks: nextTasks });
      });

      const taskCopy = document.createElement('div');
      taskCopy.className = 'settings-task-copy';
      if (normalizedTask.completed) {
        taskCopy.classList.add('is-completed');
      }

      const text = document.createElement('span');
      text.textContent = normalizedTask.text;

      const meta = document.createElement('div');
      meta.className = 'settings-task-meta';
      meta.innerHTML = `
        <span class="task-priority ${normalizedTask.priority}">${getTaskPriorityLabel(normalizedTask.priority)}</span>
        <span>${normalizedTask.dueTime ? `Due ${normalizedTask.dueTime}` : 'No due time'}</span>
        <span>${normalizedTask.dayKey}</span>
        ${isTaskOverdue(normalizedTask) ? '<span class="task-overdue-badge">Overdue</span>' : ''}
      `;

      taskCopy.appendChild(text);
      taskCopy.appendChild(meta);
      left.appendChild(checkbox);
      left.appendChild(taskCopy);

      const removeButton = document.createElement('button');
      removeButton.type = 'button';
      removeButton.className = 'icon-only-btn list-icon-btn';
      removeButton.title = 'Remove task';
      removeButton.setAttribute('aria-label', 'Remove task');
      removeButton.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>`;
      removeButton.addEventListener('click', async () => {
        const { tasks: currentTasks = [] } = await chrome.storage.sync.get('tasks');
        await chrome.storage.sync.set({ tasks: currentTasks.filter((item) => normalizeTask(item).id !== normalizedTask.id) });
      });

      li.appendChild(left);
      li.appendChild(removeButton);
      settingsTaskList.appendChild(li);
    });
  }

  async function handleAddSettingsTask() {
    const text = settingsNewTaskInput.value.trim();
    if (!text) {
      return;
    }

    const { tasks = [] } = await chrome.storage.sync.get('tasks');
    const newTask = {
      id: Date.now(),
      text,
      completed: false,
      priority: settingsTaskPriority.value || 'medium',
      dueTime: settingsTaskDueTime.value || '',
      dayKey: getTodayKey(),
      overdueNotifiedAt: null
    };
    await chrome.storage.sync.set({ tasks: [...tasks, newTask] });
    settingsNewTaskInput.value = '';
    settingsTaskDueTime.value = '';
    settingsTaskPriority.value = 'medium';
  }

  function normalizeTask(task = {}) {
    return {
      id: task.id || Date.now(),
      text: task.text || '',
      completed: !!task.completed,
      priority: task.priority || 'medium',
      dueTime: task.dueTime || '',
      dayKey: task.dayKey || getTodayKey(),
      overdueNotifiedAt: task.overdueNotifiedAt || null
    };
  }

  function getTodayTasks(tasks = []) {
    return tasks.map(normalizeTask).filter((task) => task.dayKey === getTodayKey());
  }

  function getTaskPriorityLabel(priority) {
    if (priority === 'high') return 'High';
    if (priority === 'low') return 'Low';
    return 'Medium';
  }

  function getTaskDueTimestamp(task) {
    if (!task?.dueTime) {
      return null;
    }

    const [year, month, day] = task.dayKey.split('-').map(Number);
    const [hours, minutes] = task.dueTime.split(':').map(Number);
    if ([year, month, day, hours, minutes].some((value) => Number.isNaN(value))) {
      return null;
    }

    return new Date(year, month - 1, day, hours, minutes, 0, 0).getTime();
  }

  function isTaskOverdue(task) {
    const dueTimestamp = getTaskDueTimestamp(task);
    return !!dueTimestamp && !task.completed && dueTimestamp < Date.now();
  }

  function renderSettingsTaskSummary(tasks = []) {
    const todayTasks = getTodayTasks(tasks);
    const total = todayTasks.length;
    const completed = todayTasks.filter((task) => task.completed).length;
    const active = total - completed;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

    settingsTaskCompletion.textContent = `${percent}% completed today`;
    settingsTaskCount.textContent = `${active} active tasks`;
  }

  function normalizeHealthEntry(entry) {
    if (!entry || typeof entry !== 'object') {
      return { sent: 0, done: 0, skipped: 0 };
    }

    if ('sent' in entry || 'done' in entry || 'skipped' in entry) {
      return {
        sent: entry.sent || 0,
        done: entry.done || 0,
        skipped: entry.skipped || 0
      };
    }

    return {
      sent: Number(entry) || 0,
      done: Number(entry) || 0,
      skipped: 0
    };
  }

  function renderHealthStatus(healthLog = {}) {
    const today = getTodayKey();
    const todayLog = healthLog[today] || {};

    const water = normalizeHealthEntry(todayLog.water);
    const move = normalizeHealthEntry(todayLog.move);
    const eyes = normalizeHealthEntry(todayLog.eyes);

    healthWaterStatus.textContent = `${water.done} done • ${water.skipped} skipped`;
    healthMoveStatus.textContent = `${move.done} done • ${move.skipped} skipped`;
    healthEyesStatus.textContent = `${eyes.done} done • ${eyes.skipped} skipped`;
  }

  function getTodayKey() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function getRecentDayKeys(days = 7) {
    const keys = [];
    for (let index = days - 1; index >= 0; index -= 1) {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - index);
      const key = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0')
      ].join('-');
      keys.push(key);
    }
    return keys;
  }

  function formatDayLabel(key) {
    const [, month, day] = key.split('-');
    return `${day}/${month}`;
  }

  function renderWeeklyChart(container, items, maxValue, valueSuffix = '') {
    if (!container) return;

    container.innerHTML = items.map((item) => {
      const height = maxValue > 0 ? Math.max(12, Math.round((item.value / maxValue) * 100)) : 12;
      return `
        <div class="weekly-bar-item">
          <div class="weekly-bar-track">
            <div class="weekly-bar-fill" style="height:${height}%"></div>
          </div>
          <strong>${item.value}${valueSuffix}</strong>
          <span>${item.label}</span>
        </div>
      `;
    }).join('');
  }

  function renderWeeklyInsights(pomodoroHistory = {}, healthLog = {}) {
    const dayKeys = getRecentDayKeys(7);
    const pomodoroItems = dayKeys.map((key) => ({
      key,
      label: formatDayLabel(key),
      value: pomodoroHistory[key] || 0
    }));

    const healthItems = dayKeys.map((key) => {
      const dayEntry = healthLog[key] || {};
      const water = normalizeHealthEntry(dayEntry.water);
      const move = normalizeHealthEntry(dayEntry.move);
      const eyes = normalizeHealthEntry(dayEntry.eyes);
      return {
        key,
        label: formatDayLabel(key),
        value: water.done + move.done + eyes.done
      };
    });

    const pomodoroTotal = pomodoroItems.reduce((sum, item) => sum + item.value, 0);
    const healthTotal = healthItems.reduce((sum, item) => sum + item.value, 0);
    const healthSummary = dayKeys.reduce((acc, key) => {
      const dayEntry = healthLog[key] || {};
      const water = normalizeHealthEntry(dayEntry.water);
      const move = normalizeHealthEntry(dayEntry.move);
      const eyes = normalizeHealthEntry(dayEntry.eyes);
      acc.water += water.done;
      acc.move += move.done;
      acc.eyes += eyes.done;
      return acc;
    }, { water: 0, move: 0, eyes: 0 });

    weeklyPomodoroTotal.textContent = `${pomodoroTotal} this week`;
    weeklyHealthTotal.textContent = `${healthTotal} done this week`;
    weeklyWaterSummary.textContent = `${healthSummary.water} done`;
    weeklyMoveSummary.textContent = `${healthSummary.move} done`;
    weeklyEyesSummary.textContent = `${healthSummary.eyes} done`;

    renderWeeklyChart(weeklyPomodoroChart, pomodoroItems, Math.max(1, ...pomodoroItems.map((item) => item.value)));
    renderWeeklyChart(weeklyHealthChart, healthItems, Math.max(1, ...healthItems.map((item) => item.value)));
  }

  /**
   * Populates the sound dropdown with default and custom sounds.
   * @param {string|null} customSoundName - The name of the uploaded custom sound.
   * @param {string} selectedValue - The currently selected sound path.
   */
  function populateSoundList(customSoundName, selectedValue) {
    soundSelect.innerHTML = '';
    DEFAULT_SOUNDS.forEach(sound => {
      const option = document.createElement('option');
      option.value = sound.path;
      option.textContent = sound.name;
      soundSelect.appendChild(option);
    });

    if (customSoundName) {
      const customOption = document.createElement('option');
      customOption.value = 'custom';
      customOption.textContent = 'Custom Sound';
      soundSelect.appendChild(customOption);
    }

    soundSelect.value = selectedValue;
  }

  /**
   * Updates the UI for the custom sound section based on whether a custom sound is present.
   * @param {string|null} name - The name of the custom sound file.
   */
  function updateCustomSoundUI(name) {
    if (name) {
      customSoundNameSpan.textContent = name;
      removeCustomSoundBtn.classList.remove('hidden');
    } else {
      customSoundNameSpan.textContent = 'No custom sound uploaded.';
      removeCustomSoundBtn.classList.add('hidden');
    }
  }

  /**
   * Handles the file upload process for custom sounds.
   */
  function handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const soundDataUrl = e.target.result;
      // Save sound data to local storage (can be large)
      chrome.storage.local.set({ customSoundData: soundDataUrl }, () => {
        // Save metadata to sync storage
        chrome.storage.sync.set({
          customSoundName: file.name,
          selectedSound: 'custom'
        }, () => {
          restoreOptions(); // Refresh the entire options UI
          showSaveConfirmation();
        });
      });
    };
    reader.readAsDataURL(file);
  }

  /**
   * Removes the custom sound from storage and updates the UI.
   */
  function handleRemoveCustomSound() {
    chrome.storage.local.remove('customSoundData');
    chrome.storage.sync.remove('customSoundName');
    // Revert to the default sound
    chrome.storage.sync.set({ selectedSound: DEFAULT_SOUNDS[0].path }, () => {
      restoreOptions();
      showSaveConfirmation();
    });
  }

  /**
   * Normalizes a URL or domain string into a clean hostname.
   * @param {string} input - The user's input.
   * @returns {string|null} The normalized hostname or null if invalid.
   */
  function normalizeDomain(input) {
    let url = input.trim();
    if (!url) return null;

    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = 'https://' + url;
    }

    try {
      const urlObject = new URL(url);
      return urlObject.hostname.replace(/^www\./, '');
    } catch (error) {
      return null;
    }
  }

  /**
   * Renders a list of sites (blocked or whitelisted) into a given UL element.
   * @param {string[]} sites - The array of site domains.
   * @param {HTMLElement} listElement - The <ul> element to populate.
   * @param {string} storageKey - The key in chrome.storage ('blockedSites' or 'whitelistedSites').
   */
  function renderSiteList(sites, listElement, storageKey) {
    listElement.innerHTML = '';
    if (!sites || sites.length === 0) {
      const li = document.createElement('li');
      li.textContent = 'No sites added yet.';
      li.style.justifyContent = 'center';
      li.style.color = '#6c757d';
      listElement.appendChild(li);
      return;
    }

    sites.forEach(site => {
      const li = document.createElement('li');
      li.textContent = site;

      const removeButton = document.createElement('button');
      removeButton.type = 'button';
      removeButton.className = 'icon-only-btn list-icon-btn';
      removeButton.title = 'Remove';
      removeButton.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>`;
      
      removeButton.addEventListener('click', async () => {
        const { [storageKey]: currentSites = [] } = await chrome.storage.sync.get(storageKey);
        const updatedSites = currentSites.filter(s => s !== site);
        await chrome.storage.sync.set({ [storageKey]: updatedSites });
        chrome.runtime.sendMessage({ type: 'UPDATE_RULES' });
      });

      li.appendChild(removeButton);
      listElement.appendChild(li);
    });
  }

  /**
   * Handles adding a site to a given list (blocked or whitelisted).
   * @param {HTMLInputElement} inputElement - The input field for the new site.
   * @param {string} storageKey - The key in chrome.storage.
   */
  async function handleAddSite(inputElement, storageKey) {
    const normalizedSite = normalizeDomain(inputElement.value);
    if (normalizedSite) {
      const { [storageKey]: currentSites = [] } = await chrome.storage.sync.get(storageKey);
      if (!currentSites.includes(normalizedSite)) {
        const newSites = [...currentSites, normalizedSite];
        await chrome.storage.sync.set({ [storageKey]: newSites });
        chrome.runtime.sendMessage({ type: 'UPDATE_RULES' });
      }
      inputElement.value = '';
    } else {
      inputElement.style.borderColor = 'red';
      setTimeout(() => { inputElement.style.borderColor = ''; }, 2000);
    }
  }

  // --- Event Listeners ---
  restoreOptions(); // Restore settings when the page loads

  savePomodoroSettingsBtn.addEventListener('click', savePomodoroSettings);
  saveHealthSettingsBtn.addEventListener('click', saveHealthSettings);
  resetPomodoroSettingsBtn.addEventListener('click', resetPomodoroSettings);
  resetHealthSettingsBtn.addEventListener('click', resetHealthSettings);
  openGuideBtn.addEventListener('click', () => {
    window.open(chrome.runtime.getURL('guide.html'), '_blank');
  });
  themeToggle.addEventListener('change', saveThemeSettings);

  // Save sound setting on change
  soundSelect.addEventListener('change', () => {
    chrome.storage.sync.set({ selectedSound: soundSelect.value }, showSaveConfirmation);
  });

  // Sound preview
  playPreviewBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'PLAY_SOUND_PREVIEW', src: soundSelect.value });
  });

  // Custom sound upload
  uploadSoundBtn.addEventListener('click', () => soundFileInput.click());
  soundFileInput.addEventListener('change', handleFileUpload);
  removeCustomSoundBtn.addEventListener('click', handleRemoveCustomSound);

  // Site list management
  addSiteBtn.addEventListener('click', () => handleAddSite(newSiteInput, 'blockedSites'));
  newSiteInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleAddSite(newSiteInput, 'blockedSites');
  });

  addWhitelistSiteBtn.addEventListener('click', () => handleAddSite(whitelistSiteInput, 'whitelistedSites'));
  whitelistSiteInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleAddSite(whitelistSiteInput, 'whitelistedSites');
  });

  settingsAddTaskBtn.addEventListener('click', handleAddSettingsTask);
  settingsNewTaskInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleAddSettingsTask();
  });
  refreshNotificationStatusBtn.addEventListener('click', refreshNotificationStatus);

  // Listen for storage changes to keep the UI in sync with other parts of the extension (like the popup)
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;

    if (changes.blockedSites) {
      renderSiteList(changes.blockedSites.newValue || [], blockedSitesList, 'blockedSites');
    }

    if (changes.whitelistedSites) {
      renderSiteList(changes.whitelistedSites.newValue || [], whitelistedSitesList, 'whitelistedSites');
    }

    if (changes.healthLog) {
      renderHealthStatus(changes.healthLog.newValue || {});
      chrome.storage.sync.get({ pomodoroHistory: {} }, (res) => {
        renderWeeklyInsights(res.pomodoroHistory, changes.healthLog.newValue || {});
      });
    }

    if (changes.healthSettings || changes.sessionState) {
      refreshNotificationStatus();
    }

    if (changes.pomodoroHistory) {
      chrome.storage.sync.get({ healthLog: {} }, (res) => {
        renderWeeklyInsights(changes.pomodoroHistory.newValue || {}, res.healthLog || {});
      });
    }

    if (changes.tasks) {
      renderSettingsTaskList(changes.tasks.newValue || []);
    }

    if (changes.uiTheme) {
      const nextTheme = changes.uiTheme.newValue || 'light';
      themeToggle.checked = nextTheme === 'dark';
      applyTheme(nextTheme);
    }
  });
});
