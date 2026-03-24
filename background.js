const ALARM_NAME = 'focus_mode_alarm';
const HEALTH_ALARM_PREFIX = 'health_reminder_';
const HEALTH_NOTIFICATION_PREFIX = 'health_notification_';
const TASK_OVERDUE_ALARM = 'task_overdue_alarm';
const TASK_NOTIFICATION_PREFIX = 'task_overdue_notification_';
const HEALTH_TYPES = ['water', 'move', 'eyes'];
const DEFAULT_HEALTH_SETTINGS = {
  enabled: true,
  onlyDuringWork: true,
  reminders: {
    water: { enabled: true, interval: 35 },
    move: { enabled: true, interval: 45 },
    eyes: { enabled: true, interval: 25 }
  }
};

const HEALTH_CONTENT = {
  water: {
    title: 'Hydration check',
    messages: [
      'A glass of water can help your focus feel fresher.',
      'Quick sip break. Your brain loves hydration.',
      'Water break time. Tiny reset, better flow.'
    ]
  },
  move: {
    title: 'Move for a minute',
    messages: [
      'Roll your shoulders and stand up for a moment.',
      'A short stretch can wake up your posture fast.',
      'Movement break: 60 seconds is enough to reset.'
    ]
  },
  eyes: {
    title: 'Give your eyes a break',
    messages: [
      'Look away from the screen for 20 seconds.',
      'Blink and focus on something far away for a moment.',
      'Your eyes will thank you for a quick distance check.'
    ]
  }
};

function getTodayKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createEmptyHealthDayLog() {
  return {
    water: { sent: 0, done: 0, skipped: 0 },
    move: { sent: 0, done: 0, skipped: 0 },
    eyes: { sent: 0, done: 0, skipped: 0 }
  };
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

function getTaskDueTimestamp(task) {
  if (!task?.dueTime || !task?.dayKey) {
    return null;
  }

  const [year, month, day] = task.dayKey.split('-').map(Number);
  const [hours, minutes] = task.dueTime.split(':').map(Number);
  if ([year, month, day, hours, minutes].some((value) => Number.isNaN(value))) {
    return null;
  }

  return new Date(year, month - 1, day, hours, minutes, 0, 0).getTime();
}

async function ensureTaskOverdueAlarm() {
  await chrome.alarms.clear(TASK_OVERDUE_ALARM);
  await chrome.alarms.create(TASK_OVERDUE_ALARM, {
    delayInMinutes: 1,
    periodInMinutes: 1
  });
}

async function playSelectedNotificationSound() {
  const { selectedSound } = await chrome.storage.sync.get({ selectedSound: 'sounds/notification.mp3' });

  if (selectedSound === 'custom') {
    const { customSoundData } = await chrome.storage.local.get('customSoundData');
    if (customSoundData) {
      await playSound(customSoundData);
    }
    return;
  }

  if (selectedSound && selectedSound !== 'none') {
    await playSound(selectedSound);
  }
}

async function checkOverdueTasks() {
  const { tasks = [] } = await chrome.storage.sync.get('tasks');
  const now = Date.now();
  let updated = false;
  let hasNewOverdueNotification = false;
  const nextTasks = [];

  for (const task of tasks) {
    const normalizedTask = normalizeTask(task);
    const dueTimestamp = getTaskDueTimestamp(normalizedTask);

    if (!normalizedTask.completed && dueTimestamp && dueTimestamp < now && !normalizedTask.overdueNotifiedAt) {
      await chrome.notifications.create(`${TASK_NOTIFICATION_PREFIX}${normalizedTask.id}`, {
        type: 'basic',
        iconUrl: 'images/icon128.png',
        title: 'Task is overdue',
        message: `${normalizedTask.text} was due at ${normalizedTask.dueTime}.`,
        priority: 2
      });

      hasNewOverdueNotification = true;
      updated = true;
      nextTasks.push({
        ...normalizedTask,
        overdueNotifiedAt: now
      });
      continue;
    }

    nextTasks.push(normalizedTask);
  }

  if (updated) {
    await chrome.storage.sync.set({ tasks: nextTasks });
  }

  if (hasNewOverdueNotification) {
    await playSelectedNotificationSound();
  }
}

let creating; // A promise that resolves when the offscreen document is created

async function playSound(src) {
  // Check if an offscreen document is already active.
  const offscreenUrl = chrome.runtime.getURL('offscreen.html');
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
    documentUrls: [offscreenUrl]
  });

  if (existingContexts.length > 0) {
    chrome.runtime.sendMessage({ type: 'PLAY_SOUND', src: src });
    return;
  }

  // create offscreen document
  if (creating) {
    await creating;
  } else {
    creating = chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: ['AUDIO_PLAYBACK'],
      justification: 'Playing a notification sound when the focus timer ends.',
    });
    await creating;
    creating = null; // Await and reset the promise
  }
  chrome.runtime.sendMessage({ type: 'PLAY_SOUND', src: src });
}

async function updateBlockingRules() {
  try {
    const { 
      sessionState = 'IDLE', // IDLE, WORK, BREAK
      blockedSites = [], 
      whitelistedSites = [] 
    } = await chrome.storage.sync.get(['sessionState', 'blockedSites', 'whitelistedSites']);

    // Only block sites during a WORK session
    const isFocusing = sessionState === 'WORK';

    const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
    const ruleIdsToRemove = existingRules.map(rule => rule.id);

    let rulesToAdd = [];
    if (isFocusing && Array.isArray(blockedSites) && blockedSites.length > 0) {
      rulesToAdd = blockedSites
        .filter(site => typeof site === 'string' && site.length > 0) // Ensure site is a valid string
        .map((site, index) => ({
          id: index + 1, // Rule IDs must be > 0
          priority: 1,
          action: {
            type: 'redirect',
            redirect: { extensionPath: '/blocked.html' }
          },
          condition: {
            // The urlFilter must be a valid pattern.
            // We ensure 'site' is a clean hostname from the popup/options page.
            urlFilter: `||${site}/`,
            resourceTypes: ['main_frame'],
            excludedRequestDomains: whitelistedSites
          }
        }));
    }

    // This is a crucial debugging step.
    console.log('Attempting to update rules. isFocusing:', isFocusing);
    console.log('Sites to block:', blockedSites);
    console.log('Rules to add:', JSON.stringify(rulesToAdd, null, 2));

    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: ruleIdsToRemove,
      addRules: rulesToAdd
    });

    console.log('✅ Rules updated successfully.');
  } catch (error) {
    // This will catch errors if the rules are malformed.
    console.error('❌ Failed to update blocking rules:', error);
  }
}

function normalizeHealthSettings(rawSettings = {}) {
  return {
    enabled: rawSettings.enabled ?? DEFAULT_HEALTH_SETTINGS.enabled,
    onlyDuringWork: rawSettings.onlyDuringWork ?? DEFAULT_HEALTH_SETTINGS.onlyDuringWork,
    reminders: {
      water: {
        enabled: rawSettings.reminders?.water?.enabled ?? DEFAULT_HEALTH_SETTINGS.reminders.water.enabled,
        interval: Math.max(1, Number(rawSettings.reminders?.water?.interval) || DEFAULT_HEALTH_SETTINGS.reminders.water.interval)
      },
      move: {
        enabled: rawSettings.reminders?.move?.enabled ?? DEFAULT_HEALTH_SETTINGS.reminders.move.enabled,
        interval: Math.max(1, Number(rawSettings.reminders?.move?.interval) || DEFAULT_HEALTH_SETTINGS.reminders.move.interval)
      },
      eyes: {
        enabled: rawSettings.reminders?.eyes?.enabled ?? DEFAULT_HEALTH_SETTINGS.reminders.eyes.enabled,
        interval: Math.max(1, Number(rawSettings.reminders?.eyes?.interval) || DEFAULT_HEALTH_SETTINGS.reminders.eyes.interval)
      }
    }
  };
}

async function clearHealthReminderAlarms() {
  await Promise.all(HEALTH_TYPES.map((type) => chrome.alarms.clear(`${HEALTH_ALARM_PREFIX}${type}`)));
}

async function scheduleHealthReminders() {
  const {
    healthSettings: storedHealthSettings = DEFAULT_HEALTH_SETTINGS,
    sessionState = 'IDLE'
  } = await chrome.storage.sync.get(['healthSettings', 'sessionState']);

  const healthSettings = normalizeHealthSettings(storedHealthSettings);
  await clearHealthReminderAlarms();

  if (!healthSettings.enabled) {
    return;
  }

  if (healthSettings.onlyDuringWork && sessionState !== 'WORK') {
    return;
  }

  await Promise.all(
    HEALTH_TYPES.map((type) => {
      const reminder = healthSettings.reminders[type];
      if (!reminder.enabled) {
        return Promise.resolve();
      }

      return chrome.alarms.create(`${HEALTH_ALARM_PREFIX}${type}`, {
        delayInMinutes: reminder.interval,
        periodInMinutes: reminder.interval
      });
    })
  );
}

async function showHealthReminder(type) {
  const content = HEALTH_CONTENT[type];
  if (!content) {
    return;
  }

  const { healthLog = {} } = await chrome.storage.sync.get('healthLog');
  const today = getTodayKey();
  const todayLog = healthLog[today] || createEmptyHealthDayLog();
  const entry = todayLog[type] || { sent: 0, done: 0, skipped: 0 };
  entry.sent += 1;
  todayLog[type] = entry;
  healthLog[today] = todayLog;

  await chrome.storage.sync.set({ healthLog });

  const messages = content.messages;
  const message = messages[Math.floor(Math.random() * messages.length)];

  await chrome.notifications.create(`${HEALTH_NOTIFICATION_PREFIX}${type}_${Date.now()}`, {
    type: 'basic',
    iconUrl: 'images/icon128.png',
    title: content.title,
    message,
    buttons: [
      { title: 'Done' },
      { title: 'Skip' }
    ],
    priority: 2
  });
}

async function logHealthResponse(type, action) {
  return logHealthResponseWithOptions(type, action, { countAsSent: false });
}

async function logHealthResponseWithOptions(type, action, options = {}) {
  const { countAsSent = false } = options;
  const { healthLog = {}, healthEvents = [] } = await chrome.storage.sync.get(['healthLog', 'healthEvents']);
  const today = getTodayKey();
  const todayLog = healthLog[today] || createEmptyHealthDayLog();
  const entry = todayLog[type] || { sent: 0, done: 0, skipped: 0 };

  if (countAsSent) {
    entry.sent += 1;
  }

  if (action === 'done') {
    entry.done += 1;
  } else if (action === 'skipped') {
    entry.skipped += 1;
  }

  todayLog[type] = entry;
  healthLog[today] = todayLog;

  healthEvents.push({
    id: Date.now(),
    type,
    action,
    timestamp: Date.now()
  });

  await chrome.storage.sync.set({ healthLog, healthEvents: healthEvents.slice(-120) });
}

function getHealthTypeFromNotificationId(notificationId) {
  if (!notificationId.startsWith(HEALTH_NOTIFICATION_PREFIX)) {
    return null;
  }

  const rawType = notificationId.replace(HEALTH_NOTIFICATION_PREFIX, '');
  return rawType.split('_')[0] || null;
}

// Listen for messages from the popup
chrome.runtime.onMessage.addListener(async (message, sender, sendResponse) => {
  switch (message.type) {
    case 'START_TIMER':
      startNextPomodoroSession();
      break;
    case 'STOP_TIMER':
      await chrome.storage.sync.set({ 
        sessionState: 'IDLE', 
        endTime: null, 
        pomodorosCompleted: 0 
      });
      chrome.alarms.clear(ALARM_NAME);
      updateBlockingRules();
      scheduleHealthReminders();
      break;
    case 'UPDATE_RULES':
      // This is called when block/whitelist is changed in options
      updateBlockingRules();
      break;
    case 'UPDATE_HEALTH_REMINDERS':
      scheduleHealthReminders();
      break;
    case 'CHECK_TASK_OVERDUE':
      await checkOverdueTasks();
      break;
    case 'LOG_HEALTH_ACTION':
      if (HEALTH_TYPES.includes(message.healthType) && ['done', 'skipped'].includes(message.action)) {
        await logHealthResponseWithOptions(message.healthType, message.action, { countAsSent: true });
      }
      break;
    case 'TEST_HEALTH_REMINDER':
      await showHealthReminder(message.healthType);
      break;
    case 'PLAY_SOUND_PREVIEW':
      if (message.src === 'custom') {
        const { customSoundData } = await chrome.storage.local.get('customSoundData');
        if (customSoundData) {
          playSound(customSoundData);
        }
      } else if (message.src && message.src !== 'none') {
        playSound(message.src);
      }
      break;
  }
});

// Listen for the alarm to end the session
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === TASK_OVERDUE_ALARM) {
    await checkOverdueTasks();
    return;
  }

  if (alarm.name.startsWith(HEALTH_ALARM_PREFIX)) {
    const type = alarm.name.replace(HEALTH_ALARM_PREFIX, '');
    const {
      healthSettings: storedHealthSettings = DEFAULT_HEALTH_SETTINGS,
      sessionState = 'IDLE'
    } = await chrome.storage.sync.get(['healthSettings', 'sessionState']);
    const healthSettings = normalizeHealthSettings(storedHealthSettings);

    if (!healthSettings.enabled) {
      return;
    }

    if (healthSettings.onlyDuringWork && sessionState !== 'WORK') {
      return;
    }

    await showHealthReminder(type);
    return;
  }

  if (alarm.name === ALARM_NAME) {
    const { sessionState = 'IDLE' } = await chrome.storage.sync.get('sessionState');
    
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'images/icon128.png',
      title: sessionState === 'WORK' ? 'Work Session Over!' : 'Break Time Over!',
      message: sessionState === 'WORK' ? 'Time for a break!' : 'Time to get back to work!'
    });

    await playSelectedNotificationSound();

    // Start the next session in the cycle
    startNextPomodoroSession(sessionState === 'WORK');
  }
});

async function startNextPomodoroSession(wasWorkSession = false) {
  const { 
    pomodorosCompleted = 0,
    pomodoroSettings = {
      workDuration: 25,
      shortBreakDuration: 5,
      longBreakDuration: 15,
      longBreakInterval: 4,
    }
  } = await chrome.storage.sync.get(['pomodorosCompleted', 'pomodoroSettings']);

  let nextState;
  let nextDuration;
  let newPomodorosCompleted = pomodorosCompleted;

  if (wasWorkSession) {
    // After work, it's always a break

    // --- NEW: Update historical stats ---
    // Using YYYY-MM-DD format for a consistent key
    const today = getTodayKey(); 
    const { pomodoroHistory = {} } = await chrome.storage.sync.get('pomodoroHistory');

    // Increment today's count, initializing if it doesn't exist
    pomodoroHistory[today] = (pomodoroHistory[today] || 0) + 1;

    await chrome.storage.sync.set({ pomodoroHistory });
    // --- END NEW ---

    newPomodorosCompleted++;
    if (newPomodorosCompleted % pomodoroSettings.longBreakInterval === 0) {
      nextState = 'BREAK';
      nextDuration = pomodoroSettings.longBreakDuration;
    } else {
      nextState = 'BREAK';
      nextDuration = pomodoroSettings.shortBreakDuration;
    }
  } else {
    // After a break or from idle, it's always work
    nextState = 'WORK';
    nextDuration = pomodoroSettings.workDuration;
  }

  const endTime = Date.now() + nextDuration * 60 * 1000;

  await chrome.storage.sync.set({
    sessionState: nextState,
    endTime: endTime,
    totalDuration: nextDuration * 60 * 1000,
    pomodorosCompleted: newPomodorosCompleted
  });

  chrome.alarms.create(ALARM_NAME, { when: endTime });
  updateBlockingRules();
  scheduleHealthReminders();
}

// Run on startup to set the initial state
chrome.runtime.onStartup.addListener(() => {
  console.log("Browser started. Updating rules.");
  updateBlockingRules();
  scheduleHealthReminders();
  ensureTaskOverdueAlarm();
  checkOverdueTasks();
});
chrome.runtime.onInstalled.addListener(() => {
  console.log("Extension installed/updated. Updating rules.");
  updateBlockingRules();
  scheduleHealthReminders();
  ensureTaskOverdueAlarm();
  checkOverdueTasks();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'sync') {
    return;
  }

  if (changes.healthSettings || changes.sessionState) {
    scheduleHealthReminders();
  }

  if (changes.tasks) {
    ensureTaskOverdueAlarm();
    checkOverdueTasks();
  }
});

chrome.notifications.onButtonClicked.addListener(async (notificationId, buttonIndex) => {
  const type = getHealthTypeFromNotificationId(notificationId);
  if (!type) {
    return;
  }

  await logHealthResponse(type, buttonIndex === 0 ? 'done' : 'skipped');
  await chrome.notifications.clear(notificationId);
});

chrome.notifications.onClosed.addListener(async (notificationId, byUser) => {
  const type = getHealthTypeFromNotificationId(notificationId);
  if (!type || !byUser) {
    return;
  }

  await logHealthResponse(type, 'skipped');
});
