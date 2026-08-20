# Auto Refresh Plus | Page Monitor & Web Automation

> High-performance, modern Chrome Extension (Manifest V3) for automated page refreshes, intelligent real-time content monitoring, auto-clicking, price drop alerts, and multi-tab automation.

---

## 🚀 Overview

**Auto Refresh Plus** is a powerful automation extension built for power users, online shoppers, and QA testers. It combines robust countdown timers, intelligent DOM and XPath monitors, visual element selection, auto-clicking, and automated webhook alerts (Discord/Slack/Telegram) into a sleek dark cockpit interface with zero scrollbars.

---

## 🌟 Key Features (42 Complete Feature Suite)

### 🔹 1. Refresh & Timing Engine
- **Predefined Intervals:** Instant 1-click presets: `5s`, `10s`, `15s`, `30s`, `1m`, `5m`.
- **Custom Interval:** Configure precise interval down to the second.
- **Random Interval Mode:** Dynamic randomized refresh interval between Min and Max bounds.
- **Scheduled Start (Alarm Mode):** Automatically launch refresh loops at an exact target time (e.g. `08:59:50`).
- **In-Page Floating Widget:** Draggable in-page badge showing live countdown time.
- **Hard Reload (Cache Bypass):** Bypass browser cache on reload to always fetch fresh server data.
- **Max Refresh Limit:** Auto-stop after a specific number of refresh cycles.
- **User Interaction Pause:** Temporarily halts auto-refresh while the user types or interacts with forms.

### 🔹 2. Page Monitor & Smart Content Detection
- **Content State Monitoring:** Detect when target content appears (*Found*) or disappears (*Lost*).
- **Price & Threshold Alerts:** Numeric value monitoring (`≤ $500` or `≥ 1`) with automatic price extraction.
- **XPath & Regex Engine:** Advanced pattern matching across DOM nodes or raw HTML source code.
- **Visual Element Picker (`🎯 Pick`):** Interactive point-and-click tool to automatically capture CSS selectors from the live page.
- **Visual Highlight:** Highlights target matched content with a distinct neon border.
- **Auto-Scroll to Target:** Automatically scrolls the page view directly to the matched element.
- **Auto-Clicker:** Automate clicks on buttons, forms, or checkout triggers with customizable delay (ms).
- **Keyword Presets:** One-click templates for *"In Stock"*, *"Sold Out"*, *"Add to Cart"*, *"Ticket Available"*.

### 🔹 3. Notifications & Integrations
- **Audio Chimes:** Local sound alerts powered by Manifest V3 Offscreen Audio engine.
- **Desktop Push Notifications:** Instant Chrome notifications when targets match.
- **Webhook Dispatch:** POST rich JSON / Discord embed alerts directly to custom webhook endpoints.
- **Window Focus:** Automatically focuses and brings the target tab to front upon detection.

### 🔹 4. Security, System & Automation Guards
- **Anti-Captcha Guard:** Automatically stops loop and notifies user if Cloudflare or reCAPTCHA appears.
- **Error Page Guard:** Halts refresh on 404, 500, or offline browser error pages.
- **Keep Awake Mode:** Utilizes `chrome.power` API to prevent display sleep during background tasks.
- **Auto-Scroll Mode:** Continuously scrolls down infinite-scroll web pages before refreshing.

### 🔹 5. Shortcuts & Task Hub
- **Keyboard Shortcuts:**
  - `Alt + R`: Start / Stop refresh on the active tab.
  - `Alt + S`: Force hard reload on the active tab.
- **Task Hub:** Real-time multi-tab dashboard to view and manage all background refresh tasks.
- **Backup & Restore:** Export and import full configuration profiles via `.json`.

---

## 🛠️ Installation & Setup

1. Clone or download this repository.
2. Open Google Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** toggle in the top right corner.
4. Click **Load unpacked** and select the project folder (`AutoRefresh`).
5. Pin the extension and start automating!

---

## 📁 Repository Structure

```
AutoRefresh/
├── audio/
│   └── alert.wav             # Offscreen alert audio asset
├── icons/
│   ├── icon16.png            # Extension toolbar icon (16x16)
│   ├── icon48.png            # Extension manager icon (48x48)
│   └── icon128.png           # Chrome Web Store icon (128x128)
├── background.js             # Service Worker: timer, webhooks, shortcuts, power management
├── content.js                # Injected script: floating widget, element picker, page monitor, clicker
├── manifest.json             # Manifest V3 configuration and permissions
├── offscreen.html            # Manifest V3 offscreen audio renderer
├── offscreen.js              # Audio trigger bridge
├── popup.html                # Impeccable dark cockpit dashboard UI
├── popup.css                 # Zero-scrollbar, high-contrast dark theme stylesheet
├── popup.js                  # Master client-side controller and state synchronizer
└── README.md                 # English documentation
```

---

## 🔒 Security & Privacy

- Runs 100% client-side inside your browser.
- No third-party tracking, analytics, or external telemetry scripts.
- Webhooks are sent directly from your browser to your specified endpoint.

---

## 📄 License

MIT License. Feel free to use, modify, and distribute.
