/**
 * Known tracker, ad-tech, data-broker, session-replay, and fingerprinting domains.
 * Shared by both the Node.js scanner and the Chrome Extension.
 */

export const TRACKER_CATEGORIES = {
  advertising_broker: {
    label: 'Ad Tech & Data Brokers',
    severity: 'high',
    riskWeight: 18,
    description: 'Cross-site ad targeting, real-time bidding, or personal data brokerage.',
    domains: [
      'doubleclick.net',
      'googlesyndication.com',
      'googleadservices.com',
      'adservice.google.com',
      'facebook.com/tr',
      'connect.facebook.net',
      'pixel.facebook.com',
      'analytics.tiktok.com',
      'criteo.com',
      'criteo.net',
      'taboola.com',
      'outbrain.com',
      'adnxs.com',
      'pubmatic.com',
      'rubiconproject.com',
      'openx.net',
      'adsrvr.org',
      'rlcdn.com',
      'crwdcntrl.net',
      'bluekai.com',
      'amazon-adsystem.com',
      'sc-static.net',
      'ct.pinterest.com',
      'px.ads.linkedin.com',
      'ads-twitter.com',
      'analytics.twitter.com',
      'casalemedia.com',
      'demdex.net',
      'krxd.net',
      'exelator.com',
      'tapad.com',
      'bidswitch.net',
      'quantserve.com',
      'scorecardresearch.com',
      'yahoo.com/p.gif'
    ]
  },
  session_replay: {
    label: 'Session Replay & Heatmaps',
    severity: 'high',
    riskWeight: 16,
    description: 'Records DOM interactions, mouse movements, scrolling, or form inputs.',
    domains: [
      'hotjar.com',
      'hotjar.io',
      'fullstory.com',
      'clarity.ms',
      'logrocket.com',
      'logrocket.io',
      'smartlook.com',
      'mouseflow.com',
      'luckyorange.com',
      'crazyegg.com',
      'inspectlet.com',
      'contentsquare.net'
    ]
  },
  fingerprinting: {
    label: 'Device Fingerprinting',
    severity: 'critical',
    riskWeight: 22,
    description: 'Identifies your device across sessions without cookies using hardware/browser traits.',
    domains: [
      'fpjs.io',
      'fpnpmcdn.net',
      'fingerprintjs.com',
      'fingerprint.com',
      'online-metrix.net',
      'perimeterx.net',
      'datadome.co',
      'siftscience.com',
      'sift.com',
      'iovation.com'
    ]
  },
  cross_site_analytics: {
    label: 'Third-Party Analytics & Profiling',
    severity: 'medium',
    riskWeight: 8,
    description: 'Tracks user behavior, funnels, and identity across pages or apps.',
    domains: [
      'google-analytics.com',
      'googletagmanager.com',
      'analytics.google.com',
      'mixpanel.com',
      'amplitude.com',
      'segment.io',
      'segment.com',
      'heapanalytics.com',
      'posthog.com',
      'hs-analytics.net',
      'hs-scripts.com',
      'intercom.io',
      'braze.com',
      'appsflyer.com',
      'branch.io',
      'adjust.com',
      'klaviyo.com',
      'omtrdc.net',
      'newrelic.com',
      'sentry.io'
    ]
  }
};

export const SUSPICIOUS_PATH_PATTERNS = [
  /\/tr(\?|$)/i,
  /\/pixel(\.|\/|\?|$)/i,
  /\/collect(\?|$)/i,
  /\/beacon(\?|$)/i,
  /\/telemetry/i,
  /\/fingerprint/i,
  /\/analytics\.js/i,
  /\/fbevents\.js/i,
  /\/gtm\.js/i
];

/**
 * Extract registrable root domain (heuristic for common TLDs).
 */
export function getRootDomain(hostname = '') {
  const clean = hostname.toLowerCase().replace(/^www\./, '').split(':')[0];
  const parts = clean.split('.').filter(Boolean);
  if (parts.length <= 2) return clean;
  const twoPartTlds = new Set(['co.uk', 'co.in', 'com.au', 'co.jp', 'org.uk', 'com.br']);
  const lastTwo = parts.slice(-2).join('.');
  if (twoPartTlds.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

/**
 * Classify a network request URL relative to the scanned site's hostname.
 */
export function classifyRequest(requestUrl, siteHostname) {
  let parsed;
  try {
    parsed = new URL(requestUrl);
  } catch {
    return { isThirdParty: false, category: null, matchedSignature: null, suspiciousPath: false };
  }

  const reqHost = parsed.hostname.toLowerCase();
  const siteRoot = getRootDomain(siteHostname);
  const reqRoot = getRootDomain(reqHost);
  const isThirdParty = Boolean(siteRoot && reqRoot && reqRoot !== siteRoot);
  const fullCheck = `${reqHost}${parsed.pathname}`.toLowerCase();

  for (const [categoryKey, info] of Object.entries(TRACKER_CATEGORIES)) {
    for (const sig of info.domains) {
      if (sig.includes('/')) {
        if (fullCheck.includes(sig)) {
          return { isThirdParty, category: categoryKey, matchedSignature: sig, suspiciousPath: true };
        }
      } else if (reqHost === sig || reqHost.endsWith(`.${sig}`)) {
        return { isThirdParty, category: categoryKey, matchedSignature: sig, suspiciousPath: false };
      }
    }
  }

  const suspiciousPath = SUSPICIOUS_PATH_PATTERNS.some((re) => re.test(parsed.pathname + parsed.search));
  return {
    isThirdParty,
    category: null,
    matchedSignature: null,
    suspiciousPath: isThirdParty && suspiciousPath
  };
}
