(function() {
  'use strict';

  document.addEventListener('DOMContentLoaded', async () => {
    try {
      let history = [];
      let error = null;
      
      try {
        const result = await chrome.storage.local.get('cookieHistory');
        history = result.cookieHistory || [];
      } catch (e) {
        error = e.message;
      }
      
      const uniqueCookies = new Set(history.map(e => e.cookie?.name).filter(Boolean)).size;
      const deletedCount = history.filter(e => e.removed).length;
      
      const totalChangesEl = document.getElementById('total-changes');
      const uniqueCookiesEl = document.getElementById('unique-cookies');
      const deletedCountEl = document.getElementById('deleted-count');
      
      if (totalChangesEl) {
        totalChangesEl.textContent = error ? 'Error' : history.length;
      }
      if (uniqueCookiesEl) {
        uniqueCookiesEl.textContent = error ? '-' : uniqueCookies;
      }
      if (deletedCountEl) {
        deletedCountEl.textContent = error ? '-' : deletedCount;
      }

      if (error) {
        console.log('[Popup] Storage error:', error);
      }

      const openDevtoolsBtn = document.getElementById('open-devtools');
      const openSidebarBtn = document.getElementById('open-sidebar');
      const clearHistoryBtn = document.getElementById('clear-history');
      const viewHelpLink = document.getElementById('view-help');
      const reloadBtn = document.getElementById('reload-extension');

      if (openDevtoolsBtn) {
        openDevtoolsBtn.addEventListener('click', () => {
          chrome.tabs.create({
            url: 'chrome://inspect/#devices'
          });
        });
      }

      if (openSidebarBtn) {
        openSidebarBtn.addEventListener('click', async () => {
          try {
            const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
            if (tab) {
              await chrome.sidePanel.open({ tabId: tab.id });
              window.close();
            }
          } catch (err) {
            console.error('Error opening sidebar:', err);
          }
        });
      }

      if (clearHistoryBtn) {
        clearHistoryBtn.addEventListener('click', async () => {
          if (confirm('Clear all cookie history? This cannot be undone.')) {
            try {
              await chrome.storage.local.set({ cookieHistory: [] });
              window.location.reload();
            } catch (err) {
              alert('Error clearing history: ' + err.message);
            }
          }
        });
      }

      if (viewHelpLink) {
        viewHelpLink.addEventListener('click', (e) => {
          e.preventDefault();
          alert(
            'Cookie History Tracker - How to Use:\n\n' +
            '1. Open any website and interact with it\n' +
            '2. Open DevTools (F12 or Ctrl+Shift+I)\n' +
            '3. Look for the "Cookie History" panel\n' +
            '4. Or click the extension icon and choose "Open Sidebar Overlay"\n\n' +
            'All cookie changes will be tracked in real-time!'
          );
        });
      }

      if (reloadBtn) {
        reloadBtn.addEventListener('click', () => {
          chrome.runtime.reload();
        });
      }
    } catch (error) {
      console.error('Error in popup:', error);
    }
  });
})();
