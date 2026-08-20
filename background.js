// Auto Refresh Plus - Background Service Worker (Full Feature Suite)

const activeIntervals = new Map(); // tabId -> intervalId
const scheduledStarts = new Map(); // tabId -> timeoutId
const pausedTabs = new Set();      // tabs temporarily paused due to user interaction

// Initialize storage and clean orphaned tasks on startup
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(['tasks', 'autoStartPatterns', 'profiles'], (res) => {
    if (!res.tasks) chrome.storage.local.set({ tasks: {} });
    if (!res.autoStartPatterns) chrome.storage.local.set({ autoStartPatterns: [] });
    if (!res.profiles) chrome.storage.local.set({ profiles: {} });
  });
});

// Restore active timers on service worker wakeup
chrome.storage.local.get(['tasks', 'preventSleep'], (res) => {
  if (res.preventSleep && chrome.power) {
    chrome.power.requestKeepAwake('display');
  }

  const tasks = res.tasks || {};
  for (const tabIdStr in tasks) {
    const tabId = parseInt(tabIdStr, 10);
    const task = tasks[tabIdStr];
    if (task && task.enabled) {
      chrome.tabs.get(tabId, (tab) => {
        if (chrome.runtime.lastError || !tab) {
          stopTabRefresh(tabId);
        } else {
          startTicker(tabId, task);
        }
      });
    }
  }
});

// Calculate next interval in seconds
function getNextIntervalSeconds(task) {
  if (task.isRandom && task.randomMin && task.randomMax) {
    const min = Math.max(1, parseInt(task.randomMin, 10));
    const max = Math.max(min, parseInt(task.randomMax, 10));
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }
  return Math.max(1, parseInt(task.interval || 10, 10));
}

// Start in-memory countdown ticker
function startTicker(tabId, task) {
  if (activeIntervals.has(tabId)) {
    clearInterval(activeIntervals.get(tabId));
  }

  const intervalSeconds = getNextIntervalSeconds(task);
  const now = Date.now();
  task.currentInterval = intervalSeconds;
  task.nextRun = now + intervalSeconds * 1000;
  task.lastRun = now;
  saveTask(tabId, task);

  const ticker = setInterval(async () => {
    // If temporarily paused by user typing/mouse, do not tick down
    if (pausedTabs.has(tabId)) {
      updateBadge(tabId, 'PAUS');
      return;
    }

    const currentTime = Date.now();
    const remaining = Math.max(0, Math.ceil((task.nextRun - currentTime) / 1000));

    // Check auto-stop conditions: Duration or Max Refresh Count
    if (task.autoStop && task.autoStop.enabled && task.autoStop.stopAt && currentTime >= task.autoStop.stopAt) {
      stopTabRefresh(tabId, 'Zamanlayıcı belirlenen süreyi tamamladı ve durduruldu.');
      return;
    }

    if (task.maxRefreshes && task.maxRefreshes.enabled && (task.refreshCount || 0) >= parseInt(task.maxRefreshes.limit, 10)) {
      stopTabRefresh(tabId, `Yenileme sayısı sınırına (${task.maxRefreshes.limit}) ulaşıldı ve durduruldu.`);
      return;
    }

    updateBadge(tabId, remaining);

    if (remaining <= 0) {
      await executeReload(tabId, task);

      const nextSec = getNextIntervalSeconds(task);
      task.currentInterval = nextSec;
      task.nextRun = Date.now() + nextSec * 1000;
      task.lastRun = Date.now();
      task.refreshCount = (task.refreshCount || 0) + 1;
      saveTask(tabId, task);
    }
  }, 1000);

  activeIntervals.set(tabId, ticker);
  updateBadge(tabId, intervalSeconds);
}

// Schedule future launch
function scheduleFutureStart(tabId, task, startTimeMs) {
  if (scheduledStarts.has(tabId)) {
    clearTimeout(scheduledStarts.get(tabId));
  }
  const delay = Math.max(0, startTimeMs - Date.now());
  task.scheduledAt = startTimeMs;
  task.enabled = false;
  saveTask(tabId, task);

  const timeoutId = setTimeout(() => {
    task.enabled = true;
    task.scheduledAt = null;
    startTicker(tabId, task);
    showNotification('⏰ Zamanlanmış Görev Başlatıldı', `Sekme #${tabId} otomatik olarak yenilenmeye başladı.`);
    scheduledStarts.delete(tabId);
  }, delay);

  scheduledStarts.set(tabId, timeoutId);
}

// Execute reload on tab
async function executeReload(tabId, task) {
  try {
    const tab = await chrome.tabs.get(tabId);
    if (!tab) {
      stopTabRefresh(tabId);
      return;
    }
    const bypassCache = !!task.hardReload;
    await chrome.tabs.reload(tabId, { bypassCache });
  } catch (err) {
    stopTabRefresh(tabId);
  }
}

// Update Badge Text & Color
function updateBadge(tabId, remainingSeconds) {
  try {
    let text = '';
    if (typeof remainingSeconds === 'string') {
      text = remainingSeconds;
    } else if (remainingSeconds > 0) {
      if (remainingSeconds >= 3600) text = `${Math.floor(remainingSeconds / 3600)}h`;
      else if (remainingSeconds >= 60) text = `${Math.floor(remainingSeconds / 60)}m`;
      else text = `${remainingSeconds}s`;
    }
    chrome.action.setBadgeText({ tabId, text });
    chrome.action.setBadgeBackgroundColor({ tabId, color: '#06b6d4' });
  } catch (e) {}
}

function clearBadge(tabId) {
  try {
    chrome.action.setBadgeText({ tabId, text: '' });
  } catch (e) {}
}

// Stop Refresh for a tab
function stopTabRefresh(tabId, reason) {
  if (activeIntervals.has(tabId)) {
    clearInterval(activeIntervals.get(tabId));
    activeIntervals.delete(tabId);
  }
  if (scheduledStarts.has(tabId)) {
    clearTimeout(scheduledStarts.get(tabId));
    scheduledStarts.delete(tabId);
  }
  pausedTabs.delete(tabId);
  clearBadge(tabId);

  chrome.storage.local.get(['tasks'], (res) => {
    const tasks = res.tasks || {};
    if (tasks[tabId]) {
      tasks[tabId].enabled = false;
      tasks[tabId].nextRun = null;
      tasks[tabId].scheduledAt = null;
      chrome.storage.local.set({ tasks });
    }
  });

  if (reason) {
    showNotification(`Auto Refresh Durduruldu (#${tabId})`, reason);
  }
}

function saveTask(tabId, task) {
  chrome.storage.local.get(['tasks'], (res) => {
    const tasks = res.tasks || {};
    tasks[tabId] = task;
    chrome.storage.local.set({ tasks });
  });
}

// Webhook Dispatcher (Discord, Telegram, Slack, Custom Webhook)
async function sendWebhookAlert(url, payload) {
  if (!url) return;
  try {
    // Discord Embed formatting if discord webhook
    let body = JSON.stringify(payload);
    if (url.includes('discord.com/api/webhooks')) {
      body = JSON.stringify({
        content: '🚨 **Auto Refresh Plus Uyarısı!**',
        embeds: [{
          title: payload.title || 'Hedef Tespit Edildi',
          description: payload.detail || payload.message,
          color: 38655,
          fields: [
            { name: 'Sayfa URL', value: payload.pageUrl || 'Bilinmiyor' },
            { name: 'Zaman', value: new Date().toLocaleTimeString() }
          ]
        }]
      });
    }

    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body
    });
  } catch (err) {
    console.warn('Webhook dispatch failed:', err);
  }
}

// Audio Player via Offscreen
async function playAlertSound(volume = 0.8) {
  try {
    const existingContexts = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
    if (existingContexts.length === 0) {
      await chrome.offscreen.createDocument({
        url: 'offscreen.html',
        reasons: ['AUDIO_PLAYBACK'],
        justification: 'Auto Refresh Plus notification alert sound'
      });
    }
    chrome.runtime.sendMessage({ type: 'PLAY_AUDIO', volume });
  } catch (err) {}
}

function showNotification(title, message) {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: title || 'Auto Refresh Plus',
    message: message || 'Hedef kriter karşılandı!',
    priority: 2
  });
}

// Bring tab to front on event
async function focusTab(tabId) {
  try {
    const tab = await chrome.tabs.get(tabId);
    if (tab) {
      await chrome.tabs.update(tabId, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true });
    }
  } catch (e) {}
}

// Keyboard Commands Listener (Alt+R, Alt+S)
chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;

  if (command === 'toggle-refresh') {
    chrome.storage.local.get(['tasks'], (res) => {
      const task = (res.tasks && res.tasks[tab.id]) || null;
      if (task && task.enabled) {
        stopTabRefresh(tab.id, 'Klavye kısayolu ile durduruldu (Alt+R)');
      } else {
        const newTask = task || {
          tabId: tab.id,
          url: tab.url,
          interval: 10,
          hardReload: false
        };
        newTask.enabled = true;
        startTicker(tab.id, newTask);
        showNotification('🚀 Yenileme Başlatıldı', `${tab.url.slice(0, 35)} (Alt+R)`);
      }
    });
  } else if (command === 'hard-reload') {
    chrome.tabs.reload(tab.id, { bypassCache: true });
    showNotification('🔄 Hard Reload', 'Önbellek atlanarak sayfa zorla yenilendi (Alt+S)');
  }
});

// Clean on Tab Close
chrome.tabs.onRemoved.addListener((tabId) => {
  stopTabRefresh(tabId);
  chrome.storage.local.get(['tasks'], (res) => {
    const tasks = res.tasks || {};
    if (tasks[tabId]) {
      delete tasks[tabId];
      chrome.storage.local.set({ tasks });
    }
  });
});

// Runtime Messages Listener
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  const tabId = request.tabId || (sender && sender.tab ? sender.tab.id : null);

  switch (request.type) {
    case 'START_REFRESH': {
      const task = request.task;
      task.refreshCount = 0;
      task.createdAt = Date.now();

      if (task.autoStop && task.autoStop.enabled && task.autoStop.durationMinutes) {
        task.autoStop.stopAt = Date.now() + parseInt(task.autoStop.durationMinutes, 10) * 60 * 1000;
      }

      if (task.scheduleStart && task.scheduleStart.enabled && task.scheduleStart.startTimeMs) {
        scheduleFutureStart(tabId, task, task.scheduleStart.startTimeMs);
      } else {
        task.enabled = true;
        startTicker(tabId, task);
      }

      sendResponse({ success: true, task });
      break;
    }

    case 'STOP_REFRESH': {
      stopTabRefresh(tabId);
      sendResponse({ success: true });
      break;
    }

    case 'USER_INTERACTION_ACTIVE': {
      if (tabId) pausedTabs.add(tabId);
      sendResponse({ status: 'paused' });
      break;
    }

    case 'USER_INTERACTION_IDLE': {
      if (tabId) pausedTabs.delete(tabId);
      sendResponse({ status: 'resumed' });
      break;
    }

    case 'GUARD_TRIGGERED': {
      stopTabRefresh(tabId, request.reason);
      sendResponse({ acknowledged: true });
      break;
    }

    case 'GET_ALL_TASKS': {
      chrome.storage.local.get(['tasks'], (res) => {
        sendResponse({ tasks: res.tasks || {} });
      });
      return true;
    }

    case 'STOP_ALL_TASKS': {
      chrome.storage.local.get(['tasks'], (res) => {
        const tasks = res.tasks || {};
        for (const tId in tasks) stopTabRefresh(parseInt(tId, 10));
        sendResponse({ success: true });
      });
      return true;
    }

    case 'GET_STATUS': {
      chrome.storage.local.get(['tasks'], (res) => {
        const tasks = res.tasks || {};
        const currentTask = tasks[tabId] || null;
        sendResponse({
          task: currentTask,
          isActive: !!(currentTask && currentTask.enabled),
          isScheduled: !!(currentTask && currentTask.scheduledAt && currentTask.scheduledAt > Date.now())
        });
      });
      return true;
    }

    case 'PAGE_MONITOR_MATCH': {
      const { keyword, detail, stopOnMatch, playAudio, notify, webhookUrl, pageUrl } = request.data;
      if (playAudio) playAlertSound(0.9);
      if (notify) showNotification('🎯 Page Monitor Uyarısı!', `${detail || keyword}\nSayfa: ${pageUrl}`);
      if (tabId) focusTab(tabId);
      if (webhookUrl) {
        sendWebhookAlert(webhookUrl, { title: 'Page Monitor Alarmı', detail, pageUrl });
      }
      if (stopOnMatch) {
        stopTabRefresh(tabId, `Page Monitor: Kriter sağlandı (${keyword}).`);
      }
      sendResponse({ acknowledged: true });
      break;
    }

    case 'AUTO_CLICK_EXECUTED': {
      const { selector } = request.data;
      showNotification('⚡ Auto Clicker', `"${selector}" öğesine tıklandı.`);
      sendResponse({ acknowledged: true });
      break;
    }
  }

  return true;
});
