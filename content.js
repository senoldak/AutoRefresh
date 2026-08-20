// Auto Refresh Plus - Content Script (Full Feature Suite)

(function () {
  if (window.__autoRefreshPlusInjected) return;
  window.__autoRefreshPlusInjected = true;

  let pageMonitorNotified = false;
  let autoClickExecuted = false;
  let isUserInteracting = false;
  let interactionTimer = null;
  let floatingWidgetEl = null;

  // Retrieve current active task for this tab
  function initContent() {
    chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (response) => {
      if (chrome.runtime.lastError || !response) return;
      const task = response.task;

      // Auto Start URL check
      chrome.storage.local.get(['autoStartPatterns'], (res) => {
        const patterns = res.autoStartPatterns || [];
        const currentUrl = window.location.href;
        for (const p of patterns) {
          if (p.enabled && p.pattern && isWildcardMatch(currentUrl, p.pattern)) {
            if (!task || !task.enabled) {
              chrome.runtime.sendMessage({
                type: 'START_REFRESH',
                task: {
                  url: currentUrl,
                  interval: p.interval || 10,
                  hardReload: false
                }
              });
              return;
            }
          }
        }
      });

      if (!response.isActive || !task) {
        removeFloatingWidget();
        return;
      }

      // 1. Guard Checks: Captcha & 404/500 Detection
      if (task.guards && task.guards.captchaCheck && detectCaptcha()) {
        chrome.runtime.sendMessage({
          type: 'GUARD_TRIGGERED',
          reason: 'CAPTCHA algılandı! Güvenlik için yenileme duraklatıldı.'
        });
        return;
      }

      if (task.guards && task.guards.errorPageCheck && detectErrorPage()) {
        chrome.runtime.sendMessage({
          type: 'GUARD_TRIGGERED',
          reason: 'Hata Sayfası (404/500/Offline) algılandı! Yenileme durduruldu.'
        });
        return;
      }

      // 2. In-Page Floating Countdown Widget
      if (task.inPageWidget && task.inPageWidget.enabled) {
        setupFloatingWidget(task);
      }

      // 3. User Interaction Pause Listener
      if (task.pauseOnInteraction) {
        setupInteractionWatcher();
      }

      // 4. Custom User JavaScript Script Runner
      if (task.customScript && task.customScript.enabled && task.customScript.code) {
        try {
          const runFn = new Function(task.customScript.code);
          runFn();
        } catch (e) {
          console.warn('Custom Script Execution Error:', e);
        }
      }

      // 5. Auto Scroll
      if (task.autoScroll && task.autoScroll.enabled) {
        executeAutoScroll(task.autoScroll);
      }

      // 6. Page Monitor (Text, Price, Regex, XPath & Source Code)
      if (task.pageMonitor && task.pageMonitor.enabled) {
        setupPageMonitor(task.pageMonitor);
      }

      // 7. Auto Clicker
      if (task.autoClicker && task.autoClicker.enabled && task.autoClicker.selector) {
        setupAutoClicker(task.autoClicker);
      }
    });
  }

  // --- WILDCARD URL MATCHER ---
  function isWildcardMatch(url, pattern) {
    const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    const regex = new RegExp(`^${escaped}$`, 'i');
    return regex.test(url);
  }

  // --- CAPTCHA & ERROR PAGE DETECTION ---
  function detectCaptcha() {
    const text = (document.body ? document.body.innerText : '').toLowerCase();
    const isCloudflare = text.includes('just a moment...') || text.includes('checking your browser') || text.includes('cloudflare');
    const isRecaptcha = !!document.querySelector('.g-recaptcha, iframe[src*="recaptcha"], iframe[src*="hcaptcha"], #challenge-running');
    return isCloudflare || isRecaptcha;
  }

  function detectErrorPage() {
    const title = (document.title || '').toLowerCase();
    const text = (document.body ? document.body.innerText : '').toLowerCase();
    const has404 = title.includes('404') || text.includes('page not found') || text.includes('sayfa bulunamadı');
    const has500 = title.includes('500') || title.includes('502') || text.includes('internal server error') || text.includes('bad gateway');
    return has404 || has500;
  }

  // --- USER INTERACTION PAUSE ---
  function setupInteractionWatcher() {
    function onInteract() {
      isUserInteracting = true;
      chrome.runtime.sendMessage({ type: 'USER_INTERACTION_ACTIVE' });
      if (interactionTimer) clearTimeout(interactionTimer);
      interactionTimer = setTimeout(() => {
        isUserInteracting = false;
        chrome.runtime.sendMessage({ type: 'USER_INTERACTION_IDLE' });
      }, 5000); // 5 sec idle after typing/moving
    }

    window.addEventListener('keydown', onInteract, { passive: true });
    window.addEventListener('mousedown', onInteract, { passive: true });
    window.addEventListener('scroll', onInteract, { passive: true });
  }

  // --- IN-PAGE FLOATING COUNTDOWN WIDGET (Sürüklenebilir Canlı Sayaç) ---
  function setupFloatingWidget(task) {
    if (document.getElementById('arp-floating-widget')) return;

    floatingWidgetEl = document.createElement('div');
    floatingWidgetEl.id = 'arp-floating-widget';
    floatingWidgetEl.innerHTML = `
      <div class="arp-widget-drag">
        <span class="arp-dot"></span>
        <span id="arp-widget-countdown" class="arp-count">--</span>
        <span class="arp-label">sn</span>
      </div>
    `;

    Object.assign(floatingWidgetEl.style, {
      position: 'fixed',
      bottom: '24px',
      right: '24px',
      zIndex: '2147483640',
      background: 'rgba(11, 15, 25, 0.88)',
      color: '#f8fafc',
      backdropFilter: 'blur(10px)',
      border: '1px solid rgba(6, 182, 212, 0.4)',
      borderRadius: '24px',
      padding: '6px 14px',
      boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
      fontFamily: '-apple-system, sans-serif',
      fontSize: '13px',
      fontWeight: '700',
      cursor: 'grab',
      display: 'flex',
      alignItems: 'center',
      gap: '6px',
      userSelect: 'none'
    });

    const dot = floatingWidgetEl.querySelector('.arp-dot');
    Object.assign(dot.style, {
      width: '7px',
      height: '7px',
      borderRadius: '50%',
      backgroundColor: '#06b6d4',
      boxShadow: '0 0 6px #06b6d4'
    });

    // Draggable Logic
    let isDragging = false, startX, startY, initLeft, initTop;
    floatingWidgetEl.addEventListener('mousedown', (e) => {
      isDragging = true;
      floatingWidgetEl.style.cursor = 'grabbing';
      const rect = floatingWidgetEl.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      initLeft = rect.left;
      initTop = rect.top;
      floatingWidgetEl.style.bottom = 'auto';
      floatingWidgetEl.style.right = 'auto';
    });

    window.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      floatingWidgetEl.style.left = `${initLeft + (e.clientX - startX)}px`;
      floatingWidgetEl.style.top = `${initTop + (e.clientY - startY)}px`;
    });

    window.addEventListener('mouseup', () => {
      if (isDragging) {
        isDragging = false;
        floatingWidgetEl.style.cursor = 'grab';
      }
    });

    document.body.appendChild(floatingWidgetEl);

    // Live update ticker for widget
    setInterval(() => {
      chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (res) => {
        if (!res || !res.isActive || !res.task || !res.task.nextRun) {
          removeFloatingWidget();
          return;
        }
        const diff = Math.max(0, Math.ceil((res.task.nextRun - Date.now()) / 1000));
        const countSpan = document.getElementById('arp-widget-countdown');
        if (countSpan) countSpan.textContent = diff;
      });
    }, 1000);
  }

  function removeFloatingWidget() {
    const el = document.getElementById('arp-floating-widget');
    if (el) el.remove();
  }

  // --- AUTO SCROLL ENGINE ---
  function executeAutoScroll(config) {
    const delay = Math.max(100, parseInt(config.delayMs || 300, 10));
    setTimeout(() => {
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    }, delay);
  }

  // --- ADVANCED PAGE MONITOR & DETECTOR ENGINE ---
  function setupPageMonitor(config) {
    function checkCondition() {
      if (pageMonitorNotified || isUserInteracting) return;

      let isTriggered = false;
      let triggerDetail = '';
      let targetElement = null;

      // 1. Numeric / Price Threshold Mode
      if (config.isNumericThreshold && config.targetSelector && config.thresholdVal !== undefined) {
        const el = document.querySelector(config.targetSelector);
        if (el) {
          targetElement = el;
          const rawText = el.innerText || el.textContent || '';
          const cleanNumStr = rawText.replace(/[^0-9.,]/g, '').replace(',', '.');
          const numericVal = parseFloat(cleanNumStr);

          if (!isNaN(numericVal)) {
            const targetVal = parseFloat(config.thresholdVal);
            if (config.numericOperator === 'less' && numericVal <= targetVal) {
              isTriggered = true;
              triggerDetail = `Değer Eşiği Sağlandı: ${numericVal} ≤ ${targetVal} (${rawText.trim()})`;
            } else if (config.numericOperator === 'greater' && numericVal >= targetVal) {
              isTriggered = true;
              triggerDetail = `Değer Eşiği Sağlandı: ${numericVal} ≥ ${targetVal} (${rawText.trim()})`;
            }
          }
        }
      } 
      // 2. XPath Pattern Mode
      else if (config.isXPath && config.xpathQuery) {
        try {
          const result = document.evaluate(config.xpathQuery, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
          if (result.singleNodeValue) {
            targetElement = result.singleNodeValue;
            isTriggered = true;
            triggerDetail = `XPath Eşleşmesi Bulundu: ${config.xpathQuery}`;
          }
        } catch (e) {}
      }
      // 3. Regex / Regular Expression Mode
      else if (config.isRegex && config.regexPattern) {
        try {
          const reg = new RegExp(config.regexPattern, 'i');
          const searchScope = config.searchSourceCode ? document.documentElement.innerHTML : (document.body ? document.body.innerText : '');
          if (reg.test(searchScope)) {
            isTriggered = true;
            triggerDetail = `Regex Deseni Eşleşti: /${config.regexPattern}/i`;
          }
        } catch (e) {}
      }
      // 4. Standard Keyword / Text Mode
      else if (config.keyword) {
        const kw = config.keyword.trim().toLowerCase();
        const searchScope = config.searchSourceCode 
          ? document.documentElement.innerHTML.toLowerCase() 
          : (document.body ? document.body.innerText.toLowerCase() : '');
        const isPresent = searchScope.includes(kw);

        if (config.mode === 'found' && isPresent) {
          isTriggered = true;
          triggerDetail = `"${config.keyword}" sayfada tespit edildi!`;
        } else if (config.mode === 'lost' && !isPresent) {
          isTriggered = true;
          triggerDetail = `"${config.keyword}" sayfadan kayboldu!`;
        }
      }

      if (isTriggered) {
        pageMonitorNotified = true;

        // Visual Highlight & Scroll to Element
        if (targetElement) {
          if (config.scrollToMatch) {
            targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          if (config.highlightMatch) {
            targetElement.style.outline = '4px solid #ef4444';
            targetElement.style.backgroundColor = 'rgba(239, 68, 68, 0.2)';
          }
        }

        chrome.runtime.sendMessage({
          type: 'PAGE_MONITOR_MATCH',
          data: {
            keyword: config.keyword || config.targetSelector || config.xpathQuery || 'Hedef Desen',
            detail: triggerDetail,
            mode: config.mode,
            stopOnMatch: config.stopOnMatch,
            playAudio: config.playAudio,
            notify: config.notify,
            webhookUrl: config.webhookUrl || null,
            pageUrl: window.location.href
          }
        });
      }
    }

    checkCondition();

    const observer = new MutationObserver(() => {
      checkCondition();
    });

    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    }
  }

  // --- AUTO CLICKER ENGINE ---
  function setupAutoClicker(config) {
    const selector = config.selector.trim();
    const delay = Math.max(0, parseInt(config.delayMs || 500, 10));
    if (!selector) return;

    function tryClick() {
      if (autoClickExecuted || isUserInteracting) return;

      try {
        const el = document.querySelector(selector);
        if (el) {
          autoClickExecuted = true;
          setTimeout(() => {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.click();
            el.style.outline = '3px solid #06b6d4';
            setTimeout(() => { el.style.outline = ''; }, 1500);

            chrome.runtime.sendMessage({
              type: 'AUTO_CLICK_EXECUTED',
              data: { selector: selector, pageUrl: window.location.href }
            });
          }, delay);
        }
      } catch (e) {}
    }

    setTimeout(tryClick, 200);

    const clickObserver = new MutationObserver(() => {
      if (!autoClickExecuted) tryClick();
      else clickObserver.disconnect();
    });

    if (document.body) {
      clickObserver.observe(document.body, { childList: true, subtree: true });
    }
  }

  // --- VISUAL ELEMENT PICKER ---
  let pickerActive = false, overlayEl = null;

  function generateUniqueSelector(el) {
    if (!el || el === document.body || el === document.documentElement) return '';
    if (el.id) return `#${CSS.escape(el.id)}`;
    if (el.classList && el.classList.length > 0) {
      const validClasses = Array.from(el.classList).filter(c => !c.includes(':') && !c.includes('/') && !c.startsWith('arp-'));
      if (validClasses.length > 0) {
        const classSelector = '.' + validClasses.slice(0, 2).map(c => CSS.escape(c)).join('.');
        if (document.querySelectorAll(classSelector).length === 1) return classSelector;
      }
    }
    let path = el.tagName.toLowerCase();
    if (el.parentElement) {
      const siblings = Array.from(el.parentElement.children).filter(e => e.tagName === el.tagName);
      if (siblings.length > 1) {
        path += `:nth-of-type(${siblings.indexOf(el) + 1})`;
      }
      const parentSel = generateUniqueSelector(el.parentElement);
      if (parentSel) path = `${parentSel} > ${path}`;
    }
    return path;
  }

  function startElementPicker(targetField) {
    if (pickerActive) return;
    pickerActive = true;

    overlayEl = document.createElement('div');
    overlayEl.id = 'arp-picker-overlay';
    Object.assign(overlayEl.style, {
      position: 'fixed',
      pointerEvents: 'none',
      border: '2px solid #06b6d4',
      backgroundColor: 'rgba(6, 182, 212, 0.2)',
      zIndex: '2147483647',
      borderRadius: '4px',
      transition: 'all 0.05s ease'
    });
    document.body.appendChild(overlayEl);

    const tipEl = document.createElement('div');
    tipEl.id = 'arp-picker-tip';
    tipEl.textContent = '🎯 Hedef Öğeye Tıklayın (İptal için ESC)';
    Object.assign(tipEl.style, {
      position: 'fixed',
      top: '15px',
      left: '50%',
      transform: 'translateX(-50%)',
      background: '#0b0f19',
      color: '#06b6d4',
      border: '1px solid #06b6d4',
      padding: '8px 16px',
      borderRadius: '20px',
      fontSize: '12px',
      fontWeight: 'bold',
      zIndex: '2147483647'
    });
    document.body.appendChild(tipEl);

    function onMouseMove(e) {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (!el || el === overlayEl || el === tipEl) return;
      const rect = el.getBoundingClientRect();
      overlayEl.style.top = `${rect.top}px`;
      overlayEl.style.left = `${rect.left}px`;
      overlayEl.style.width = `${rect.width}px`;
      overlayEl.style.height = `${rect.height}px`;
    }

    function cleanup() {
      pickerActive = false;
      if (overlayEl) overlayEl.remove();
      if (tipEl) tipEl.remove();
      window.removeEventListener('mousemove', onMouseMove, true);
      window.removeEventListener('click', onClick, true);
      window.removeEventListener('keydown', onKeyDown, true);
    }

    function onClick(e) {
      e.preventDefault();
      e.stopPropagation();
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (el) {
        const selector = generateUniqueSelector(el);
        chrome.runtime.sendMessage({
          type: 'ELEMENT_PICKED',
          selector: selector,
          targetField: targetField
        });
      }
      cleanup();
    }

    function onKeyDown(e) {
      if (e.key === 'Escape') cleanup();
    }

    window.addEventListener('mousemove', onMouseMove, true);
    window.addEventListener('click', onClick, true);
    window.addEventListener('keydown', onKeyDown, true);
  }

  // Runtime listener
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === 'START_ELEMENT_PICKER') {
      startElementPicker(msg.targetField || 'clicker');
      sendResponse({ status: 'picker_started' });
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initContent);
  } else {
    initContent();
  }
})();
