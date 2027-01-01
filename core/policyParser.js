/**
 * Deterministic Privacy Policy & Terms Claim Extractor.
 * Extracts explicit user-facing promises and hidden loopholes with verbatim quotes.
 */

const PROMISE_RULES = [
  {
    id: 'no_data_selling',
    title: 'Promises Not to Sell Data',
    patterns: [
      /\b(?:do\s+not|don't|never|will\s+not|won't)\s+sell\s+(?:your\s+)?(?:personal\s+)?(?:data|information|details)\b/i,
      /\bwe\s+never\s+monetize\s+(?:your\s+)?(?:personal\s+)?(?:data|information)\b/i,
      /\bno\s+sale\s+of\s+personal\s+(?:data|information)\b/i
    ]
  },
  {
    id: 'no_third_party_sharing',
    title: 'Promises No Third-Party Sharing',
    patterns: [
      /\b(?:do\s+not|don't|never|will\s+not|won't)\s+share\s+(?:your\s+)?(?:personal\s+)?(?:data|information)\s+with\s+third\s+parties\b/i,
      /\b(?:do\s+not|don't|never)\s+disclose\s+(?:your\s+)?(?:personal\s+)?(?:data|information)\s+to\s+(?:outside|third)\s+parties\b/i
    ]
  },
  {
    id: 'no_ad_tracking',
    title: 'Promises No Targeted Ad Tracking',
    patterns: [
      /\b(?:do\s+not|don't|never|will\s+not)\s+(?:use|serve|run|engage\s+in)\s+(?:targeted|behavioral|personalized|cross-site)\s+(?:ads|advertising|tracking)\b/i,
      /\b(?:do\s+not|don't|never)\s+track\s+(?:you|users)\s+across\s+(?:other\s+)?(?:websites|apps|services)\b/i,
      /\bzero\s+ad\s+trackers\b/i
    ]
  },
  {
    id: 'minimal_cookies',
    title: 'Promises Essential / Minimal Cookies Only',
    patterns: [
      /\b(?:only|strictly)\s+(?:use\s+)?(?:essential|necessary|functional)\s+cookies\b/i,
      /\b(?:do\s+not|don't|never)\s+use\s+(?:tracking|advertising|marketing|third-party)\s+cookies\b/i,
      /\bcookie[-\s]?free\b/i
    ]
  },
  {
    id: 'no_fingerprinting',
    title: 'Promises No Device Fingerprinting',
    patterns: [
      /\b(?:do\s+not|don't|never|will\s+not)\s+use\s+(?:device|browser|canvas)?\s*fingerprinting\b/i
    ]
  },
  {
    id: 'no_session_recording',
    title: 'Promises No Session / Keystroke Recording',
    patterns: [
      /\b(?:do\s+not|don't|never)\s+(?:record|capture|log)\s+(?:your\s+)?(?:screen|keystrokes|mouse\s+movements|sessions)\b/i
    ]
  },
  {
    id: 'easy_opt_out',
    title: 'Promises Easy Opt-Out / Deletion',
    patterns: [
      /\bopt[-\s]?out\s+(?:at\s+any\s+time|easily|with\s+one\s+click)\b/i,
      /\bright\s+to\s+(?:erasure|delete|deletion|be\s+forgotten)\b/i,
      /\brequest\s+deletion\s+of\s+your\s+(?:personal\s+)?(?:data|account)\b/i
    ]
  }
];

const LOOPHOLE_RULES = [
  {
    id: 'broad_partner_sharing',
    title: 'Broad "Trusted Partners / Affiliates" Loophole',
    severity: 'high',
    patterns: [
      /\b(?:may|might|can)\s+share\s+(?:your\s+)?(?:information|data)\s+with\s+(?:our\s+)?(?:trusted\s+)?(?:partners|affiliates|third\s+parties|service\s+providers)\b/i,
      /\bshare\s+with\s+(?:marketing|advertising|analytics)\s+partners\b/i
    ]
  },
  {
    id: 'merger_data_transfer',
    title: 'Data Transfer on Merger / Acquisition',
    severity: 'medium',
    patterns: [
      /\b(?:merger|acquisition|sale\s+of\s+assets|bankruptcy|reorganization)\b.{0,120}\b(?:transfer|share|disclose)\b/i
    ]
  },
  {
    id: 'legitimate_interest_catchall',
    title: '"Legitimate Business Interest" Catch-All',
    severity: 'medium',
    patterns: [
      /\blegitimate\s+(?:business\s+)?interests?\b/i
    ]
  },
  {
    id: 'forced_arbitration',
    title: 'Forced Arbitration / Class-Action Waiver',
    severity: 'high',
    patterns: [
      /\bbinding\s+arbitration\b/i,
      /\bwaive\s+(?:your\s+)?right\s+to\s+(?:a\s+)?(?:jury\s+trial|class\s+action)\b/i
    ]
  },
  {
    id: 'auto_renewal_trap',
    title: 'Auto-Renewal / Subscription Lock-In Clause',
    severity: 'medium',
    patterns: [
      /\bautomatically\s+renew(?:s|ed)?\b.{0,100}\b(?:unless\s+(?:you\s+)?cancel|charged)\b/i,
      /\bno\s+refunds?\b/i
    ]
  }
];

/**
 * Split policy text into clean sentences for matching & quoting.
 */
function splitSentences(text) {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12 && s.length <= 600);
}

/**
 * Parse raw privacy policy text into structured promises, loopholes, and stats.
 */
export function parsePrivacyPolicy(rawText = '') {
  const cleanText = String(rawText).replace(/\s+/g, ' ').trim();
  const words = cleanText ? cleanText.split(/\s+/).length : 0;
  const readingMinutes = Math.max(1, Math.round(words / 220));
  const sentences = splitSentences(cleanText);

  const promises = [];
  for (const rule of PROMISE_RULES) {
    const matchedQuotes = [];
    for (const sentence of sentences) {
      if (rule.patterns.some((re) => re.test(sentence))) {
        matchedQuotes.push(sentence);
        if (matchedQuotes.length >= 2) break;
      }
    }
    if (matchedQuotes.length > 0) {
      promises.push({
        id: rule.id,
        title: rule.title,
        quotes: matchedQuotes
      });
    }
  }

  const loopholes = [];
  for (const rule of LOOPHOLE_RULES) {
    const matchedQuotes = [];
    for (const sentence of sentences) {
      if (rule.patterns.some((re) => re.test(sentence))) {
        matchedQuotes.push(sentence);
        if (matchedQuotes.length >= 2) break;
      }
    }
    if (matchedQuotes.length > 0) {
      loopholes.push({
        id: rule.id,
        title: rule.title,
        severity: rule.severity,
        quotes: matchedQuotes
      });
    }
  }

  return {
    found: cleanText.length > 80,
    wordCount: words,
    readingMinutes,
    promises,
    loopholes
  };
}
