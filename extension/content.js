(() => {
  let latestFingerprints = [];

  window.addEventListener('message', (event) => {
    if (event.source !== window || event.data?.source !== 'pld-fp-hook') return;
    latestFingerprints = event.data.fingerprints || [];
    runAudit();
  });

  function findPolicyUrl() {
    const links = Array.from(document.querySelectorAll('a[href]'));
    for (const a of links) {
      const text = (a.innerText || a.textContent || '').trim().toLowerCase();
      const href = a.getAttribute('href') || '';
      if (
        /privacy\s*(policy|notice|statement)?/i.test(text) ||
        /privacy[-_]?policy|\/privacy\b/i.test(href)
      ) {
        return a.href;
      }
    }
    return `${location.origin}/privacy`;
  }

  function detectDarkPatterns() {
    const findings = [];

    const checkedBoxes = Array.from(document.querySelectorAll('input[type="checkbox"]:checked'));
    for (const box of checkedBoxes) {
      const label =
        box.closest('label')?.innerText ||
        document.querySelector(`label[for="${box.id}"]`)?.innerText ||
        box.parentElement?.innerText ||
        '';
      if (/subscribe|newsletter|marketing|offer|partner|promo|agree|auto[- ]?renew/i.test(label)) {
        findings.push({
          type: 'prechecked_marketing',
          title: 'Pre-Checked Marketing / Consent Box',
          evidence: label.trim().slice(0, 120)
        });
        break;
      }
    }

    const bodyText = (document.body?.innerText || '').slice(0, 12000);
    const hasAcceptAll = /\baccept\s+all\b|\ballow\s+all\b|\bi\s+agree\b/i.test(bodyText);
    const hasRejectAll = /\breject\s+all\b|\bdecline\s+all\b|\bonly\s+essential\b/i.test(bodyText);
    if (hasAcceptAll && !hasRejectAll) {
      findings.push({
        type: 'asymmetric_cookie_banner',
        title: 'Asymmetric Cookie Banner',
        evidence: 'Found "Accept All / I Agree" prompt without a matching "Reject All" button.'
      });
    }

    const confirmshame = bodyText.match(
      /no thanks,\s*i\s+(?:prefer|hate|don't want|like paying)[^.!?\n]{0,80}/i
    );
    if (confirmshame) {
      findings.push({
        type: 'confirmshaming',
        title: 'Confirmshaming Opt-Out Copy',
        evidence: confirmshame[0].trim()
      });
    }

    return findings;
  }

  function runAudit() {
    chrome.runtime.sendMessage({
      type: 'CONTENT_AUDIT',
      url: location.href,
      policyUrl: findPolicyUrl(),
      darkPatterns: detectDarkPatterns(),
      fingerprints: latestFingerprints
    });
  }

  runAudit();
  setTimeout(runAudit, 2500);
})();
