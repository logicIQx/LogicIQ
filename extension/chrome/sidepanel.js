// Logic.IQ Chrome Extension - Side Panel JavaScript

const API_BASE = 'https://scan-multi-tool.preview.emergentagent.com/api';

// State
let token = null;
let isSignUp = false;

// DOM Elements
const loadingEl = document.getElementById('loading');
const authContainer = document.getElementById('auth-container');
const mainContainer = document.getElementById('main-container');
const authTitle = document.getElementById('auth-title');
const nameField = document.getElementById('name-field');
const authBtn = document.getElementById('auth-btn');
const authSwitchText = document.getElementById('auth-switch-text');
const authSwitchLink = document.getElementById('auth-switch-link');
const userNameEl = document.getElementById('user-name');
const resultsContainer = document.getElementById('results-container');
const resultsContent = document.getElementById('results-content');
const scanLoading = document.getElementById('scan-loading');

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
  // Check for stored token
  chrome.runtime.sendMessage({ action: 'getToken' }, async (response) => {
    token = response?.token;
    
    if (token) {
      // Verify token is still valid
      try {
        const user = await apiRequest('GET', '/auth/me');
        showMainApp(user);
      } catch (error) {
        token = null;
        chrome.runtime.sendMessage({ action: 'clearToken' });
        showAuth();
      }
    } else {
      showAuth();
    }
    
    loadingEl.classList.add('hidden');
  });
  
  // Check for quick scan data
  chrome.storage.local.get(['quickScanUrl', 'quickScanText'], (result) => {
    if (result.quickScanUrl) {
      document.getElementById('quick-input').value = result.quickScanUrl;
      document.getElementById('quick-type').value = 'url';
      chrome.storage.local.remove(['quickScanUrl']);
    }
    if (result.quickScanText) {
      document.getElementById('quick-input').value = result.quickScanText;
      chrome.storage.local.remove(['quickScanText']);
    }
  });
  
  setupEventListeners();
});

// API Request Helper
async function apiRequest(method, endpoint, data = null) {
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

// Show Auth Screen
function showAuth() {
  authContainer.classList.remove('hidden');
  mainContainer.classList.add('hidden');
}

// Show Main App
function showMainApp(user) {
  authContainer.classList.add('hidden');
  mainContainer.classList.remove('hidden');
  userNameEl.textContent = user.name || user.email;
}

// Toggle Auth Mode
function toggleAuthMode() {
  isSignUp = !isSignUp;
  
  if (isSignUp) {
    authTitle.textContent = 'Create Account';
    nameField.classList.remove('hidden');
    authBtn.textContent = 'Sign Up';
    authSwitchText.textContent = 'Already have an account?';
    authSwitchLink.textContent = 'Sign In';
  } else {
    authTitle.textContent = 'Sign In';
    nameField.classList.add('hidden');
    authBtn.textContent = 'Sign In';
    authSwitchText.textContent = "Don't have an account?";
    authSwitchLink.textContent = 'Sign Up';
  }
}

// Handle Auth
async function handleAuth() {
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const name = document.getElementById('name').value.trim();
  
  if (!email || !password) {
    showError('Please fill in all fields');
    return;
  }
  
  if (isSignUp && !name) {
    showError('Please enter your name');
    return;
  }
  
  authBtn.disabled = true;
  authBtn.textContent = isSignUp ? 'Creating...' : 'Signing in...';
  
  try {
    const endpoint = isSignUp ? '/auth/register' : '/auth/login';
    const data = isSignUp ? { name, email, password } : { email, password };
    
    const response = await apiRequest('POST', endpoint, data);
    
    token = response.token;
    chrome.runtime.sendMessage({ action: 'setToken', token: token });
    
    showMainApp(response.user);
  } catch (error) {
    showError(error.message);
  }
  
  authBtn.disabled = false;
  authBtn.textContent = isSignUp ? 'Sign Up' : 'Sign In';
}

// Handle Logout
function handleLogout() {
  token = null;
  chrome.runtime.sendMessage({ action: 'clearToken' });
  showAuth();
  resultsContainer.classList.add('hidden');
}

// Setup Event Listeners
function setupEventListeners() {
  // Auth
  authSwitchLink.addEventListener('click', (e) => {
    e.preventDefault();
    toggleAuthMode();
  });
  
  authBtn.addEventListener('click', handleAuth);
  
  document.getElementById('password').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleAuth();
  });
  
  // Logout
  document.getElementById('logout-btn').addEventListener('click', handleLogout);
  
  // Tool Navigation
  document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tool-panel').forEach(p => p.classList.remove('active'));
      
      btn.classList.add('active');
      document.getElementById(`${btn.dataset.tool}-tool`).classList.add('active');
    });
  });
  
  // Quick Actions
  document.querySelector('[data-action="scan-current"]').addEventListener('click', async () => {
    chrome.runtime.sendMessage({ action: 'getCurrentTab' }, (response) => {
      if (response?.url) {
        document.getElementById('quick-input').value = response.url;
        document.getElementById('quick-type').value = 'url';
      }
    });
  });
  
  // Scan Buttons
  document.getElementById('quick-scan-btn').addEventListener('click', handleQuickScan);
  document.getElementById('domain-scan-btn').addEventListener('click', handleDomainScan);
  document.getElementById('crypto-scan-btn').addEventListener('click', handleCryptoScan);
  document.getElementById('darkweb-scan-btn').addEventListener('click', handleDarkWebScan);
  
  // Clear Results
  document.getElementById('clear-results').addEventListener('click', () => {
    resultsContainer.classList.add('hidden');
  });
}

// Show Loading
function showLoading() {
  scanLoading.classList.remove('hidden');
}

// Hide Loading
function hideLoading() {
  scanLoading.classList.add('hidden');
}

// Show Error
function showError(message) {
  // Simple alert for now, could be improved with toast
  alert(message);
}

// Show Results
function showResults(html) {
  resultsContent.innerHTML = html;
  resultsContainer.classList.remove('hidden');
}

// Handle Quick Scan
async function handleQuickScan() {
  const input = document.getElementById('quick-input').value.trim();
  const type = document.getElementById('quick-type').value;
  
  if (!input) {
    showError('Please enter something to analyze');
    return;
  }
  
  showLoading();
  
  try {
    let endpoint, data;
    let detectedType = type;
    
    // Auto-detect type
    if (type === 'auto') {
      if (input.includes('@')) detectedType = 'email';
      else if (input.match(/^(0x[a-fA-F0-9]{40}|[13][a-zA-HJ-NP-Z0-9]{25,34}|bc1[a-zA-HJ-NP-Z0-9]{25,62})$/)) detectedType = 'crypto';
      else if (input.match(/^https?:\/\//) || input.match(/\.[a-z]{2,}$/i)) detectedType = 'url';
      else detectedType = 'domain';
    }
    
    // Route to appropriate endpoint
    switch (detectedType) {
      case 'crypto':
        endpoint = '/tools/crypto-check';
        data = { address: input, chain: 'auto' };
        break;
      case 'email':
        endpoint = '/tools/email-verify';
        data = { emails: [input] };
        break;
      case 'url':
      case 'domain':
      default:
        endpoint = '/tools/darkweb-check';
        data = { query: input, check_type: detectedType === 'email' ? 'email' : 'url' };
        break;
    }
    
    const response = await apiRequest('POST', endpoint, data);
    displayResults(detectedType, response.results);
  } catch (error) {
    showError(error.message);
  }
  
  hideLoading();
}

// Handle Domain Scan
async function handleDomainScan() {
  const input = document.getElementById('domain-input').value.trim();
  
  if (!input) {
    showError('Please enter domain(s)');
    return;
  }
  
  const domains = input.split('\n').map(d => d.trim()).filter(Boolean);
  
  showLoading();
  
  try {
    const response = await apiRequest('POST', '/tools/domain-check', { domains });
    displayDomainResults(response.results);
  } catch (error) {
    showError(error.message);
  }
  
  hideLoading();
}

// Handle Crypto Scan
async function handleCryptoScan() {
  const address = document.getElementById('crypto-input').value.trim();
  const chain = document.getElementById('crypto-chain').value;
  
  if (!address) {
    showError('Please enter a crypto address');
    return;
  }
  
  showLoading();
  
  try {
    const response = await apiRequest('POST', '/tools/crypto-check', { address, chain });
    displayCryptoResults(response.results);
  } catch (error) {
    showError(error.message);
  }
  
  hideLoading();
}

// Handle Dark Web Scan
async function handleDarkWebScan() {
  const query = document.getElementById('darkweb-input').value.trim();
  const checkType = document.getElementById('darkweb-type').value;
  
  if (!query) {
    showError('Please enter a query');
    return;
  }
  
  showLoading();
  
  try {
    const response = await apiRequest('POST', '/tools/darkweb-check', { query, check_type: checkType });
    displayDarkWebResults(response.results);
  } catch (error) {
    showError(error.message);
  }
  
  hideLoading();
}

// Display Results Functions
function displayResults(type, results) {
  let html = '';
  
  if (type === 'crypto') {
    displayCryptoResults(results);
    return;
  }
  
  if (type === 'email') {
    displayEmailResults(results);
    return;
  }
  
  // Default to dark web results display
  displayDarkWebResults(results);
}

function displayDomainResults(results) {
  let html = '<div class="results-list">';
  
  results.forEach(r => {
    const status = r.status === 'active' ? 'success' : 'danger';
    html += `
      <div class="result-card">
        <div class="result-header">
          <span class="result-title">${r.domain}</span>
          <span class="result-badge ${status}">${r.status}</span>
        </div>
        <div class="result-detail">DNS: ${r.dns ? '✓' : '✕'} | SSL: ${r.ssl ? '✓' : '✕'} | HTTP: ${r.http ? '✓' : '✕'}</div>
        ${r.details?.ip ? `<div class="result-detail">IP: ${r.details.ip}</div>` : ''}
      </div>
    `;
  });
  
  html += '</div>';
  showResults(html);
}

function displayEmailResults(results) {
  let html = '<div class="results-list">';
  
  results.forEach(r => {
    const risk = r.risk === 'low' ? 'success' : r.risk === 'medium' ? 'warning' : 'danger';
    html += `
      <div class="result-card">
        <div class="result-header">
          <span class="result-title">${r.email}</span>
          <span class="result-badge ${risk}">${r.risk} risk</span>
        </div>
        <div class="result-detail">Score: ${r.score}/100</div>
        <div class="result-detail">Format: ${r.valid_format ? '✓' : '✕'} | MX: ${r.mx_records ? '✓' : '✕'} | Disposable: ${r.disposable ? 'Yes' : 'No'}</div>
      </div>
    `;
  });
  
  html += '</div>';
  showResults(html);
}

function displayCryptoResults(results) {
  const riskLevel = results.ai_analysis?.risk_level || 'unknown';
  const riskClass = riskLevel === 'low' ? 'success' : riskLevel === 'medium' ? 'warning' : 'danger';
  
  let html = `
    <div class="result-card">
      <div class="result-header">
        <span class="result-title">${results.chain?.toUpperCase() || 'Unknown'} Address</span>
        <span class="result-badge ${results.valid_format ? 'success' : 'danger'}">${results.valid_format ? 'Valid' : 'Invalid'}</span>
      </div>
      <div class="result-detail" style="word-break: break-all;">${results.address}</div>
      ${results.balance_formatted ? `<div class="result-detail"><strong>Balance:</strong> ${results.balance_formatted}</div>` : ''}
      ${results.explorer_url ? `<div class="result-detail"><a href="${results.explorer_url}" target="_blank" style="color: var(--accent-cyan);">View on Explorer →</a></div>` : ''}
    </div>
  `;
  
  if (results.ai_analysis) {
    html += `
      <div class="result-card">
        <div class="result-header">
          <span class="result-title">Risk Assessment</span>
          <span class="result-badge ${riskClass}">${riskLevel}</span>
        </div>
        <div class="result-detail"><strong>Score:</strong> ${results.ai_analysis.risk_score || 0}/100</div>
        <div class="result-detail"><strong>Wallet Type:</strong> ${results.ai_analysis.wallet_type_guess || 'Unknown'}</div>
        ${results.ai_analysis.summary ? `<div class="result-detail">${results.ai_analysis.summary}</div>` : ''}
      </div>
    `;
  }
  
  showResults(html);
}

function displayDarkWebResults(results) {
  const threatClass = results.threat_level === 'low' ? 'success' : 
                      results.threat_level === 'medium' ? 'warning' : 'danger';
  
  let html = `
    <div class="result-card">
      <div class="result-header">
        <span class="result-title">Threat Analysis</span>
        <span class="result-badge ${threatClass}">${results.threat_level}</span>
      </div>
      <div class="result-detail"><strong>Threat Score:</strong> ${results.threat_score}/100</div>
      <div class="result-detail"><strong>SSL:</strong> ${results.has_ssl ? '✓ Secure' : '✕ Insecure'}</div>
    </div>
  `;
  
  if (results.scam_indicators?.length > 0) {
    html += `
      <div class="result-card" style="border-color: rgba(255,46,46,0.2);">
        <div class="result-header">
          <span class="result-title" style="color: var(--accent-red);">⚠ Scam Indicators</span>
        </div>
        <ul class="result-list">
          ${results.scam_indicators.map(i => `<li>${i}</li>`).join('')}
        </ul>
      </div>
    `;
  }
  
  if (results.legitimate_indicators?.length > 0) {
    html += `
      <div class="result-card" style="border-color: rgba(0,255,148,0.2);">
        <div class="result-header">
          <span class="result-title" style="color: var(--accent-green);">✓ Legitimate Indicators</span>
        </div>
        <ul class="result-list">
          ${results.legitimate_indicators.map(i => `<li>${i}</li>`).join('')}
        </ul>
      </div>
    `;
  }
  
  if (results.ai_analysis?.summary) {
    html += `
      <div class="result-card">
        <div class="result-header">
          <span class="result-title">AI Analysis</span>
        </div>
        <div class="result-detail">${results.ai_analysis.summary}</div>
      </div>
    `;
  }
  
  showResults(html);
}
