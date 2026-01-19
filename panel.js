(function() {
  'use strict';

  console.log('[Cookie History] Panel initializing...');

  class CookieHistoryPanel {
    constructor() {
      this.history = [];
      this.filteredHistory = [];
      this.filterTerm = '';
      this.pollingInterval = null;
      this.snapshotInterval = null;
      this.diffInterval = null;
      this.lastLoadTime = 0;
      this.previousCookies = new Map();
      this.isDarkMode = false;
      this.init();
    }

    init() {
      console.log('[Cookie History] Panel init called');
      this.bindEvents();
      this.loadDarkMode();
      this.loadHistory();
      this.takeInitialSnapshot();
      this.startAllPolling();
    }

    startAllPolling() {
      this.pollingInterval = setInterval(() => this.pollForChanges(), 1000);
      this.snapshotInterval = setInterval(() => this.takeCookieSnapshot(), 100);
      this.diffInterval = setInterval(() => this.detectCookieChanges(), 100);
      console.log('[Cookie History] Started fast polling');
    }

    async takeInitialSnapshot() {
      try {
        const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
        if (!tab?.url) return;

        const url = new URL(tab.url);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

        const cookies = await chrome.cookies.getAll({ domain: url.hostname });
        this.previousCookies = new Map(cookies.map(c => [c.name, c]));
        console.log('[Cookie History] Initial snapshot:', cookies.length, 'cookies');
      } catch (error) {
        console.log('[Cookie History] Initial snapshot error:', error.message);
      }
    }

    async detectCookieChanges() {
      try {
        const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
        if (!tab?.url) return;

        const url = new URL(tab.url);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

        const currentCookies = await chrome.cookies.getAll({ domain: url.hostname });
        const currentMap = new Map(currentCookies.map(c => [c.name, c]));

        const now = Date.now();
        const changes = [];

        for (const [name, cookie] of currentMap) {
          if (!this.previousCookies.has(name)) {
            changes.push({ type: 'added', cookie, name });
            console.log('[Cookie History] Diff detected ADDED:', name);
          }
        }

        for (const [name, prevCookie] of this.previousCookies) {
          if (!currentMap.has(name)) {
            changes.push({ type: 'removed', cookie: prevCookie, name });
            console.log('[Cookie History] Diff detected REMOVED:', name);
          } else {
            const currCookie = currentMap.get(name);
            if (prevCookie.value !== currCookie.value) {
              changes.push({ type: 'modified', cookie: currCookie, name, oldValue: prevCookie.value });
              console.log('[Cookie History] Diff detected MODIFIED:', name);
            }
          }
        }

        if (changes.length > 0) {
          for (const change of changes) {
            const changeData = {
              timestamp: now,
              cookie: {
                name: change.cookie.name,
                value: change.cookie.value,
                domain: change.cookie.domain,
                path: change.cookie.path || '/',
                secure: change.cookie.secure,
                httpOnly: change.cookie.httpOnly,
                sameSite: change.cookie.sameSite || 'unspecified',
                session: change.cookie.session,
                hostOnly: change.cookie.hostOnly,
                storeId: change.cookie.storeId || 'default'
              },
              cause: change.type === 'removed' ? 'explicit' : 'overwrite',
              removed: change.type === 'removed',
              url: tab.url,
              intercepted: false,
              source: 'diff-detector'
            };

            if (change.type === 'modified') {
              changeData.cause = 'explicit';
              changeData.removed = false;
            }

            await this.manuallyStoreChange(changeData);
          }
        }

        this.previousCookies = currentMap;

      } catch (error) {
        console.log('[Cookie History] Diff error:', error.message);
      }
    }

    stopPolling() {
      if (this.pollingInterval) clearInterval(this.pollingInterval);
      if (this.snapshotInterval) clearInterval(this.snapshotInterval);
      if (this.diffInterval) clearInterval(this.diffInterval);
    }

    async pollForChanges() {
      try {
        const result = await chrome.storage.local.get(['cookieHistory', 'lastUpdate']);
        const history = result.cookieHistory || [];
        
        if (history.length !== this.history.length || 
            (result.lastUpdate && result.lastUpdate > this.lastLoadTime)) {
          this.history = history;
          this.lastLoadTime = result.lastUpdate || 0;
          this.applyFilter();
        }
      } catch (error) {
        console.log('[Cookie History] Polling error:', error.message);
      }
    }

    async takeCookieSnapshot() {
      try {
        const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
        if (!tab?.url) return;

        const url = new URL(tab.url);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

        const cookies = await chrome.cookies.getAll({ domain: url.hostname });
        console.log('[Cookie History] Snapshot:', cookies.length, 'cookies for', url.hostname);
      } catch (error) {
        console.log('[Cookie History] Snapshot error:', error.message);
      }
    }

    bindEvents() {
      const filterInput = document.getElementById('filter-input');
      const clearBtn = document.getElementById('clear-history');
      const sidebarBtn = document.getElementById('toggle-sidebar');
      const exportBtn = document.getElementById('export-history');
      const testBtn = document.getElementById('test-connection');
      const createTestBtn = document.getElementById('create-test-cookie');
      const refreshBtn = document.getElementById('refresh-history');
      const reloadBtn = document.getElementById('reload-extension');
      const snapshotBtn = document.getElementById('snapshot-cookies');
      const darkModeBtn = document.getElementById('darkmode-toggle');

      if (filterInput) {
        filterInput.addEventListener('input', (e) => {
          this.filterTerm = e.target.value;
          this.applyFilter();
        });
      }

      if (clearBtn) clearBtn.addEventListener('click', () => this.clearHistory());
      if (sidebarBtn) sidebarBtn.addEventListener('click', () => this.toggleSidebar());
      if (exportBtn) exportBtn.addEventListener('click', () => this.exportCSV());
      if (testBtn) testBtn.addEventListener('click', () => this.testConnection());
      if (createTestBtn) createTestBtn.addEventListener('click', () => this.createTestCookie());
      if (refreshBtn) refreshBtn.addEventListener('click', () => this.refreshHistory());
      if (reloadBtn) reloadBtn.addEventListener('click', () => this.reloadExtension());
      if (snapshotBtn) snapshotBtn.addEventListener('click', () => this.manualSnapshot());
      if (darkModeBtn) darkModeBtn.addEventListener('click', () => this.toggleDarkMode());
    }

    async loadHistory() {
      try {
        console.log('[Cookie History] Panel loading history...');
        const result = await chrome.storage.local.get('cookieHistory');
        this.history = result.cookieHistory || [];
        this.lastLoadTime = Date.now();
        this.applyFilter();
        console.log('[Cookie History] Panel loaded:', this.history.length, 'entries');
      } catch (error) {
        console.error('Error loading history:', error);
        this.renderError('Error loading cookie history');
      }
    }

    applyFilter() {
      if (!this.filterTerm) {
        this.filteredHistory = [...this.history];
      } else {
        const term = this.filterTerm.toLowerCase();
        this.filteredHistory = this.history.filter(entry => {
          return (entry.cookie?.name?.toLowerCase().includes(term)) ||
                 (entry.cookie?.domain?.toLowerCase().includes(term)) ||
                 (entry.cookie?.value?.toLowerCase().includes(term));
        });
      }
      this.render();
    }

    render() {
      const container = document.getElementById('history-list');
      const entryCount = document.getElementById('entry-count');
      
      if (!container) return;

      if (this.filteredHistory.length === 0) {
        container.innerHTML = '<div class="no-entries">No cookie history found. Click "📸" or "🧪" to test</div>';
      } else {
        container.innerHTML = this.filteredHistory
          .slice()
          .reverse()
          .map(entry => this.createEntryHTML(entry))
          .join('');
      }

      if (entryCount) {
        entryCount.textContent = `${this.filteredHistory.length} entries`;
      }
    }

    createEntryHTML(entry) {
      const action = entry.removed ? '🗑️ DELETED' : 
                     entry.cause === 'explicit' ? '✏️ MODIFIED' : 
                     entry.cause === 'overwrite' ? '🔄 OVERWRITTEN' : '✨ CREATED';
      
      const time = new Date(entry.timestamp).toLocaleString();
      const cookieName = entry.cookie?.name || 'Unknown';
      const cookieDomain = entry.cookie?.domain || 'Unknown';
      const cookieValue = entry.cookie?.value || '';

      return `<div class="history-entry ${entry.removed ? 'removed' : ''}">
        <div class="entry-header">
          <span class="cookie-name">${this.escapeHtml(cookieName)}</span>
          <span class="action-badge ${entry.removed ? 'deleted' : 'created'}">${action}</span>
        </div>
        <div class="entry-details">
          <span class="cookie-domain">${this.escapeHtml(cookieDomain)}</span>
          <span class="timestamp">${time}</span>
        </div>
        ${!entry.removed && cookieValue ? `<div class="cookie-value">${this.escapeHtml(this.truncateValue(cookieValue, 200))}</div>` : ''}
        <div class="entry-meta">
          <span>Cause: ${entry.cause || 'unknown'}</span>
          ${entry.cookie?.secure ? '<span>🔒 Secure</span>' : ''}
          ${entry.cookie?.httpOnly ? '<span>💻 HTTP Only</span>' : ''}
        </div>
      </div>`;
    }

    escapeHtml(text) {
      if (!text) return '';
      const div = document.createElement('div');
      div.textContent = text;
      return div.innerHTML;
    }

    truncateValue(value, maxLength) {
      if (!value) return '';
      return value.length <= maxLength ? value : value.substring(0, maxLength) + '...';
    }

    async clearHistory() {
      if (confirm('Clear all cookie history?')) {
        try {
          await chrome.storage.local.set({ cookieHistory: [] });
          this.history = [];
          this.filteredHistory = [];
          this.render();
        } catch (error) {
          console.error('Error:', error);
        }
      }
    }

    async toggleSidebar() {
      try {
        const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
        if (tab) await chrome.sidePanel.open({ tabId: tab.id });
      } catch (error) {
        console.error('Error:', error);
      }
    }

    async testConnection() {
      try {
        const btn = document.getElementById('test-connection');
        if (btn) btn.textContent = '🔄...';

        const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
        let cookieCount = 0;
        
        if (tab?.url) {
          const url = new URL(tab.url);
          try {
            const cookies = await chrome.cookies.getAll({ domain: url.hostname });
            cookieCount = cookies.length;
          } catch (e) {}
        }

        const result = await chrome.storage.local.get('cookieHistory');
        const historyCount = result.cookieHistory?.length || 0;

        if (btn) btn.textContent = `✅ ${historyCount}`;
        alert(`Status:\n\nActive Tab: ${tab?.url ? new URL(tab.url).hostname : 'None'}\nCurrent Cookies: ${cookieCount}\nHistory: ${historyCount}`);

      } catch (error) {
        console.error('Test error:', error);
        alert('Error: ' + error.message);
      }
    }

    async refreshHistory() {
      const btn = document.getElementById('refresh-history');
      if (btn) {
        btn.textContent = '🔄...';
        btn.disabled = true;
      }

      await this.loadHistory();
      
      if (btn) {
        btn.textContent = '✅ Done';
        setTimeout(() => {
          btn.textContent = '🔄';
          btn.disabled = false;
        }, 1000);
      }
    }

    async manualSnapshot() {
      try {
        const btn = document.getElementById('snapshot-cookies');
        if (btn) {
          btn.textContent = '📸...';
          btn.disabled = true;
        }

        const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
        if (!tab?.url) {
          alert('No active tab');
          return;
        }

        const url = new URL(tab.url);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
          alert('Cannot access cookies on this page type');
          return;
        }

        const cookies = await chrome.cookies.getAll({ domain: url.hostname });
        
        let html = `<div style="padding: 16px;">
          <h3>🍪 Cookies for ${url.hostname}</h3>
          <p>Found ${cookies.length} cookies</p>
          <div style="max-height: 400px; overflow-y: auto;">`;

        for (const cookie of cookies) {
          html += `<div style="border-bottom: 1px solid #eee; padding: 8px 0;">
            <strong>${cookie.name}</strong><br>
            <small style="color: #666;">${cookie.domain}</small><br>
            <code style="font-size: 11px;">${cookie.value.substring(0, 100)}${cookie.value.length > 100 ? '...' : ''}</code>
          </div>`;
        }

        html += '</div></div>';

        const container = document.getElementById('history-list');
        if (container) container.innerHTML = html;

        if (btn) {
          btn.textContent = '📸 Snapshot';
          btn.disabled = false;
        }

      } catch (error) {
        console.error('Snapshot error:', error);
        alert('Error: ' + error.message);
        const btn = document.getElementById('snapshot-cookies');
        if (btn) {
          btn.textContent = '📸 Snapshot';
          btn.disabled = false;
        }
      }
    }

    async createTestCookie() {
      console.log('[Cookie History] Test button clicked');
      
      try {
        const btn = document.getElementById('create-test-cookie');
        if (btn) {
          btn.textContent = '🧪...';
          btn.disabled = true;
        }

        const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
        if (!tab?.url) {
          alert('No active tab');
          return;
        }

        const url = new URL(tab.url);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
          alert('Cannot set cookies on this page type');
          return;
        }

        const testName = 'test_cookie_' + Date.now();
        const testValue = 'test_' + Math.random().toString(36).substring(7);

        console.log('[Cookie History] Setting cookie:', testName);

        await chrome.cookies.set({
          url: tab.url,
          name: testName,
          value: testValue,
          domain: url.hostname,
          path: '/',
          secure: url.protocol === 'https:',
          httpOnly: false,
          sameSite: 'lax'
        });

        console.log('[Cookie History] Cookie set');

        const changeData = {
          timestamp: Date.now(),
          cookie: {
            name: testName,
            value: testValue,
            domain: url.hostname,
            path: '/',
            secure: url.protocol === 'https:',
            httpOnly: false,
            sameSite: 'lax',
            session: true,
            hostOnly: true,
            storeId: 'default'
          },
          cause: 'explicit',
          removed: false,
          url: tab.url,
          intercepted: false,
          source: 'chrome.cookies.set (DevTools)'
        };

        await this.manuallyStoreChange(changeData);

        setTimeout(async () => {
          try {
            await chrome.cookies.remove({ url: tab.url, name: testName });

            const removeData = {
              timestamp: Date.now(),
              cookie: {
                name: testName,
                value: testValue,
                domain: url.hostname,
                path: '/',
                secure: url.protocol === 'https:',
                httpOnly: false,
                sameSite: 'lax',
                session: true,
                hostOnly: true,
                storeId: 'default'
              },
              cause: 'explicit',
              removed: true,
              url: tab.url,
              intercepted: false,
              source: 'chrome.cookies.remove (DevTools)'
            };

            await this.manuallyStoreChange(removeData);

          } catch (e) {
            console.log('[Cookie History] Remove error:', e.message);
          }
        }, 1500);

        if (btn) btn.textContent = '✅ Set!';
        alert(`Test cookie created!\n\nName: ${testName}\n\nClick "🔄 Refresh" to see it.`);

      } catch (error) {
        console.error('[Cookie History] Error:', error);
        alert('Error: ' + error.message);
      }

      setTimeout(() => {
        const btn = document.getElementById('create-test-cookie');
        if (btn) {
          btn.textContent = '🧪';
          btn.disabled = false;
        }
      }, 2000);
    }

    async manuallyStoreChange(changeData) {
      try {
        console.log('[Cookie History] Storing:', changeData.cookie.name);
        
        const result = await chrome.storage.local.get('cookieHistory');
        const history = result.cookieHistory || [];
        const updated = [...history, changeData].slice(-1000);

        await chrome.storage.local.set({
          cookieHistory: updated,
          lastUpdate: Date.now()
        });

        console.log('[Cookie History] Stored. Total:', updated.length);
        
        this.history = updated;
        this.lastLoadTime = Date.now();
        this.applyFilter();

      } catch (error) {
        console.error('[Cookie History] Store error:', error);
      }
    }

    async reloadExtension() {
      window.location.reload();
    }

    async loadDarkMode() {
      try {
        const result = await chrome.storage.local.get('darkMode');
        this.isDarkMode = result.darkMode === true;
        this.applyDarkMode();
      } catch (error) {
        console.log('[Cookie History] Error loading dark mode:', error.message);
        this.applyDarkMode();
      }
    }

    async toggleDarkMode() {
      this.isDarkMode = !this.isDarkMode;
      await chrome.storage.local.set({ darkMode: this.isDarkMode });
      this.applyDarkMode();
    }

    applyDarkMode() {
      const panel = document.querySelector('.cookie-history-panel');
      const btn = document.getElementById('darkmode-toggle');
      
      document.body.style.margin = '0';
      
      if (panel) {
        if (this.isDarkMode) {
          panel.classList.add('dark-mode');
          document.body.style.backgroundColor = '#1a1a2e';
        } else {
          panel.classList.remove('dark-mode');
          document.body.style.backgroundColor = '';
        }
      }
      
      if (btn) {
        btn.textContent = this.isDarkMode ? '☀️' : '🌙';
        btn.title = this.isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode';
      }
    }

    exportCSV() {
      if (this.history.length === 0) {
        alert('No history to export');
        return;
      }

      const headers = ['Timestamp', 'Cookie Name', 'Domain', 'Action', 'Cause'];
      const rows = this.history.map(entry => [
        new Date(entry.timestamp).toISOString(),
        entry.cookie?.name || '',
        entry.cookie?.domain || '',
        entry.removed ? 'DELETED' : 'MODIFIED',
        entry.cause || ''
      ]);

      const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `cookie-history-${Date.now()}.csv`;
      a.click();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new CookieHistoryPanel());
  } else {
    new CookieHistoryPanel();
  }
})();
