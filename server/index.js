import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanWebsite } from './scanner.js';
import { scanAppTarget } from './appScanner.js';
import { detectLies } from '../core/lieDetector.js';
import { runLlmAudit } from '../core/llmAnalyzer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3456);

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, '../public')));

const scanHistory = [];

function pushHistory(report) {
  scanHistory.unshift({
    url: report.url,
    siteHostname: report.siteHostname,
    truthScore: report.truthScore,
    grade: report.grade,
    verdictLabel: report.verdictLabel,
    liesCount: report.liesCaught.length,
    scannedAt: report.scannedAt
  });
  if (scanHistory.length > 25) scanHistory.length = 25;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'privacy-lie-detector' });
});

app.get('/api/history', (_req, res) => {
  res.json({ history: scanHistory });
});

app.post('/api/scan', async (req, res) => {
  const { url, llmConfig } = req.body || {};
  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'Missing valid "url" in request body.' });
  }

  try {
    const scanData = await scanWebsite(url);
    const report = detectLies({
      url: scanData.url,
      policyText: scanData.policyText,
      telemetry: scanData.telemetry
    });

    report.policyUrl = scanData.policyUrl;
    if (scanData.scanNote) report.scanNote = scanData.scanNote;

    if (llmConfig && llmConfig.provider) {
      report.llmAudit = await runLlmAudit({
        url: scanData.url,
        policyText: scanData.policyText,
        baseReport: report,
        llmConfig
      });
    }

    pushHistory(report);
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to scan URL.' });
  }
});

app.post('/api/analyze', async (req, res) => {
  const { url, policyText, policyUrl, telemetry, llmConfig } = req.body || {};
  if (!url) {
    return res.status(400).json({ error: 'Missing "url" in request body.' });
  }

  try {
    let resolvedPolicyText = policyText || '';
    if (!resolvedPolicyText && policyUrl) {
      try {
        const resp = await fetch(policyUrl);
        if (resp.ok) {
          const html = await resp.text();
          resolvedPolicyText = html
            .replace(/<script[\s\S]*?<\/script>/gi, ' ')
            .replace(/<style[\s\S]*?<\/style>/gi, ' ')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        }
      } catch {
        // ignore fetch errors for extension policy URL
      }
    }

    const report = detectLies({
      url,
      policyText: resolvedPolicyText,
      telemetry: telemetry || {}
    });
    report.policyUrl = policyUrl || '';

    if (llmConfig && llmConfig.provider) {
      report.llmAudit = await runLlmAudit({
        url,
        policyText: resolvedPolicyText,
        baseReport: report,
        llmConfig
      });
    }

    pushHistory(report);
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Analysis failed.' });
  }
});

app.post('/api/scan-app', async (req, res) => {
  const { appName, targetPath, manifestText, policyText, llmConfig } = req.body || {};
  if (!targetPath && !manifestText) {
    return res.status(400).json({ error: 'Provide either "targetPath" (app folder/APK) or "manifestText".' });
  }

  try {
    const appScan = await scanAppTarget({ appName, targetPath, manifestText, policyText });
    const report = detectLies({
      url: appScan.url,
      policyText: appScan.policyText,
      telemetry: appScan.telemetry
    });
    report.appMeta = {
      detectedFiles: appScan.detectedFiles,
      matchedSdks: appScan.matchedSdks
    };

    if (llmConfig && llmConfig.provider) {
      report.llmAudit = await runLlmAudit({
        url: appScan.url,
        policyText: appScan.policyText,
        baseReport: report,
        llmConfig
      });
    }

    pushHistory(report);
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message || 'App scan failed.' });
  }
});

app.listen(PORT, () => {
  console.log(`Privacy Policy vs. Reality Detector running at http://localhost:${PORT}`);
});
