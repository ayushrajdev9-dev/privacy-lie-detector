const KNOWN_TRACKERS = {
  advertising_broker: {
    label: 'Ad Tech / Data Broker',
    domains: [
      'doubleclick.net', 'googlesyndication.com', 'googleadservices.com',
      'facebook.com/tr', 'connect.facebook.net', 'analytics.tiktok.com',
      'criteo.com', 'taboola.com', 'outbrain.com', 'adnxs.com', 'pubmatic.com',
      'amazon-adsystem.com', 'adsrvr.org', 'px.ads.linkedin.com', 'ct.pinterest.com'
    ]
  },
  session_replay: {
    label: 'Session Replay',
    domains: ['hotjar.com', 'fullstory.com', 'clarity.ms', 'logrocket.com', 'mouseflow.com']
  },
  fingerprinting: {
    label: 'Fingerprinting',
    domains: ['fpjs.io', 'fingerprint.com', 'fingerprintjs.com', 'datadome.co', 'perimeterx.net']
  },
  cross_site_analytics: {
    label: '3rd-Party Analytics',
    domains: ['google-analytics.com', 'googletagmanager.com', 'mixpanel.com', 'amplitude.com', 'segment.io']
  }
};

const OFFLINE_PROMISE_RULES = [
  {
    id: 'no_data_selling',
    title: 'Promises Not to Sell Data',
    re: /\b(?:do\s+not|don't|never|will\s+not)\s+sell\s+(?:your\s+)?(?:personal\s+)?(?:data|information)\b/i
  },
  {
    id: 'no_third_party_sharing',
    title: 'Promises No Third-Party Sharing',
    re: /\b(?:do\s+not|don't|never|will\s+not)\s+share\s+(?:your\s+)?(?:personal\s+)?(?:data|information)\s+with\s+third\s+parties\b/i
  },
  {
    id: 'no_ad_tracking',
    title: 'Promises No Targeted Ad Tracking',
    re: /\b(?:do\s+not|don't|never)\s+(?:use|serve|engage\s+in)\s+(?:targeted|behavioral|personalized)\s+(?:ads|advertising|tracking)\b/i
  },
  {
    id: 'minimal_cookies',
    title: 'Promises Essential / Minimal Cookies Only',
    re: /\b(?:only|strictly)\s+(?:use\s+)?(?:essential|necessary)\s+cookies\b/i
  },
  {
    id: 'no_fingerprinting',
    title: 'Promises No Device Fingerprinting',
    re: /\b(?:do\s+not|don't|never)\s+use\s+(?:device|browser|canvas)?\s*fingerprinting\b/i
  }
];

let currentTelemetry = null;

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function classifyTrackers(requests) {
  const hits = {};
  for (const url of requests || []) {
    const lower = url.toLowerCase();
    for (const [catKey, info] of Object.entries(KNOWN_TRACKERS)) {
      for (const sig of info.domains) {
        if (lower.includes(sig)) {
          if (!hits[catKey]) hits[catKey] = { label: info.label, domains: new Set() };
          hits[catKey].domains.add(sig);
        }
      }
    }
  }
  return hits;
}

function renderQuickAudit(telemetry) {
  currentTelemetry = telemetry;
  const findingsEl = document.getElementById('findings');
  let hostname = '';
  try {
    hostname = new URL(telemetry.url).hostname;
  } catch {
    hostname = telemetry.url || 'Unsupported page';
  }
  document.getElementById('siteHost').textContent = hostname;

  if (!telemetry.url || !telemetry.url.startsWith('http')) {
    document.getElementById('scoreNum').textContent = '--';
    document.getElementById('verdictLabel').textContent = 'Open a website to audit';
    findingsEl.innerHTML = '';
    return;
  }

  const hits = classifyTrackers(telemetry.requests);
  const trackerCount = Object.values(hits).reduce((acc, item) => acc + item.domains.size, 0);
  const fpCount = (telemetry.fingerprints || []).length;
  const dpCount = (telemetry.darkPatterns || []).length;

  const score = Math.max(10, 100 - trackerCount * 10 - fpCount * 10 - dpCount * 12);
  const color = score >= 80 ? '#10b981' : score >= 55 ? '#f59e0b' : '#ef4444';

  document.getElementById('scoreNum').textContent = score;
  document.getElementById('scoreNum').style.color = color;
  document.getElementById('verdictLabel').textContent =
    score >= 80 ? 'LOW TRACKING' : score >= 55 ? 'MODERATE TRACKING' : 'HEAVY TRACKING';

  const cards = [];
  for (const item of Object.values(hits)) {
    cards.push(`
      <div class="card danger">
        <strong>${escapeHtml(item.label)}</strong>
        <div>${[...item.domains].map((d) => `<span class="pill">${escapeHtml(d)}</span>`).join('')}</div>
      </div>`);
  }

  for (const fp of telemetry.fingerprints || []) {
    cards.push(`
      <div class="card danger">
        <strong>Fingerprinting API: ${escapeHtml(fp.api)}</strong>
        <div class="muted">Called ${escapeHtml(fp.count)} time(s) on this page.</div>
      </div>`);
  }

  for (const dp of telemetry.darkPatterns || []) {
    cards.push(`
      <div class="card warn">
        <strong>Dark Pattern: ${escapeHtml(dp.title)}</strong>
        <div class="muted">${escapeHtml(dp.evidence)}</div>
      </div>`);
  }

  if (cards.length === 0) {
    cards.push(`
      <div class="card safe">
        <strong>Clean Live Traffic</strong>
        <div class="muted">No known trackers, fingerprinting, or dark patterns detected yet.</div>
      </div>`);
  }

  findingsEl.innerHTML = cards.join('');
}

function renderFullReport(report, modeText = 'Policy Checked') {
  const color = report.truthScore >= 80 ? '#10b981' : report.truthScore >= 55 ? '#f59e0b' : '#ef4444';
  document.getElementById('scoreNum').textContent = report.truthScore;
  document.getElementById('scoreNum').style.color = color;
  document.getElementById('verdictLabel').textContent = `${report.verdictLabel} (Grade ${report.grade})`;
  document.getElementById('modeBadge').textContent = modeText;

  const findingsEl = document.getElementById('findings');
  const cards = [];

  for (const lie of report.liesCaught || []) {
    cards.push(`
      <div class="card danger">
        <strong>LIE CAUGHT: ${escapeHtml(lie.promiseTitle)}</strong>
        <div class="muted" style="margin-top:4px;">Promised: "${escapeHtml(lie.promiseQuote)}"</div>
        <div style="margin-top:4px; color:#fca5a5;">Reality: ${escapeHtml(lie.realityTitle)} (${escapeHtml(lie.realityEvidence)})</div>
      </div>`);
  }

  if (cards.length === 0) {
    cards.push(`
      <div class="card safe">
        <strong>No Direct Policy Contradictions</strong>
        <div class="muted">${
          report.policy?.found
            ? `Checked ${report.policy.promises.length} policy promise(s) against live traffic.`
            : 'No readable Privacy Policy found on site.'
        }</div>
      </div>`);
  }

  findingsEl.innerHTML = cards.join('');
}

async function runOfflinePolicyAudit(telemetry) {
  let policyText = '';
  if (telemetry.policyUrl) {
    try {
      const resp = await fetch(telemetry.policyUrl);
      if (resp.ok) {
        const html = await resp.text();
        policyText = html
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
      }
    } catch {
      // ignore
    }
  }

  const sentences = policyText.split(/(?<=[.!?])\s+/).filter((s) => s.length >= 12 && s.length <= 500);
  const promises = [];
  for (const rule of OFFLINE_PROMISE_RULES) {
    const match = sentences.find((s) => rule.re.test(s));
    if (match) promises.push({ id: rule.id, title: rule.title, quote: match });
  }

  const hits = classifyTrackers(telemetry.requests);
  const adDomains = [...(hits.advertising_broker?.domains || [])];
  const analyticsDomains = [...(hits.cross_site_analytics?.domains || [])];
  const replayDomains = [...(hits.session_replay?.domains || [])];
  const fpDomains = [...(hits.fingerprinting?.domains || [])];
  const fpApis = (telemetry.fingerprints || []).map((f) => f.api);

  const liesCaught = [];
  for (const p of promises) {
    if (p.id === 'no_data_selling' && adDomains.length > 0) {
      liesCaught.push({
        promiseTitle: p.title,
        promiseQuote: p.quote,
        realityTitle: `Fired ${adDomains.length} Ad-Tech tracker(s)`,
        realityEvidence: adDomains.join(', ')
      });
    } else if (p.id === 'no_third_party_sharing' && (adDomains.length || analyticsDomains.length || replayDomains.length)) {
      const all = [...new Set([...adDomains, ...analyticsDomains, ...replayDomains])];
      liesCaught.push({
        promiseTitle: p.title,
        promiseQuote: p.quote,
        realityTitle: `Shared telemetry with ${all.length} 3rd-party domain(s)`,
        realityEvidence: all.join(', ')
      });
    } else if (p.id === 'no_ad_tracking' && adDomains.length > 0) {
      liesCaught.push({
        promiseTitle: p.title,
        promiseQuote: p.quote,
        realityTitle: 'Active ad-tracking pixels detected',
        realityEvidence: adDomains.join(', ')
      });
    } else if (p.id === 'no_fingerprinting' && (fpDomains.length > 0 || fpApis.length > 0)) {
      liesCaught.push({
        promiseTitle: p.title,
        promiseQuote: p.quote,
        realityTitle: 'Device fingerprinting active',
        realityEvidence: [...fpDomains, ...fpApis].join(', ')
      });
    }
  }

  const trackerCount = adDomains.length + analyticsDomains.length + replayDomains.length + fpDomains.length;
  const truthScore = Math.max(
    0,
    Math.min(100, 100 - liesCaught.length * 24 - trackerCount * 5 - (telemetry.darkPatterns?.length || 0) * 8)
  );
  const grade = truthScore >= 90 ? 'A' : truthScore >= 75 ? 'B' : truthScore >= 60 ? 'C' : truthScore >= 40 ? 'D' : 'F';
  const verdictLabel = truthScore >= 75 ? 'MOSTLY TRUTHFUL' : truthScore >= 45 ? 'MISLEADING' : 'DECEPTIVE / LYING';

  return {
    truthScore,
    grade,
    verdictLabel,
    policy: { found: policyText.length > 80, promises },
    liesCaught
  };
}

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const activeTab = tabs[0];
  if (!activeTab) return;
  chrome.runtime.sendMessage({ type: 'GET_TAB_TELEMETRY', tabId: activeTab.id }, (telemetry) => {
    if (chrome.runtime.lastError || !telemetry) return;
    renderQuickAudit(telemetry);
  });
});

document.getElementById('deepCheckBtn').addEventListener('click', async () => {
  if (!currentTelemetry?.url) return;
  const btn = document.getElementById('deepCheckBtn');
  btn.textContent = 'Checking Privacy Policy...';
  btn.disabled = true;

  try {
    const res = await fetch('http://localhost:3456/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: currentTelemetry.url,
        policyUrl: currentTelemetry.policyUrl,
        telemetry: currentTelemetry
      })
    });
    if (!res.ok) throw new Error('Backend error');
    const report = await res.json();
    renderFullReport(report, 'Full Backend Audit');
  } catch {
    const offlineReport = await runOfflinePolicyAudit(currentTelemetry);
    renderFullReport(offlineReport, 'Offline Extension Audit');
  } finally {
    btn.textContent = 'Compare vs. Privacy Policy';
    btn.disabled = false;
  }
});
