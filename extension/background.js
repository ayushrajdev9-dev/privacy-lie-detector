const tabTelemetry = new Map();

function ensureTab(tabId) {
  if (!tabTelemetry.has(tabId)) {
    tabTelemetry.set(tabId, {
      url: '',
      requests: new Set(),
      fingerprints: [],
      darkPatterns: [],
      policyUrl: ''
    });
  }
  return tabTelemetry.get(tabId);
}

chrome.tabs.onRemoved.addListener((tabId) => {
  tabTelemetry.delete(tabId);
});

chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (details.tabId < 0) return;
    const entry = ensureTab(details.tabId);
    if (details.type === 'main_frame') {
      entry.url = details.url;
      entry.requests = new Set();
      entry.fingerprints = [];
      entry.darkPatterns = [];
      entry.policyUrl = '';
    } else {
      entry.requests.add(details.url);
    }
  },
  { urls: ['<all_urls>'] }
);

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'CONTENT_AUDIT' && sender.tab?.id >= 0) {
    const entry = ensureTab(sender.tab.id);
    entry.url = msg.url || entry.url;
    entry.policyUrl = msg.policyUrl || entry.policyUrl;
    entry.darkPatterns = msg.darkPatterns || [];
    entry.fingerprints = msg.fingerprints || [];
    sendResponse({ ok: true });
    return false;
  }

  if (msg.type === 'GET_TAB_TELEMETRY') {
    const tabId = msg.tabId;
    const entry = tabTelemetry.get(tabId);
    if (!entry) {
      sendResponse({ url: '', requests: [], cookies: [], fingerprints: [], darkPatterns: [], policyUrl: '' });
      return false;
    }

    chrome.tabs.get(tabId, (tab) => {
      const activeUrl = tab?.url || entry.url;
      if (!activeUrl || !activeUrl.startsWith('http')) {
        sendResponse({ url: activeUrl, requests: [], cookies: [], fingerprints: [], darkPatterns: [], policyUrl: '' });
        return;
      }

      chrome.cookies.getAll({ url: activeUrl }, (cookies) => {
        const mappedCookies = (cookies || []).map((c) => ({
          name: c.name,
          domain: c.domain,
          isThirdParty: false,
          sameSite: c.sameSite,
          maxAgeDays: c.expirationDate
            ? Math.max(0, Math.round((c.expirationDate - Date.now() / 1000) / 86400))
            : 0
        }));

        sendResponse({
          url: activeUrl,
          policyUrl: entry.policyUrl,
          requests: [...entry.requests].slice(0, 200),
          cookies: mappedCookies,
          fingerprints: entry.fingerprints,
          darkPatterns: entry.darkPatterns
        });
      });
    });

    return true;
  }

  return false;
});
