import { chromium } from 'playwright-core';
import * as cheerio from 'cheerio';
import fs from 'node:fs';
import { getRootDomain } from '../core/trackerDb.js';

const CHROMIUM_CANDIDATES = [
  process.env.CHROMIUM_PATH,
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  process.env.LOCALAPPDATA && `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].filter(Boolean);

function findChromiumPath() {
  for (const p of CHROMIUM_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

/**
 * Built-in demo scenarios for instant offline testing & showcasing.
 */
export function getDemoScenario(targetUrl) {
  if (targetUrl === 'demo://shady-shop') {
    return {
      url: 'https://shady-megashop.example.com',
      policyUrl: 'https://shady-megashop.example.com/privacy',
      policyText: [
        'At Shady MegaShop, your privacy is our top priority.',
        'We do not sell your personal data to anyone.',
        'We do not share your personal information with third parties.',
        'We only use strictly necessary cookies to keep your cart working.',
        'We do not use device fingerprinting or behavioral ad tracking.',
        'We do not record your screen or keystrokes.',
        'Notwithstanding the above, we may share your information with trusted partners and affiliates for legitimate business interests.',
        'Your subscription will automatically renew every month unless you cancel 14 days prior; no refunds.'
      ].join(' '),
      telemetry: {
        requests: [
          'https://shady-megashop.example.com/app.js',
          'https://connect.facebook.net/en_US/fbevents.js',
          'https://www.facebook.com/tr?id=9918273645&ev=PageView',
          'https://googleads.g.doubleclick.net/pagead/viewthroughconversion',
          'https://static.hotjar.com/c/hotjar-12345.js',
          'https://cdn.fpjs.io/v3/agent.min.js',
          'https://api.criteo.com/sync?uid=abc',
          'https://www.google-analytics.com/g/collect?v=2'
        ],
        cookies: [
          { name: 'session_id', domain: 'shady-megashop.example.com', isThirdParty: false, maxAgeDays: 1 },
          { name: '_fbp', domain: '.facebook.com', isThirdParty: true, sameSite: 'None', maxAgeDays: 90 },
          { name: 'IDE', domain: '.doubleclick.net', isThirdParty: true, sameSite: 'None', maxAgeDays: 730 },
          { name: 'cto_bundle', domain: '.criteo.com', isThirdParty: true, sameSite: 'None', maxAgeDays: 395 },
          { name: '_hjSessionUser', domain: 'shady-megashop.example.com', isThirdParty: false, maxAgeDays: 365 * 2 }
        ],
        fingerprints: [
          { api: 'HTMLCanvasElement.toDataURL', count: 3 },
          { api: 'AudioContext.createOscillator', count: 1 }
        ],
        darkPatterns: [
          {
            type: 'asymmetric_cookie_banner',
            title: 'Asymmetric Cookie Consent Banner',
            evidence: 'Found prominent "Accept All" button with no "Reject All" option.'
          },
          {
            type: 'prechecked_marketing',
            title: 'Pre-Checked Marketing / Auto-Renew Box',
            evidence: 'Checkbox "Subscribe to VIP ($19.99/mo after 3-day trial)" is checked by default.'
          },
          {
            type: 'confirmshaming',
            title: 'Confirmshaming Opt-Out Copy',
            evidence: '"No thanks, I prefer paying full price and missing out"'
          }
        ]
      }
    };
  }

  if (targetUrl === 'demo://honest-site') {
    return {
      url: 'https://honest-notes.example.org',
      policyUrl: 'https://honest-notes.example.org/privacy',
      policyText: [
        'Honest Notes collects zero personal data for advertising.',
        'We do not sell your personal information.',
        'We do not share your personal data with third parties.',
        'We only use essential cookies required for authentication.',
        'We do not use device fingerprinting or session recording.',
        'You can export or delete your account at any time with one click.'
      ].join(' '),
      telemetry: {
        requests: [
          'https://honest-notes.example.org/assets/main.js',
          'https://honest-notes.example.org/assets/styles.css'
        ],
        cookies: [
          { name: '__Host-auth', domain: 'honest-notes.example.org', isThirdParty: false, maxAgeDays: 7 }
        ],
        fingerprints: [],
        darkPatterns: []
      }
    };
  }

  return null;
}

/**
 * Extract readable text from an HTML string using cheerio.
 */
function extractReadableText(html) {
  const $ = cheerio.load(html);
  $('script, style, noscript, svg, nav, header').remove();
  return $('body').text().replace(/\s+/g, ' ').trim();
}

/**
 * Fetch and parse a privacy policy URL.
 */
async function fetchPolicyText(policyUrl) {
  if (!policyUrl) return '';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(policyUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
      }
    });
    clearTimeout(timer);
    if (!res.ok) return '';
    const html = await res.text();
    return extractReadableText(html);
  } catch {
    return '';
  }
}

/**
 * Scan a live website using headless Chromium (Playwright) with HTTP fallback.
 */
export async function scanWebsite(rawUrl) {
  const demo = getDemoScenario(rawUrl);
  if (demo) return demo;

  let targetUrl = rawUrl.trim();
  if (!/^https?:\/\//i.test(targetUrl)) {
    targetUrl = `https://${targetUrl}`;
  }

  const parsedTarget = new URL(targetUrl);
  const siteRoot = getRootDomain(parsedTarget.hostname);
  const executablePath = findChromiumPath();

  if (executablePath) {
    try {
      return await scanWithChromium(targetUrl, siteRoot, executablePath);
    } catch (err) {
      // Fall back to lightweight HTTP scan if Chromium fails in sandboxed/headless environments
      const fallback = await scanWithHttpFallback(targetUrl, siteRoot);
      fallback.scanNote = `Headless browser unavailable (${err.message}); used static HTTP + script audit.`;
      return fallback;
    }
  }

  const fallback = await scanWithHttpFallback(targetUrl, siteRoot);
  fallback.scanNote = 'Chromium binary not found; used static HTTP + script audit.';
  return fallback;
}

async function scanWithChromium(targetUrl, siteRoot, executablePath) {
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-crash-reporter',
      '--disable-gpu'
    ]
  });

  const requests = [];
  let policyUrl = '';

  try {
    const context = await browser.newContext({
      userAgent:
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      viewport: { width: 1280, height: 800 }
    });

    // Hook fingerprinting & beacon APIs before any site script runs
    await context.addInitScript(() => {
      const fpLog = {};
      const record = (api) => {
        fpLog[api] = (fpLog[api] || 0) + 1;
      };
      window.__PRIVACY_DETECTOR_FP__ = fpLog;

      const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
      HTMLCanvasElement.prototype.toDataURL = function (...args) {
        record('HTMLCanvasElement.toDataURL');
        return origToDataURL.apply(this, args);
      };

      const origGetImageData = CanvasRenderingContext2D.prototype.getImageData;
      CanvasRenderingContext2D.prototype.getImageData = function (...args) {
        if (args[2] > 16 || args[3] > 16) record('Canvas2D.getImageData');
        return origGetImageData.apply(this, args);
      };

      if (window.AudioContext || window.webkitAudioContext) {
        const OrigAC = window.AudioContext || window.webkitAudioContext;
        const origCreateOsc = OrigAC.prototype.createOscillator;
        if (origCreateOsc) {
          OrigAC.prototype.createOscillator = function (...args) {
            record('AudioContext.createOscillator');
            return origCreateOsc.apply(this, args);
          };
        }
      }

      if (navigator.sendBeacon) {
        const origBeacon = navigator.sendBeacon.bind(navigator);
        navigator.sendBeacon = function (url, data) {
          record('navigator.sendBeacon');
          return origBeacon(url, data);
        };
      }
    });

    const page = await context.newPage();
    page.on('request', (req) => {
      requests.push(req.url());
    });

    await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 18000 });
    await page.waitForTimeout(2800);

    // Collect runtime fingerprinting calls + DOM dark patterns + Privacy Policy link
    const pageAudit = await page.evaluate(() => {
      const fpObj = window.__PRIVACY_DETECTOR_FP__ || {};
      const fingerprints = Object.entries(fpObj).map(([api, count]) => ({ api, count }));

      // Find privacy policy link
      const links = Array.from(document.querySelectorAll('a[href]'));
      let foundPolicyHref = '';
      for (const a of links) {
        const text = (a.innerText || a.textContent || '').trim().toLowerCase();
        const href = a.getAttribute('href') || '';
        if (
          /privacy\s*(policy|notice|statement)?/i.test(text) ||
          /privacy[-_]?policy|\/privacy\b/i.test(href)
        ) {
          foundPolicyHref = a.href;
          break;
        }
      }

      // Dark Pattern checks
      const darkPatterns = [];

      // 1. Pre-checked marketing/consent checkboxes
      const checkedBoxes = Array.from(document.querySelectorAll('input[type="checkbox"]:checked'));
      for (const box of checkedBoxes) {
        const label =
          box.closest('label')?.innerText ||
          document.querySelector(`label[for="${box.id}"]`)?.innerText ||
          box.parentElement?.innerText ||
          '';
        if (/subscribe|newsletter|marketing|offer|partner|promo|agree|auto[- ]?renew/i.test(label)) {
          darkPatterns.push({
            type: 'prechecked_marketing',
            title: 'Pre-Checked Marketing / Consent Box',
            evidence: label.trim().slice(0, 140)
          });
          break;
        }
      }

      // 2. Asymmetric cookie banner
      const bodyText = (document.body?.innerText || '').slice(0, 15000);
      const hasAcceptAll = /\baccept\s+all\b|\ballow\s+all\b|\bi\s+agree\b/i.test(bodyText);
      const hasRejectAll = /\breject\s+all\b|\bdecline\s+all\b|\bonly\s+essential\b/i.test(bodyText);
      if (hasAcceptAll && !hasRejectAll) {
        darkPatterns.push({
          type: 'asymmetric_cookie_banner',
          title: 'Asymmetric Cookie Banner',
          evidence: 'Found "Accept All / I Agree" prompt without a matching "Reject All" option.'
        });
      }

      // 3. Confirmshaming copy
      const confirmshameMatch = bodyText.match(
        /no thanks,\s*i\s+(?:prefer|hate|don't want|like paying)[^.!?\n]{0,80}/i
      );
      if (confirmshameMatch) {
        darkPatterns.push({
          type: 'confirmshaming',
          title: 'Confirmshaming Opt-Out Copy',
          evidence: confirmshameMatch[0].trim()
        });
      }

      return { fingerprints, foundPolicyHref, darkPatterns };
    });

    policyUrl = pageAudit.foundPolicyHref || new URL('/privacy', targetUrl).toString();

    const rawCookies = await context.cookies();
    const nowSec = Date.now() / 1000;
    const cookies = rawCookies.map((c) => {
      const cRoot = getRootDomain((c.domain || '').replace(/^\./, ''));
      const maxAgeDays =
        c.expires && c.expires > 0 ? Math.max(0, Math.round((c.expires - nowSec) / 86400)) : 0;
      return {
        name: c.name,
        domain: c.domain,
        isThirdParty: Boolean(cRoot && siteRoot && cRoot !== siteRoot),
        sameSite: c.sameSite,
        maxAgeDays
      };
    });

    let policyText = '';
    if (policyUrl) {
      policyText = await fetchPolicyText(policyUrl);
      if (!policyText) {
        // Try navigating inside browser if fetch was blocked by bot protection
        try {
          await page.goto(policyUrl, { waitUntil: 'domcontentloaded', timeout: 12000 });
          policyText = await page.evaluate(() => (document.body?.innerText || '').trim());
        } catch {
          // ignore
        }
      }
    }

    return {
      url: targetUrl,
      policyUrl,
      policyText,
      telemetry: {
        requests: [...new Set(requests)],
        cookies,
        fingerprints: pageAudit.fingerprints,
        darkPatterns: pageAudit.darkPatterns
      }
    };
  } finally {
    await browser.close();
  }
}

async function scanWithHttpFallback(targetUrl, siteRoot) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  const res = await fetch(targetUrl, {
    signal: controller.signal,
    headers: {
      'User-Agent':
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
    }
  });
  clearTimeout(timer);

  const html = await res.text();
  const $ = cheerio.load(html);
  const requests = [];

  $('script[src], img[src], iframe[src], link[href]').each((_, el) => {
    const raw = $(el).attr('src') || $(el).attr('href');
    if (!raw) return;
    try {
      requests.push(new URL(raw, targetUrl).toString());
    } catch {
      // ignore
    }
  });

  // Also scan inline scripts for tracker URLs and fingerprinting APIs
  const fingerprints = [];
  let inlineCodeAll = '';
  $('script:not([src])').each((_, el) => {
    const code = $(el).html() || '';
    inlineCodeAll += '\n' + code;
    const urls = code.match(/https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}[^\s"'`)]*/g) || [];
    for (const u of urls) requests.push(u);
  });

  if (/\.toDataURL\s*\(/i.test(inlineCodeAll)) {
    fingerprints.push({ api: 'HTMLCanvasElement.toDataURL (static)', count: 1 });
  }
  if (/AudioContext|createOscillator/i.test(inlineCodeAll)) {
    fingerprints.push({ api: 'AudioContext (static)', count: 1 });
  }
  if (/navigator\.sendBeacon\s*\(/i.test(inlineCodeAll)) {
    fingerprints.push({ api: 'navigator.sendBeacon (static)', count: 1 });
  }

  // Static DOM dark pattern detection
  const darkPatterns = [];
  $('input[type="checkbox"][checked]').each((_, el) => {
    if (darkPatterns.some((d) => d.type === 'prechecked_marketing')) return;
    const label = $(el).closest('label').text() || $(el).parent().text() || '';
    if (/subscribe|newsletter|marketing|offer|partner|promo|agree|auto[- ]?renew/i.test(label)) {
      darkPatterns.push({
        type: 'prechecked_marketing',
        title: 'Pre-Checked Marketing / Consent Box',
        evidence: label.trim().slice(0, 140)
      });
    }
  });

  const bodyText = $('body').text().replace(/\s+/g, ' ').slice(0, 15000);
  if (/\baccept\s+all\b|\ballow\s+all\b|\bi\s+agree\b/i.test(bodyText) && !/\breject\s+all\b|\bdecline\s+all\b/i.test(bodyText)) {
    darkPatterns.push({
      type: 'asymmetric_cookie_banner',
      title: 'Asymmetric Cookie Banner',
      evidence: 'Found "Accept All / I Agree" prompt without a matching "Reject All" option.'
    });
  }

  let policyUrl = '';
  $('a[href]').each((_, el) => {
    if (policyUrl) return;
    const text = $(el).text().trim().toLowerCase();
    const href = $(el).attr('href') || '';
    if (/privacy\s*(policy|notice)?/i.test(text) || /privacy[-_]?policy|\/privacy\b/i.test(href)) {
      try {
        policyUrl = new URL(href, targetUrl).toString();
      } catch {
        // ignore
      }
    }
  });

  if (!policyUrl) {
    policyUrl = new URL('/privacy', targetUrl).toString();
  }

  const policyText = await fetchPolicyText(policyUrl);
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const cookies = setCookies.map((raw) => {
    const name = raw.split('=')[0]?.trim() || 'cookie';
    return { name, domain: siteRoot, isThirdParty: false, maxAgeDays: 0 };
  });

  return {
    url: targetUrl,
    policyUrl,
    policyText,
    telemetry: {
      requests: [...new Set(requests)],
      cookies,
      fingerprints,
      darkPatterns
    }
  };
}
