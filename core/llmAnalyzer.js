/**
 * Optional LLM-powered deep legal & contradiction analyzer.
 * Supports OpenAI-compatible endpoints (OpenAI, Groq, OpenRouter, Ollama) and Gemini API.
 * Falls back gracefully when no API key is configured.
 */

export async function runLlmAudit({ url, policyText, baseReport, llmConfig }) {
  if (!llmConfig || !llmConfig.provider) {
    return null;
  }

  const { provider, apiKey, model, baseUrl } = llmConfig;
  if (provider !== 'ollama' && !apiKey) {
    return null;
  }

  const trimmedPolicy = String(policyText || '').slice(0, 14000);
  const telemetryDigest = {
    url,
    truthScore: baseReport.truthScore,
    thirdPartyDomains: baseReport.telemetrySummary.thirdPartyDomains.slice(0, 20),
    undisclosedRisks: baseReport.undisclosedRisks.map((r) => ({
      label: r.label,
      domains: r.domains
    })),
    fingerprintingApis: baseReport.telemetrySummary.fingerprintingApis,
    darkPatterns: baseReport.darkPatterns.map((d) => d.type || d.title),
    cookieCount: baseReport.telemetrySummary.cookieCount,
    thirdPartyCookieCount: baseReport.telemetrySummary.thirdPartyCookieCount
  };

  const prompt = [
    'You are a strict privacy auditor comparing a website Privacy Policy against actual observed runtime behavior.',
    'Return ONLY valid JSON with this exact schema:',
    '{',
    '  "summary": "2-sentence plain-English verdict for a normal user",',
    '  "hiddenRisks": ["short bullet 1", "short bullet 2"],',
    '  "contradictions": [{"promise": "...", "reality": "...", "severity": "high|critical|medium"}],',
    '  "subscriptionTraps": ["any auto-renewal, cancellation friction, or dark pattern found"]',
    '}',
    '',
    'OBSERVED TELEMETRY:',
    JSON.stringify(telemetryDigest, null, 2),
    '',
    'PRIVACY POLICY EXCERPT:',
    trimmedPolicy || '(No privacy policy found on site)'
  ].join('\n');

  try {
    if (provider === 'gemini') {
      const targetModel = model || 'gemini-2.5-flash';
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        targetModel
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
        })
      });
      if (!res.ok) {
        return { error: `Gemini HTTP ${res.status}` };
      }
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return JSON.parse(rawText);
    }

    // OpenAI-compatible or Ollama
    const endpoint =
      provider === 'ollama'
        ? `${(baseUrl || 'http://localhost:11434').replace(/\/$/, '')}/v1/chat/completions`
        : `${(baseUrl || 'https://api.openai.com').replace(/\/$/, '')}/v1/chat/completions`;

    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: model || (provider === 'ollama' ? 'llama3.1' : 'gpt-4o-mini'),
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }]
      })
    });

    if (!res.ok) {
      return { error: `LLM HTTP ${res.status}` };
    }
    const data = await res.json();
    const rawText = data?.choices?.[0]?.message?.content || '{}';
    return JSON.parse(rawText);
  } catch (err) {
    return { error: err.message || 'LLM audit failed' };
  }
}
