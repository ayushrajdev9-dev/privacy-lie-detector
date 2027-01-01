import { TRACKER_CATEGORIES, classifyRequest } from './trackerDb.js';
import { parsePrivacyPolicy } from './policyParser.js';

/**
 * Analyze observed runtime telemetry against parsed privacy policy promises.
 * Works both in Node.js backend and browser extension contexts.
 */
export function detectLies({ url = '', policyText = '', telemetry = {} }) {
  let siteHostname = '';
  try {
    siteHostname = new URL(url).hostname;
  } catch {
    siteHostname = String(url);
  }

  const policy = parsePrivacyPolicy(policyText);
  const requests = Array.isArray(telemetry.requests) ? telemetry.requests : [];
  const cookies = Array.isArray(telemetry.cookies) ? telemetry.cookies : [];
  const fingerprints = Array.isArray(telemetry.fingerprints) ? telemetry.fingerprints : [];
  const darkPatterns = Array.isArray(telemetry.darkPatterns) ? telemetry.darkPatterns : [];

  // Classify every observed network request
  const trackerHits = {
    advertising_broker: new Set(),
    session_replay: new Set(),
    fingerprinting: new Set(),
    cross_site_analytics: new Set()
  };
  const thirdPartyDomains = new Set();
  const suspiciousRequests = new Set();

  for (const req of requests) {
    const reqUrl = typeof req === 'string' ? req : req?.url;
    if (!reqUrl) continue;
    const info = classifyRequest(reqUrl, siteHostname);
    if (info.isThirdParty) {
      try {
        thirdPartyDomains.add(new URL(reqUrl).hostname);
      } catch {
        // ignore invalid URL
      }
    }
    if (info.category && trackerHits[info.category]) {
      trackerHits[info.category].add(info.matchedSignature);
    }
    if (info.suspiciousPath) {
      suspiciousRequests.add(reqUrl.slice(0, 120));
    }
  }

  const adDomains = [...trackerHits.advertising_broker];
  const replayDomains = [...trackerHits.session_replay];
  const fpDomains = [...trackerHits.fingerprinting];
  const analyticsDomains = [...trackerHits.cross_site_analytics];

  const thirdPartyCookies = cookies.filter((c) => c.isThirdParty || c.sameSite === 'None');
  const longLivedCookies = cookies.filter((c) => (c.maxAgeDays || 0) > 365);

  const liesCaught = [];
  const promiseMap = new Map(policy.promises.map((p) => [p.id, p]));

  // 1. "Do not sell data" vs Ad Tech / Data Brokers
  if (promiseMap.has('no_data_selling') && adDomains.length > 0) {
    const p = promiseMap.get('no_data_selling');
    liesCaught.push({
      id: 'lie_data_selling',
      severity: 'critical',
      penalty: 28,
      promiseTitle: p.title,
      promiseQuote: p.quotes[0],
      realityTitle: `Fired ${adDomains.length} Ad-Tech / Data-Broker tracker(s)`,
      realityEvidence: `Requests sent to: ${adDomains.join(', ')}`
    });
  }

  // 2. "No third-party sharing" vs third-party trackers/domains
  if (
    promiseMap.has('no_third_party_sharing') &&
    (adDomains.length > 0 || analyticsDomains.length > 0 || replayDomains.length > 0)
  ) {
    const p = promiseMap.get('no_third_party_sharing');
    const combined = [...new Set([...adDomains, ...analyticsDomains, ...replayDomains])];
    liesCaught.push({
      id: 'lie_third_party_sharing',
      severity: 'high',
      penalty: 22,
      promiseTitle: p.title,
      promiseQuote: p.quotes[0],
      realityTitle: `Shared telemetry with ${combined.length} third-party domain(s)`,
      realityEvidence: `Detected: ${combined.join(', ')}`
    });
  }

  // 3. "No targeted ad tracking" vs Ad Tech / Pixels
  if (promiseMap.has('no_ad_tracking') && adDomains.length > 0) {
    const p = promiseMap.get('no_ad_tracking');
    liesCaught.push({
      id: 'lie_ad_tracking',
      severity: 'critical',
      penalty: 25,
      promiseTitle: p.title,
      promiseQuote: p.quotes[0],
      realityTitle: `Active behavioral/ad tracking pixels detected`,
      realityEvidence: `Ad trackers loaded: ${adDomains.join(', ')}`
    });
  }

  // 4. "Essential cookies only" vs tracking/third-party/long-lived cookies
  if (
    promiseMap.has('minimal_cookies') &&
    (thirdPartyCookies.length > 0 || longLivedCookies.length > 2 || adDomains.length > 0)
  ) {
    const p = promiseMap.get('minimal_cookies');
    liesCaught.push({
      id: 'lie_minimal_cookies',
      severity: 'high',
      penalty: 20,
      promiseTitle: p.title,
      promiseQuote: p.quotes[0],
      realityTitle: `Found ${thirdPartyCookies.length} third-party & ${longLivedCookies.length} long-lived (>1yr) cookies`,
      realityEvidence: cookies
        .slice(0, 6)
        .map((c) => `${c.name} (${c.domain || 'first-party'})`)
        .join(', ')
    });
  }

  // 5. "No device fingerprinting" vs Fingerprinting scripts / Canvas / Audio APIs
  if (promiseMap.has('no_fingerprinting') && (fpDomains.length > 0 || fingerprints.length > 0)) {
    const p = promiseMap.get('no_fingerprinting');
    liesCaught.push({
      id: 'lie_fingerprinting',
      severity: 'critical',
      penalty: 28,
      promiseTitle: p.title,
      promiseQuote: p.quotes[0],
      realityTitle: `Active browser/device fingerprinting detected`,
      realityEvidence: [
        fpDomains.length ? `Scripts: ${fpDomains.join(', ')}` : '',
        fingerprints.length ? `APIs called: ${fingerprints.map((f) => f.api || f).join(', ')}` : ''
      ]
        .filter(Boolean)
        .join(' | ')
    });
  }

  // 6. "No session recording" vs Hotjar / FullStory / Clarity
  if (promiseMap.has('no_session_recording') && replayDomains.length > 0) {
    const p = promiseMap.get('no_session_recording');
    liesCaught.push({
      id: 'lie_session_replay',
      severity: 'critical',
      penalty: 26,
      promiseTitle: p.title,
      promiseQuote: p.quotes[0],
      realityTitle: `Session replay / keystroke-DOM recorder active`,
      realityEvidence: `Recorders: ${replayDomains.join(', ')}`
    });
  }

  // Compute Truth Score (starts at 100, deducts for lies, undisclosed trackers, loopholes, dark patterns)
  let score = 100;

  for (const lie of liesCaught) {
    score -= lie.penalty;
  }

  if (!policy.found) {
    score -= 20;
  }

  // Undisclosed or heavy tracking penalties (capped so score stays meaningful)
  const undisclosedRisks = [];
  for (const [catKey, domainsSet] of Object.entries(trackerHits)) {
    if (domainsSet.size > 0) {
      const catInfo = TRACKER_CATEGORIES[catKey];
      const weight = Math.min(catInfo.riskWeight, domainsSet.size * 6);
      score -= Math.round(weight * 0.65);
      undisclosedRisks.push({
        category: catKey,
        label: catInfo.label,
        severity: catInfo.severity,
        domains: [...domainsSet],
        description: catInfo.description
      });
    }
  }

  if (fingerprints.length > 0) {
    score -= Math.min(18, fingerprints.length * 6);
  }

  if (darkPatterns.length > 0) {
    score -= Math.min(24, darkPatterns.length * 8);
  }

  if (policy.loopholes.length > 0) {
    score -= Math.min(15, policy.loopholes.length * 4);
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  let grade = 'A';
  let verdictLabel = 'HONEST';
  if (score < 40) {
    grade = 'F';
    verdictLabel = 'DECEPTIVE / LYING';
  } else if (score < 60) {
    grade = 'D';
    verdictLabel = 'MISLEADING';
  } else if (score < 75) {
    grade = 'C';
    verdictLabel = 'QUESTIONABLE';
  } else if (score < 90) {
    grade = 'B';
    verdictLabel = 'MOSTLY TRUTHFUL';
  }

  return {
    url,
    siteHostname,
    scannedAt: new Date().toISOString(),
    truthScore: score,
    grade,
    verdictLabel,
    policy,
    liesCaught,
    undisclosedRisks,
    darkPatterns,
    telemetrySummary: {
      totalRequests: requests.length,
      thirdPartyDomainCount: thirdPartyDomains.size,
      thirdPartyDomains: [...thirdPartyDomains].slice(0, 30),
      cookieCount: cookies.length,
      thirdPartyCookieCount: thirdPartyCookies.length,
      longLivedCookieCount: longLivedCookies.length,
      fingerprintingApis: fingerprints,
      suspiciousRequests: [...suspiciousRequests].slice(0, 15)
    }
  };
}
