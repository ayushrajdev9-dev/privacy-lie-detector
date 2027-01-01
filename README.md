# Privacy Policy vs. Reality Detector

A Lie-Detector for websites and web apps. It compares what a site's Privacy Policy & Terms promise against what its background code actually does (third-party trackers, data brokers, session replay, device fingerprinting, long-lived cookies, and UI dark patterns).

## Features

- **Shared Lie-Detector Engine (`core/`)**:
  - `policyParser.js`: Extracts explicit promises ("we do not sell data", "essential cookies only", "no fingerprinting") and fine-print loopholes ("trusted partners", "legitimate business interests", "auto-renewal").
  - `trackerDb.js`: Categorizes ad-tech/data-brokers, session-replay recorders, fingerprinting scripts, and cross-site analytics.
  - `lieDetector.js`: Cross-checks promises vs. runtime telemetry and computes a **Truth Score (0–100)** and **Grade (A–F)**.
  - `llmAnalyzer.js`: Optional AI deep audit (supports Gemini, OpenAI-compatible, or local Ollama). Works 100% offline without any API key.
- **Web URL Scanner & Dashboard (`server/` + `public/`)**:
  - Uses headless Chromium (`playwright-core`) to intercept live requests, cookies, canvas/audio/beacon fingerprinting calls, and DOM dark patterns, with an HTTP fallback.
  - Includes instant offline demos (`demo://shady-shop`, `demo://honest-site`) and manual policy + telemetry mode.
- **Chrome / Edge Extension (`extension/`)**:
  - Manifest V3 extension that monitors live tab network requests, cookies, and DOM dark patterns, and connects to the local analyzer for full policy comparison.

## Quick Start

```bash
cd privacy-lie-detector
npm install
npm test
npm start
```

Open `http://localhost:3456` in your browser.

## Load Chrome / Edge Extension

1. Open `chrome://extensions` (or `edge://extensions`).
2. Enable **Developer mode**.
3. Click **Load unpacked** and select the `extension/` folder inside this repo.
