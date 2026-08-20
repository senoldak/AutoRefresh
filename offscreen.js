// Offscreen audio handler for Manifest V3 Service Worker
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'PLAY_AUDIO') {
    const audio = document.getElementById('audio');
    if (audio) {
      audio.volume = msg.volume !== undefined ? msg.volume : 0.8;
      audio.currentTime = 0;
      audio.play()
        .then(() => sendResponse({ success: true }))
        .catch(err => {
          console.warn('Audio playback error:', err);
          sendResponse({ success: false, error: err.message });
        });
      return true;
    }
  }
});
