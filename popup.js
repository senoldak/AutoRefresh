// Auto Refresh Plus - Master Controller & State Engine (Impeccable Edition)

document.addEventListener('DOMContentLoaded', async () => {
  // Brand & Indicators
  const targetUrlLabel = document.getElementById('targetUrlLabel');
  const statusBadge = document.getElementById('statusBadge');
  const statusText = document.getElementById('statusText');
  const unsupportedWarning = document.getElementById('unsupportedWarning');
  const btnTaskHub = document.getElementById('btnTaskHub');
  const hubActiveCount = document.getElementById('hubActiveCount');

  // Cockpit HUD
  const countdownVal = document.getElementById('countdownVal');
  const countdownUnit = document.getElementById('countdownUnit');
  const progressCircle = document.getElementById('progressCircle');
  const statRefreshCount = document.getElementById('statRefreshCount');
  const statInterval = document.getElementById('statInterval');

  // Master Action Buttons
  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');

  // Segment Navigation
  const navTabs = document.querySelectorAll('.tab-item');
  const tabPanes = document.querySelectorAll('.panel-section');

  // Timer Presets & Stepper
  const presetChips = document.querySelectorAll('.time-chip');
  const customIntervalInput = document.getElementById('customIntervalInput');
  const randomToggle = document.getElementById('randomToggle');
  const randomInputsContainer = document.getElementById('randomInputsContainer');
  const randomMin = document.getElementById('randomMin');
  const randomMax = document.getElementById('randomMax');
  const scheduleStartToggle = document.getElementById('scheduleStartToggle');
  const scheduleStartField = document.getElementById('scheduleStartField');
  const scheduleStartTime = document.getElementById('scheduleStartTime');

  // Page Monitor Controls
  const monitorToggle = document.getElementById('monitorToggle');
  const monitorKeyword = document.getElementById('monitorKeyword');
  const presetKeywordsSelect = document.getElementById('presetKeywordsSelect');
  const monitorHighlight = document.getElementById('monitorHighlight');
  const monitorScrollTo = document.getElementById('monitorScrollTo');
  const monitorSearchSource = document.getElementById('monitorSearchSource');
  const monitorStopOnMatch = document.getElementById('monitorStopOnMatch');
  const monitorPlayAudio = document.getElementById('monitorPlayAudio');
  const monitorNotify = document.getElementById('monitorNotify');

  const monitorRadios = document.querySelectorAll('input[name="monitorKind"]');
  const monitorTextGroup = document.getElementById('monitorTextGroup');
  const monitorPriceGroup = document.getElementById('monitorPriceGroup');
  const monitorXPathGroup = document.getElementById('monitorXPathGroup');
  const monitorPriceSelector = document.getElementById('monitorPriceSelector');
  const btnPickPrice = document.getElementById('btnPickPrice');
  const priceOperator = document.getElementById('priceOperator');
  const priceThresholdVal = document.getElementById('priceThresholdVal');
  const monitorXPathQuery = document.getElementById('monitorXPathQuery');

  // Auto Clicker Controls
  const clickerToggle = document.getElementById('clickerToggle');
  const clickerSelector = document.getElementById('clickerSelector');
  const btnPickClicker = document.getElementById('btnPickClicker');
  const clickerDelay = document.getElementById('clickerDelay');

  // Advanced & Automations
  const inPageWidgetToggle = document.getElementById('inPageWidgetToggle');
  const pauseOnInteractionToggle = document.getElementById('pauseOnInteractionToggle');
  const guardCaptchaToggle = document.getElementById('guardCaptchaToggle');
  const keepAwakeToggle = document.getElementById('keepAwakeToggle');
  const hardReloadToggle = document.getElementById('hardReloadToggle');
  const autoScrollToggle = document.getElementById('autoScrollToggle');
  const maxRefreshesToggle = document.getElementById('maxRefreshesToggle');
  const maxRefreshesField = document.getElementById('maxRefreshesField');
  const maxRefreshesLimit = document.getElementById('maxRefreshesLimit');
  const webhookUrlInput = document.getElementById('webhookUrlInput');
  const btnExportConfig = document.getElementById('btnExportConfig');
  const fileImportConfig = document.getElementById('fileImportConfig');

  // Hub Elements
  const hubTaskList = document.getElementById('hubTaskList');
  const btnStopAllHub = document.getElementById('btnStopAllHub');

  let currentTab = null;
  let activeTask = null;
  let liveTimerInterval = null;
  const CIRCLE_CIRCUMFERENCE = 163.36; // 2 * Math.PI * 26 (r=26)

  // 1. Navigation Segment Switcher
  function switchTab(targetId) {
    navTabs.forEach(t => t.classList.toggle('active', t.getAttribute('data-tab') === targetId));
    tabPanes.forEach(p => p.classList.toggle('active', p.id === targetId));
    if (targetId === 'hubTab') renderHubTasks();
  }

  navTabs.forEach(tab => {
    tab.addEventListener('click', (e) => {
      e.preventDefault();
      switchTab(tab.getAttribute('data-tab'));
    });
  });

  btnTaskHub.addEventListener('click', () => switchTab('hubTab'));

  // 2. Preset Keyword Template Picker
  presetKeywordsSelect.addEventListener('change', () => {
    if (presetKeywordsSelect.value) {
      monitorKeyword.value = presetKeywordsSelect.value;
      monitorToggle.checked = true;
    }
  });

  // 3. Monitor Mode Switcher (Text vs Price vs XPath)
  monitorRadios.forEach(r => {
    r.addEventListener('change', () => {
      monitorTextGroup.classList.toggle('hidden', r.value !== 'text');
      monitorPriceGroup.classList.toggle('hidden', r.value !== 'price');
      monitorXPathGroup.classList.toggle('hidden', r.value !== 'xpath');
    });
  });

  // 4. Visual Element Picker Listeners
  btnPickClicker.addEventListener('click', () => {
    if (!currentTab) return;
    chrome.tabs.sendMessage(currentTab.id, { type: 'START_ELEMENT_PICKER', targetField: 'clicker' });
    window.close();
  });

  btnPickPrice.addEventListener('click', () => {
    if (!currentTab) return;
    chrome.tabs.sendMessage(currentTab.id, { type: 'START_ELEMENT_PICKER', targetField: 'price' });
    window.close();
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'ELEMENT_PICKED') {
      if (msg.targetField === 'clicker') {
        clickerSelector.value = msg.selector;
        clickerToggle.checked = true;
      } else if (msg.targetField === 'price') {
        monitorPriceSelector.value = msg.selector;
        monitorToggle.checked = true;
        const radioPrice = document.querySelector('input[name="monitorKind"][value="price"]');
        if (radioPrice) radioPrice.checked = true;
        monitorTextGroup.classList.add('hidden');
        monitorPriceGroup.classList.remove('hidden');
      }
    }
  });

  // 5. Preset Chips & Inputs
  presetChips.forEach(chip => {
    chip.addEventListener('click', (e) => {
      e.preventDefault();
      presetChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      const sec = chip.dataset.sec;
      customIntervalInput.value = sec;
      statInterval.textContent = `${sec}s`;
    });
  });

  customIntervalInput.addEventListener('input', () => {
    const val = parseInt(customIntervalInput.value, 10);
    presetChips.forEach(chip => {
      chip.classList.toggle('active', parseInt(chip.dataset.sec, 10) === val);
    });
    statInterval.textContent = val ? `${val}s` : '--';
  });

  // 6. Advanced Toggles
  randomToggle.addEventListener('change', () => {
    randomInputsContainer.classList.toggle('hidden', !randomToggle.checked);
    statInterval.textContent = randomToggle.checked
      ? `${randomMin.value}-${randomMax.value}s`
      : `${customIntervalInput.value}s`;
  });

  scheduleStartToggle.addEventListener('change', () => {
    scheduleStartField.classList.toggle('hidden', !scheduleStartToggle.checked);
  });

  maxRefreshesToggle.addEventListener('change', () => {
    maxRefreshesField.classList.toggle('hidden', !maxRefreshesToggle.checked);
  });

  keepAwakeToggle.addEventListener('change', () => {
    chrome.storage.local.set({ preventSleep: keepAwakeToggle.checked });
  });

  // 7. Profile Backup / Restore
  btnExportConfig.addEventListener('click', () => {
    chrome.storage.local.get(null, (allData) => {
      const blob = new Blob([JSON.stringify(allData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `AutoRefreshPlus_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });
  });

  fileImportConfig.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target.result);
        chrome.storage.local.set(data, () => {
          alert('Ayarlar başarıyla geri yüklendi!');
          syncState();
        });
      } catch (err) {
        alert('Geçersiz yedek dosyası!');
      }
    };
    reader.readAsText(file);
  });

  // 8. Radial Gauge Progress
  function setProgressOffset(percent) {
    const offset = CIRCLE_CIRCUMFERENCE - (percent * CIRCLE_CIRCUMFERENCE);
    if (progressCircle) progressCircle.style.strokeDashoffset = offset;
  }

  // 9. Live HUD Loop
  function startLiveCountdown() {
    if (liveTimerInterval) clearInterval(liveTimerInterval);

    function update() {
      if (!activeTask) {
        countdownVal.textContent = '--';
        setProgressOffset(0);
        return;
      }

      if (activeTask.scheduledAt && activeTask.scheduledAt > Date.now()) {
        const remainingSec = Math.max(0, Math.ceil((activeTask.scheduledAt - Date.now()) / 1000));
        countdownVal.textContent = remainingSec;
        countdownUnit.textContent = 'başlamaya';
        statusText.textContent = 'ZAMANLANDI';
        setProgressOffset(0);
        return;
      }

      if (!activeTask.enabled || !activeTask.nextRun) {
        countdownVal.textContent = '--';
        setProgressOffset(0);
        return;
      }

      const now = Date.now();
      const diffSec = Math.max(0, Math.ceil((activeTask.nextRun - now) / 1000));
      const totalSec = activeTask.currentInterval || activeTask.interval || 10;

      countdownVal.textContent = diffSec;
      countdownUnit.textContent = 'kalan';
      statRefreshCount.textContent = activeTask.refreshCount || 0;

      const progressRatio = totalSec > 0 ? (diffSec / totalSec) : 0;
      setProgressOffset(progressRatio);

      if (diffSec <= 0) setTimeout(syncState, 600);
    }

    update();
    liveTimerInterval = setInterval(update, 500);
  }

  // 10. Task Hub Multi-Tab Manager
  function renderHubTasks() {
    chrome.runtime.sendMessage({ type: 'GET_ALL_TASKS' }, (res) => {
      const tasks = (res && res.tasks) || {};
      const activeIds = Object.keys(tasks).filter(id => tasks[id] && (tasks[id].enabled || tasks[id].scheduledAt));
      hubActiveCount.textContent = activeIds.length;

      if (activeIds.length === 0) {
        hubTaskList.innerHTML = '<p class="hub-empty">Henüz aktif bir yenileme görevi bulunmuyor.</p>';
        return;
      }

      hubTaskList.innerHTML = '';
      activeIds.forEach(id => {
        const t = tasks[id];
        const item = document.createElement('div');
        item.className = 'hub-task-card';
        let urlText = t.url || `Sekme #${id}`;
        try {
          const u = new URL(t.url);
          urlText = u.hostname + (u.pathname !== '/' ? u.pathname : '');
        } catch(e) {}

        item.innerHTML = `
          <div class="hub-task-meta">
            <span class="hub-task-title">${urlText}</span>
            <span class="hub-task-sub">Aralık: ${t.interval}s | Döngü: ${t.refreshCount || 0}</span>
          </div>
          <button class="btn-kill-all hub-stop-btn" data-tab-id="${id}">Durdur</button>
        `;
        hubTaskList.appendChild(item);
      });

      document.querySelectorAll('.hub-stop-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const tabId = parseInt(btn.dataset.tabId, 10);
          chrome.runtime.sendMessage({ type: 'STOP_REFRESH', tabId }, () => {
            renderHubTasks();
            syncState();
          });
        });
      });
    });
  }

  btnStopAllHub.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'STOP_ALL_TASKS' }, () => {
      renderHubTasks();
      syncState();
    });
  });

  // 11. Synchronize State with Background Engine
  function syncState() {
    if (!currentTab) return;
    chrome.runtime.sendMessage({ type: 'GET_STATUS', tabId: currentTab.id }, (response) => {
      if (chrome.runtime.lastError || !response) return;

      activeTask = response.task;
      const isRunning = response.isActive || response.isScheduled;

      // Update Hub count
      chrome.runtime.sendMessage({ type: 'GET_ALL_TASKS' }, (res) => {
        const tasks = (res && res.tasks) || {};
        const count = Object.keys(tasks).filter(id => tasks[id] && (tasks[id].enabled || tasks[id].scheduledAt)).length;
        hubActiveCount.textContent = count;
      });

      if (isRunning && activeTask) {
        statusBadge.classList.add('active');
        statusText.textContent = activeTask.scheduledAt ? 'ZAMANLANDI' : 'AKTİF';
        startBtn.classList.add('hidden');
        stopBtn.classList.remove('hidden');

        if (activeTask.interval) customIntervalInput.value = activeTask.interval;
        if (activeTask.isRandom) {
          randomToggle.checked = true;
          randomInputsContainer.classList.remove('hidden');
          randomMin.value = activeTask.randomMin;
          randomMax.value = activeTask.randomMax;
        }

        if (activeTask.pageMonitor) {
          monitorToggle.checked = !!activeTask.pageMonitor.enabled;
          if (activeTask.pageMonitor.isNumericThreshold) {
            const radioPrice = document.querySelector('input[name="monitorKind"][value="price"]');
            if (radioPrice) radioPrice.checked = true;
            monitorTextGroup.classList.add('hidden');
            monitorPriceGroup.classList.remove('hidden');
            monitorPriceSelector.value = activeTask.pageMonitor.targetSelector || '';
            priceOperator.value = activeTask.pageMonitor.numericOperator || 'less';
            priceThresholdVal.value = activeTask.pageMonitor.thresholdVal || '';
          } else if (activeTask.pageMonitor.isXPath) {
            const radioXPath = document.querySelector('input[name="monitorKind"][value="xpath"]');
            if (radioXPath) radioXPath.checked = true;
            monitorTextGroup.classList.add('hidden');
            monitorXPathGroup.classList.remove('hidden');
            monitorXPathQuery.value = activeTask.pageMonitor.xpathQuery || '';
          } else {
            monitorKeyword.value = activeTask.pageMonitor.keyword || '';
          }
          monitorStopOnMatch.checked = !!activeTask.pageMonitor.stopOnMatch;
          monitorPlayAudio.checked = !!activeTask.pageMonitor.playAudio;
          monitorNotify.checked = !!activeTask.pageMonitor.notify;
          if (activeTask.pageMonitor.webhookUrl) webhookUrlInput.value = activeTask.pageMonitor.webhookUrl;
        }

        if (activeTask.autoClicker) {
          clickerToggle.checked = !!activeTask.autoClicker.enabled;
          clickerSelector.value = activeTask.autoClicker.selector || '';
          clickerDelay.value = activeTask.autoClicker.delayMs || 500;
        }

        if (activeTask.hardReload) hardReloadToggle.checked = true;
        if (activeTask.autoScroll) autoScrollToggle.checked = !!activeTask.autoScroll.enabled;
        if (activeTask.inPageWidget) inPageWidgetToggle.checked = !!activeTask.inPageWidget.enabled;
        if (activeTask.pauseOnInteraction) pauseOnInteractionToggle.checked = true;

        statRefreshCount.textContent = activeTask.refreshCount || 0;
        statInterval.textContent = activeTask.isRandom
          ? `${activeTask.randomMin}-${activeTask.randomMax}s`
          : `${activeTask.interval}s`;

        startLiveCountdown();
      } else {
        statusBadge.classList.remove('active');
        statusText.textContent = 'DURDURULDU';
        startBtn.classList.remove('hidden');
        stopBtn.classList.add('hidden');
        countdownVal.textContent = '--';
        countdownUnit.textContent = 'beklemede';
        setProgressOffset(0);
        if (liveTimerInterval) clearInterval(liveTimerInterval);
      }
    });
  }

  // 12. Active Tab Detection
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    currentTab = tabs[0] || null;
  } catch (err) {}

  const isSystemPage = !currentTab || !currentTab.url || currentTab.url.startsWith('chrome://') || currentTab.url.startsWith('edge://') || currentTab.url.startsWith('chrome-extension://') || currentTab.url.startsWith('about:');

  if (isSystemPage) {
    unsupportedWarning.classList.remove('hidden');
    startBtn.disabled = true;
    startBtn.style.opacity = '0.4';
    targetUrlLabel.textContent = currentTab && currentTab.url ? currentTab.url : 'Sistem Sayfası (Korumalı)';
  } else {
    try {
      const urlObj = new URL(currentTab.url);
      targetUrlLabel.textContent = urlObj.hostname + (urlObj.pathname !== '/' ? urlObj.pathname : '');
    } catch (e) {
      targetUrlLabel.textContent = currentTab.url;
    }
    syncState();
  }

  // 13. Start Action
  startBtn.addEventListener('click', () => {
    if (!currentTab) return;

    const intervalVal = parseInt(customIntervalInput.value, 10) || 10;
    const isRandom = randomToggle.checked;
    const minVal = parseInt(randomMin.value, 10) || 5;
    const maxVal = parseInt(randomMax.value, 10) || 20;

    const monitorKind = document.querySelector('input[name="monitorKind"]:checked').value;
    const modeRadio = document.querySelector('input[name="monitorMode"]:checked');
    const monitorMode = modeRadio ? modeRadio.value : 'found';

    let scheduledTimeMs = null;
    if (scheduleStartToggle.checked && scheduleStartTime.value) {
      const parts = scheduleStartTime.value.split(':');
      const now = new Date();
      const schedDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), parseInt(parts[0], 10), parseInt(parts[1], 10), parts[2] ? parseInt(parts[2], 10) : 0);
      if (schedDate.getTime() <= now.getTime()) schedDate.setDate(schedDate.getDate() + 1);
      scheduledTimeMs = schedDate.getTime();
    }

    const task = {
      tabId: currentTab.id,
      url: currentTab.url,
      interval: intervalVal,
      isRandom: isRandom,
      randomMin: minVal,
      randomMax: maxVal,
      hardReload: hardReloadToggle.checked,
      inPageWidget: { enabled: inPageWidgetToggle.checked },
      pauseOnInteraction: pauseOnInteractionToggle.checked,
      guards: {
        captchaCheck: guardCaptchaToggle.checked,
        errorPageCheck: guardCaptchaToggle.checked
      },
      autoScroll: {
        enabled: autoScrollToggle.checked,
        mode: 'bottom',
        delayMs: 400
      },
      scheduleStart: {
        enabled: scheduleStartToggle.checked && !!scheduledTimeMs,
        startTimeMs: scheduledTimeMs
      },
      maxRefreshes: {
        enabled: maxRefreshesToggle.checked,
        limit: parseInt(maxRefreshesLimit.value, 10) || 50
      },
      pageMonitor: {
        enabled: monitorToggle.checked,
        isNumericThreshold: monitorKind === 'price',
        isXPath: monitorKind === 'xpath',
        keyword: monitorKind === 'text' ? monitorKeyword.value.trim() : '',
        targetSelector: monitorKind === 'price' ? monitorPriceSelector.value.trim() : '',
        xpathQuery: monitorKind === 'xpath' ? monitorXPathQuery.value.trim() : '',
        numericOperator: priceOperator.value,
        thresholdVal: parseFloat(priceThresholdVal.value) || 0,
        searchSourceCode: monitorSearchSource.checked,
        mode: monitorMode,
        highlightMatch: monitorHighlight.checked,
        scrollToMatch: monitorScrollTo.checked,
        stopOnMatch: monitorStopOnMatch.checked,
        playAudio: monitorPlayAudio.checked,
        notify: monitorNotify.checked,
        webhookUrl: webhookUrlInput.value.trim() || null
      },
      autoClicker: {
        enabled: clickerToggle.checked,
        selector: clickerSelector.value.trim(),
        delayMs: parseInt(clickerDelay.value, 10) || 500
      }
    };

    chrome.runtime.sendMessage({ type: 'START_REFRESH', tabId: currentTab.id, task }, (res) => {
      if (res && res.success) syncState();
    });
  });

  // 14. Stop Action
  stopBtn.addEventListener('click', () => {
    if (!currentTab) return;
    chrome.runtime.sendMessage({ type: 'STOP_REFRESH', tabId: currentTab.id }, () => {
      syncState();
    });
  });
});
