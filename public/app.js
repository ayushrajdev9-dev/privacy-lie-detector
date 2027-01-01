const scanForm = document.getElementById('scanForm');
const urlInput = document.getElementById('urlInput');
const loadingBanner = document.getElementById('loadingBanner');
const errorBanner = document.getElementById('errorBanner');
const emptyState = document.getElementById('emptyState');
const resultsSection = document.getElementById('resultsSection');

const webPanel = document.getElementById('webPanel');
const appPanel = document.getElementById('appPanel');
const manualPanel = document.getElementById('manualPanel');

const aiModal = document.getElementById('aiModal');
const openAiModalBtn = document.getElementById('openAiModalBtn');
const closeAiModalBtn = document.getElementById('closeAiModalBtn');
const saveAiBtn = document.getElementById('saveAiBtn');

let lastReport = null;

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Mode Switcher
document.querySelectorAll('.mode-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.mode-tab').forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    const mode = tab.getAttribute('data-mode');
    webPanel.classList.toggle('hidden', mode !== 'web');
    appPanel.classList.toggle('hidden', mode !== 'app');
    manualPanel.classList.toggle('hidden', mode !== 'manual');
  });
});

// AI Settings Modal
function getLlmConfig() {
  try {
    const raw = localStorage.getItem('pld_llm_config');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function loadLlmModalFields() {
  const cfg = getLlmConfig() || {};
  document.getElementById('llmProvider').value = cfg.provider || '';
  document.getElementById('llmApiKey').value = cfg.apiKey || '';
  document.getElementById('llmModel').value = cfg.model || '';
  document.getElementById('llmBaseUrl').value = cfg.baseUrl || '';
}

openAiModalBtn.addEventListener('click', () => {
  loadLlmModalFields();
  aiModal.classList.remove('hidden');
});

closeAiModalBtn.addEventListener('click', () => aiModal.classList.add('hidden'));

saveAiBtn.addEventListener('click', () => {
  const provider = document.getElementById('llmProvider').value.trim();
  const apiKey = document.getElementById('llmApiKey').value.trim();
  const model = document.getElementById('llmModel').value.trim();
  const baseUrl = document.getElementById('llmBaseUrl').value.trim();

  if (!provider) {
    localStorage.removeItem('pld_llm_config');
  } else {
    localStorage.setItem('pld_llm_config', JSON.stringify({ provider, apiKey, model, baseUrl }));
  }
  aiModal.classList.add('hidden');
});

// Instant Demos & Scans
document.querySelectorAll('[data-demo]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const demoUrl = btn.getAttribute('data-demo');
    urlInput.value = demoUrl;
    runScan(demoUrl);
  });
});

scanForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const url = urlInput.value.trim();
  if (url) runScan(url);
});

document.getElementById('demoAppBtn').addEventListener('click', () => {
  document.getElementById('appNameInput').value = 'FitTrack Pro';
  document.getElementById('appPathInput').value = '';
  document.getElementById('appManifestInput').value = [
    'com.facebook.appevents.AppEventsLogger',
    'com.appsflyer.AppsFlyerLib',
    'com.google.android.gms.ads.AdView',
    'android.permission.ACCESS_FINE_LOCATION',
    'android.permission.READ_CONTACTS'
  ].join('\n');
  document.getElementById('appPolicyInput').value = [
    'FitTrack Pro respects your privacy.',
    'We do not sell your personal data to anyone.',
    'We do not share your personal information with third parties.',
    'We do not use targeted advertising or behavioral tracking.'
  ].join(' ');
});

document.getElementById('runAppBtn').addEventListener('click', async () => {
  const appName = document.getElementById('appNameInput').value.trim() || 'Mobile App';
  const targetPath = document.getElementById('appPathInput').value.trim();
  const manifestText = document.getElementById('appManifestInput').value.trim();
  const policyText = document.getElementById('appPolicyInput').value.trim();

  setLoading(true);
  try {
    const res = await fetch('/api/scan-app', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        appName,
        targetPath,
        manifestText,
        policyText,
        llmConfig: getLlmConfig()
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'App audit failed');
    renderReport(data);
  } catch (err) {
    showError(err.message);
  } finally {
    setLoading(false);
  }
});

document.getElementById('runManualBtn').addEventListener('click', async () => {
  const policyText = document.getElementById('manualPolicy').value.trim();
  const rawDomains = document.getElementById('manualDomains').value.trim();
  const requests = rawDomains
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  setLoading(true);
  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: urlInput.value.trim() || 'https://manual-audit.local',
        policyText,
        telemetry: { requests },
        llmConfig: getLlmConfig()
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Analysis failed');
    renderReport(data);
  } catch (err) {
    showError(err.message);
  } finally {
    setLoading(false);
  }
});

async function runScan(url) {
  setLoading(true);
  try {
    const res = await fetch('/api/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, llmConfig: getLlmConfig() })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Scan failed');
    renderReport(data);
  } catch (err) {
    showError(err.message);
  } finally {
    setLoading(false);
  }
}

function setLoading(isLoading) {
  errorBanner.classList.add('hidden');
  if (isLoading) {
    emptyState.classList.add('hidden');
    loadingBanner.classList.remove('hidden');
    resultsSection.classList.add('hidden');
  } else {
    loadingBanner.classList.add('hidden');
  }
}

function showError(msg) {
  errorBanner.textContent = `Audit failed: ${msg}`;
  errorBanner.classList.remove('hidden');
}

function scoreColor(score) {
  if (score >= 85) return '#059669';
  if (score >= 60) return '#B45309';
  return '#DC2626';
}

function pillClass(score) {
  if (score >= 85) return 'pass';
  if (score >= 60) return 'warn';
  return 'lie';
}

const ROUTE_ARROW_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;

function renderReport(r) {
  lastReport = r;
  emptyState.classList.add('hidden');
  resultsSection.classList.remove('hidden');
  refreshHistory();

  const color = scoreColor(r.truthScore);
  const pClass = pillClass(r.truthScore);

  const scoreEl = document.getElementById('scoreValue');
  scoreEl.textContent = r.truthScore;
  scoreEl.style.color = color;

  const gradeBadge = document.getElementById('gradeBadge');
  gradeBadge.textContent = `GRADE ${r.grade}`;
  gradeBadge.className = `signal-pill ${pClass}`;

  const liesPill = document.getElementById('liesCountPill');
  liesPill.textContent = `${r.liesCaught.length} ${r.liesCaught.length === 1 ? 'LIE' : 'LIES'} CAUGHT`;
  liesPill.className = `signal-pill ${r.liesCaught.length > 0 ? 'lie' : 'pass'}`;

  document.getElementById('verdictLabel').textContent = r.verdictLabel;
  document.getElementById('scannedUrlText').textContent = r.url;

  const policyMeta = r.policy?.found
    ? `Privacy Policy: ${r.policy.wordCount} words (~${r.policy.readingMinutes} min read) • ${r.policy.promises.length} explicit promise(s) extracted`
    : 'No readable Privacy Policy found on target';
  document.getElementById('policyMetaText').textContent = policyMeta;

  const scanNoteEl = document.getElementById('scanNoteText');
  if (r.scanNote) {
    scanNoteEl.textContent = r.scanNote;
    scanNoteEl.classList.remove('hidden');
  } else {
    scanNoteEl.classList.add('hidden');
  }

  document.getElementById('statThirdParty').textContent = r.telemetrySummary.thirdPartyDomainCount;
  document.getElementById('statCookies').textContent = `${r.telemetrySummary.cookieCount} (${r.telemetrySummary.thirdPartyCookieCount} 3P)`;
  document.getElementById('statDarkPatterns').textContent = r.darkPatterns.length;

  // Render Route Ledger rows
  const liesContainer = document.getElementById('liesContainer');
  const rows = [];

  for (const lie of r.liesCaught) {
    rows.push(`
      <div class="ledger-row" role="row">
        <div role="cell"><span class="signal-pill lie">${escapeHtml(lie.severity.toUpperCase())} LIE</span></div>
        <div role="cell" class="promise-quote">"${escapeHtml(lie.promiseQuote)}"</div>
        <div role="cell" class="route-arrow">${ROUTE_ARROW_SVG}</div>
        <div role="cell">
          <div class="reality-title">${escapeHtml(lie.realityTitle)}</div>
          <div class="reality-detail">${escapeHtml(lie.realityEvidence)}</div>
        </div>
      </div>`);
  }

  // Show unviolated promises as PASS rows for completeness
  const liedTitles = new Set(r.liesCaught.map((l) => l.promiseTitle));
  for (const p of r.policy?.promises || []) {
    if (liedTitles.has(p.title)) continue;
    rows.push(`
      <div class="ledger-row" role="row">
        <div role="cell"><span class="signal-pill pass">PASS</span></div>
        <div role="cell" class="promise-quote">"${escapeHtml(p.quotes?.[0] || p.title)}"</div>
        <div role="cell" class="route-arrow pass">${ROUTE_ARROW_SVG}</div>
        <div role="cell"><div class="reality-detail">No contradicting telemetry observed.</div></div>
      </div>`);
  }

  if (rows.length === 0) {
    rows.push(`
      <div class="ledger-row" role="row">
        <div role="cell"><span class="signal-pill warn">NO POLICY</span></div>
        <div role="cell" class="promise-quote">No explicit Privacy Policy promises could be extracted.</div>
        <div role="cell" class="route-arrow">${ROUTE_ARROW_SVG}</div>
        <div role="cell"><div class="reality-detail">Review active trackers and dark patterns below.</div></div>
      </div>`);
  }

  liesContainer.innerHTML = rows.join('');

  // Render Trackers & Fingerprinting
  const trackersContainer = document.getElementById('trackersContainer');
  const trackerItems = [];

  for (const risk of r.undisclosedRisks || []) {
    const sevClass = risk.severity === 'critical' || risk.severity === 'high' ? 'lie' : 'warn';
    trackerItems.push(`
      <div class="evidence-item">
        <div class="evidence-item-head">
          <strong>${escapeHtml(risk.label)}</strong>
          <span class="signal-pill ${sevClass}">${escapeHtml(risk.severity)}</span>
        </div>
        <p>${escapeHtml(risk.description)}</p>
        <div class="domain-list">${risk.domains.map((d) => `<span class="domain-tag">${escapeHtml(d)}</span>`).join('')}</div>
      </div>`);
  }

  for (const fp of r.telemetrySummary?.fingerprintingApis || []) {
    trackerItems.push(`
      <div class="evidence-item">
        <div class="evidence-item-head">
          <strong>Fingerprinting API: ${escapeHtml(fp.api || fp)}</strong>
          <span class="signal-pill lie">ACTIVE</span>
        </div>
        <p>Observed ${escapeHtml(fp.count || 1)} call(s) during page load.</p>
      </div>`);
  }

  if (trackerItems.length === 0) {
    trackerItems.push(`
      <div class="evidence-item">
        <div class="evidence-item-head">
          <strong>Clean Background Network</strong>
          <span class="signal-pill pass">CLEAR</span>
        </div>
        <p>No known ad-tech, session-replay, or fingerprinting trackers detected.</p>
      </div>`);
  }
  trackersContainer.innerHTML = trackerItems.join('');

  // Render Dark Patterns & Loopholes
  const darkContainer = document.getElementById('darkPatternsContainer');
  const dpItems = [];

  for (const dp of r.darkPatterns || []) {
    dpItems.push(`
      <div class="evidence-item">
        <div class="evidence-item-head">
          <strong>${escapeHtml(dp.title)}</strong>
          <span class="signal-pill lie">DARK PATTERN</span>
        </div>
        <p>${escapeHtml(dp.evidence)}</p>
      </div>`);
  }

  for (const lp of r.policy?.loopholes || []) {
    dpItems.push(`
      <div class="evidence-item">
        <div class="evidence-item-head">
          <strong>${escapeHtml(lp.title)}</strong>
          <span class="signal-pill warn">LOOPHOLE</span>
        </div>
        <p>"${escapeHtml(lp.quotes?.[0] || '')}"</p>
      </div>`);
  }

  if (dpItems.length === 0) {
    dpItems.push(`
      <div class="evidence-item">
        <div class="evidence-item-head">
          <strong>No Dark Patterns or Loopholes</strong>
          <span class="signal-pill pass">CLEAR</span>
        </div>
        <p>No manipulative UI traps or broad data-sharing loopholes detected.</p>
      </div>`);
  }
  darkContainer.innerHTML = dpItems.join('');

  // Optional LLM Audit
  const llmPanel = document.getElementById('llmPanel');
  const llmContainer = document.getElementById('llmContainer');
  if (r.llmAudit && !r.llmAudit.error) {
    llmPanel.classList.remove('hidden');
    llmContainer.innerHTML = `
      <div class="evidence-item">
        <strong>AI Verdict</strong>
        <p style="margin-top:6px;">${escapeHtml(r.llmAudit.summary || '')}</p>
        ${(r.llmAudit.contradictions || [])
          .map(
            (c) =>
              `<p style="margin-top:8px;"><strong>${escapeHtml(c.severity || 'risk')}:</strong> ${escapeHtml(
                c.promise
              )} &rarr; ${escapeHtml(c.reality)}</p>`
          )
          .join('')}
      </div>`;
  } else if (r.llmAudit?.error) {
    llmPanel.classList.remove('hidden');
    llmContainer.innerHTML = `<div class="evidence-item"><strong>AI Audit skipped:</strong> <p>${escapeHtml(r.llmAudit.error)}</p></div>`;
  } else {
    llmPanel.classList.add('hidden');
  }
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

document.getElementById('exportJsonBtn').addEventListener('click', () => {
  if (!lastReport) return;
  const host = (lastReport.siteHostname || 'report').replace(/[^a-z0-9.-]+/gi, '_');
  downloadFile(`privacy-audit-${host}.json`, JSON.stringify(lastReport, null, 2), 'application/json');
});

document.getElementById('exportMdBtn').addEventListener('click', () => {
  if (!lastReport) return;
  const r = lastReport;
  const lines = [
    `# Privacy Lie-Detector Report: ${r.url}`,
    `- **Truth Score:** ${r.truthScore}/100 (Grade ${r.grade} — ${r.verdictLabel})`,
    `- **Scanned At:** ${r.scannedAt}`,
    `- **Lies Caught:** ${r.liesCaught.length}`,
    '',
    '## Promise vs. Reality Route Ledger',
    ...(r.liesCaught.length
      ? r.liesCaught.map(
          (l) => `- **${l.promiseTitle}** (${l.severity}): Promised "${l.promiseQuote}" -> Reality: ${l.realityTitle} (${l.realityEvidence})`
        )
      : ['- No direct contradictions caught.']),
    '',
    '## Active Trackers',
    ...(r.undisclosedRisks?.length
      ? r.undisclosedRisks.map((u) => `- **${u.label}**: ${u.domains.join(', ')}`)
      : ['- None']),
    '',
    '## Dark Patterns',
    ...(r.darkPatterns?.length
      ? r.darkPatterns.map((d) => `- **${d.title}**: ${d.evidence}`)
      : ['- None'])
  ];
  const host = (r.siteHostname || 'report').replace(/[^a-z0-9.-]+/gi, '_');
  downloadFile(`privacy-audit-${host}.md`, lines.join('\n'), 'text/markdown');
});

async function refreshHistory() {
  try {
    const res = await fetch('/api/history');
    if (!res.ok) return;
    const data = await res.json();
    const list = data.history || [];
    const panel = document.getElementById('historyPanel');
    const container = document.getElementById('historyList');
    if (!list.length) {
      panel.classList.add('hidden');
      return;
    }
    panel.classList.remove('hidden');
    container.innerHTML = list
      .slice(0, 8)
      .map(
        (item) =>
          `<span class="chip">${escapeHtml(item.siteHostname || item.url)} — ${item.truthScore}/100 (${item.grade})</span>`
      )
      .join('');
  } catch {
    // ignore
  }
}

refreshHistory();
