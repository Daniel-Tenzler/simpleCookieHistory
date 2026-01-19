console.log('[Cookie History] Background starting...');

let listenerActive = false;

function init() {
  try {
    chrome.cookies.onChanged.addListener(handleCookieChange);
    listenerActive = true;
    console.log('[Cookie History] Cookie listener active');
  } catch (error) {
    console.error('[Cookie History] Init error:', error);
  }
}

async function handleCookieChange(changeInfo) {
  try {
    const cookie = changeInfo.cookie || {};
    
    const changeData = {
      timestamp: Date.now(),
      cookie: {
        name: cookie.name || '',
        value: cookie.value || '',
        domain: cookie.domain || '',
        path: cookie.path || '/',
        secure: cookie.secure || false,
        httpOnly: cookie.httpOnly || false,
        sameSite: cookie.sameSite || 'unspecified',
        session: cookie.session || true,
        expirationDate: cookie.expirationDate || null,
        hostOnly: cookie.hostOnly || false,
        storeId: cookie.storeId || 'default'
      },
      cause: changeInfo.cause || 'unknown',
      removed: changeInfo.removed || false,
      url: null,
      source: 'chrome.cookies.onChanged'
    };

    try {
      const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
      if (tab?.url) changeData.url = tab.url;
    } catch (e) {}

    const result = await chrome.storage.local.get('cookieHistory');
    const history = result.cookieHistory || [];
    const updated = [...history, changeData].slice(-1000);

    await chrome.storage.local.set({
      cookieHistory: updated,
      lastUpdate: Date.now()
    });

    console.log('[Cookie History] Stored:', changeData.cookie.name, changeData.cause);

  } catch (error) {
    console.error('[Cookie History] Handle error:', error);
  }
}

chrome.runtime.onInstalled.addListener(() => {
  console.log('[Cookie History] Installed');
  chrome.storage.local.set({ cookieHistory: [] });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'PING') {
    sendResponse({ status: 'ok', listenerActive });
    return true;
  }
});

init();
