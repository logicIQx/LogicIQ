// Logic.IQ Chrome Extension - Background Service Worker

const API_BASE = 'https://scan-multi-tool.preview.emergentagent.com/api';

// Open side panel when extension icon is clicked
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ windowId: tab.windowId });
});

// Handle messages from the side panel
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getToken') {
    chrome.storage.local.get(['logiciq_token'], (result) => {
      sendResponse({ token: result.logiciq_token || null });
    });
    return true; // Keep the message channel open for async response
  }
  
  if (request.action === 'setToken') {
    chrome.storage.local.set({ logiciq_token: request.token }, () => {
      sendResponse({ success: true });
    });
    return true;
  }
  
  if (request.action === 'clearToken') {
    chrome.storage.local.remove(['logiciq_token'], () => {
      sendResponse({ success: true });
    });
    return true;
  }
  
  if (request.action === 'getCurrentTab') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        sendResponse({ url: tabs[0].url, title: tabs[0].title });
      } else {
        sendResponse({ url: null, title: null });
      }
    });
    return true;
  }
  
  if (request.action === 'apiRequest') {
    makeApiRequest(request.method, request.endpoint, request.data, request.token)
      .then(response => sendResponse({ success: true, data: response }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
});

// Make API request
async function makeApiRequest(method, endpoint, data, token) {
  const headers = {
    'Content-Type': 'application/json',
  };
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  const config = {
    method: method.toUpperCase(),
    headers: headers,
  };
  
  if (data && method.toUpperCase() !== 'GET') {
    config.body = JSON.stringify(data);
  }
  
  const response = await fetch(`${API_BASE}${endpoint}`, config);
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || `HTTP ${response.status}`);
  }
  
  return response.json();
}

// Context menu for quick actions
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'logiciq-scan-url',
    title: 'Scan URL with Logic.IQ',
    contexts: ['link']
  });
  
  chrome.contextMenus.create({
    id: 'logiciq-scan-selection',
    title: 'Analyze Selection with Logic.IQ',
    contexts: ['selection']
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'logiciq-scan-url') {
    // Store the URL and open side panel
    chrome.storage.local.set({ quickScanUrl: info.linkUrl }, () => {
      chrome.sidePanel.open({ windowId: tab.windowId });
    });
  }
  
  if (info.menuItemId === 'logiciq-scan-selection') {
    // Store the selection and open side panel
    chrome.storage.local.set({ quickScanText: info.selectionText }, () => {
      chrome.sidePanel.open({ windowId: tab.windowId });
    });
  }
});
