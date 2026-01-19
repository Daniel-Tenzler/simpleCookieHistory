(function() {
  'use strict';

  console.log('[Cookie History] Sidebar initializing...');

  class CookieHistorySidebar {
    constructor() {
      this.history = [];
      this.pollingInterval = null;
      this.lastLoadTime = 0;
      this.isDarkMode = false;
      this.init();
    }

    init() {
      this.bindEvents();
      this.loadDarkMode();
      this.startPolling();
    }

    bindEvents() {
      const closeBtn = document.getElementById('close-sidebar');
      const clearBtn = document.getElementById('sidebar-clear');
      const refreshBtn = document.getElementById('sidebar-refresh');
      const darkModeBtn = document.getElementById('sidebar-darkmode-toggle');

      if (closeBtn) closeBtn.addEventListener('click', () => this.closeSidebar());
      if (clearBtn) clearBtn.addEventListener('click', () => this.clearHistory());
      if (refreshBtn) refreshBtn.addEventListener('click', () => this.refreshHistory());
      if (darkModeBtn) darkModeBtn.addEventListener('click', () => this.toggleDarkMode());
    }

    startPolling() {
      this.pollingInterval = setInterval(() => {
        this.pollForChanges();
      }, 1000);
      this.pollForChanges();
    }

    stopPolling() {
      if (this.pollingInterval) clearInterval(this.pollingInterval);
    }

    async pollForChanges() {
      try {
        const result = await chrome.storage.local.get(['cookieHistory', 'lastUpdate']);
        const history = result.cookieHistory || [];
        
        if (history.length !== this.history.length || 
            (result.lastUpdate && result.lastUpdate > this.lastLoadTime)) {
          this.history = history;
          this.lastLoadTime = result.lastUpdate || 0;
          this.render();
          this.updateStats();
        }
      } catch (error) {
        console.log('[Sidebar] Polling error:', error.message);
      }
    }

    render() {
      const container = document.getElementById('sidebar-history');
      if (!container) return;

      if (this.history.length === 0) {
        container.innerHTML = '<div class="no-entries">No cookies yet</div>';
      } else {
        const recent = this.history.slice().reverse().slice(0, 30);
        container.innerHTML = recent.map(e => this.createEntryHTML(e)).join('');
      }
    }

    updateStats() {
      const stats = document.getElementById('sidebar-stats');
      if (!stats) return;
      const unique = new Set(this.history.map(e => e.cookie?.name).filter(Boolean)).size;
      stats.textContent = `${this.history.length} changes | ${unique} cookies`;
    }

createEntryHTML(entry) {
      const action = entry.removed ? 'deleted' : 
                     entry.cause === 'explicit' ? 'modified' : 
                     entry.cause === 'overwrite' ? 'overwritten' : 'created';
       
      const time = new Date(entry.timestamp).toLocaleTimeString();
      const name = entry.cookie?.name || 'Unknown';
      const domain = entry.cookie?.domain || 'Unknown';

      return `
        <div class="sidebar-entry ${entry.removed ? 'removed' : ''}">
          <div class="entry-name">${this.escapeHtml(name.substring(0, 30))}</div>
          <div class="entry-domain">${this.escapeHtml(domain.substring(0, 40))}</div>
          <div class="entry-meta">
            <span class="action-${action}">${action}</span>
            <span class="entry-time">${time}</span>
          </div>
        </div>
      `;
    }

    escapeHtml(text) {
      if (!text) return '';
      const div = document.createElement('div');
      div.textContent = text;
      return div.innerHTML;
    }

    closeSidebar() {
      try {
        chrome.sidePanel?.close?.() || window.close();
      } catch (e) {
        window.close();
      }
    }

    clearHistory() {
      if (confirm('Clear all history?')) {
        chrome.storage.local.set({ cookieHistory: [] }, () => {
          this.history = [];
          this.render();
          this.updateStats();
        });
      }
    }

    refreshHistory() {
      this.pollForChanges();
      const btn = document.getElementById('sidebar-refresh');
      if (btn) {
        btn.textContent = '✅';
        setTimeout(() => btn.textContent = '🔄', 1000);
      }
    }

    async loadDarkMode() {
      try {
        const result = await chrome.storage.local.get('darkMode');
        this.isDarkMode = result.darkMode === true;
        this.applyDarkMode();
      } catch (error) {
        console.log('[Sidebar] Error loading dark mode:', error.message);
        this.applyDarkMode();
      }
    }

    async toggleDarkMode() {
      this.isDarkMode = !this.isDarkMode;
      await chrome.storage.local.set({ darkMode: this.isDarkMode });
      this.applyDarkMode();
    }

    applyDarkMode() {
      const sidebar = document.querySelector('.cookie-sidebar');
      const btn = document.getElementById('sidebar-darkmode-toggle');
      
      document.body.style.margin = '0';
      
      if (sidebar) {
        if (this.isDarkMode) {
          sidebar.classList.add('dark-mode');
        } else {
          sidebar.classList.remove('dark-mode');
        }
      }
      
      if (btn) {
        btn.textContent = this.isDarkMode ? '☀️' : '🌙';
        btn.title = this.isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode';
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new CookieHistorySidebar());
  } else {
    new CookieHistorySidebar();
  }
})();
