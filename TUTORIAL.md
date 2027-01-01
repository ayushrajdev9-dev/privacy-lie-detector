# Privacy Policy vs. Reality Detector — Complete Tutorial

Compare what any website or app **promises** in its Privacy Policy against what its **background code actually does** (trackers, data selling, fingerprinting, cookies, and UI dark patterns).

---

## 1. Prerequisites

- **Node.js 18+** (download from https://nodejs.org on Windows, or install via package manager on Linux)
- **Google Chrome** or **Microsoft Edge** (for the browser extension & live headless scanning)

---

## 2. Running the Web Dashboard & URL Scanner

### On Windows (PowerShell / Command Prompt)
```powershell
cd privacy-lie-detector
npm install
npm start
```

### On Linux / macOS
```bash
cd privacy-lie-detector
npm install
npm start
```

Open **`http://localhost:3456`** in your browser.

> **Optional Custom Port:**
> - Linux/macOS: `PORT=4000 npm start`
> - Windows PowerShell: `$env:PORT=4000; npm start`

---

## 3. How to Test Instantly (Offline Demos)

1. Open `http://localhost:3456`.
2. Click **Shady Shop (Caught Lying)** to see a simulated site that promises *"We do not sell your data"* and *"essential cookies only"*, while secretly firing Facebook Pixel, DoubleClick, Hotjar, Criteo, Canvas/Audio fingerprinting, and dark-pattern checkboxes.
3. Click **Honest Notes (Clean)** to see a clean Grade `A` (`100/100`) report.
4. Click **Export Markdown** or **Export JSON** to download the evidence report.

---

## 4. Auditing Any Live Website

1. Paste any URL (e.g. `https://example.com`) into the top input bar and click **Scan Reality**.
2. The scanner launches headless Chrome/Edge, intercepts outgoing network requests, inspects cookies, hooks Canvas/Audio/WebGL fingerprinting APIs, scans the DOM for dark patterns, locates the site's Privacy Policy link, and grades the site from **0–100 (Grade A–F)**.
3. **Manual Mode:** Click **Manual Policy + Telemetry** if a site blocks automated browsers—paste the Privacy Policy text and any observed tracker URLs manually.

---

## 5. Auditing Mobile / Desktop Apps (`App / APK / SDK Audit`)

1. Click **App / APK / SDK Audit** on the dashboard.
2. Click **Load Shady Fitness App Demo** to test immediately, or provide your own:
   - **Local Path:** Path to an app project folder (containing `package.json` or `AndroidManifest.xml`) or an `.apk` file (on Linux/Git Bash with `unzip`).
   - **Manual Paste:** Paste `AndroidManifest.xml`, `package.json`, or a list of SDKs/permissions.
   - **App Privacy Policy Text:** Paste the app's Privacy Policy.
3. Click **Audit App vs. Policy**. The detector flags embedded ad/tracking SDKs (Meta AppEvents, AdMob, AppsFlyer, Adjust, Mixpanel, FingerprintJS, etc.) and undisclosed permissions (`ACCESS_FINE_LOCATION`, `READ_CONTACTS`, `RECORD_AUDIO`, `CAMERA`, `READ_SMS`).

---

## 6. Installing the Chrome / Edge Browser Extension

1. Open **`chrome://extensions`** (Chrome) or **`edge://extensions`** (Edge).
2. Turn ON **Developer mode** (top-right toggle).
3. Click **Load unpacked**.
4. Select the **`privacy-lie-detector/extension`** folder.
5. Visit any website and click the **Privacy Lie-Detector** extension icon:
   - It immediately shows live intercepted trackers, fingerprinting APIs (`Canvas`, `AudioContext`, `WebGL`, `sendBeacon`), and DOM dark patterns.
   - Click **Compare vs. Privacy Policy** to check the site's Privacy Policy against live traffic (uses `http://localhost:3456` if running, or falls back to its built-in offline analyzer).

---

## 7. Optional: Enabling AI Deep Legal Audit

By default, the detector works **100% offline** using deterministic rules. To add AI contradiction analysis:

1. Click **AI Settings (Optional)** in the top-right corner of the dashboard.
2. Choose a provider:
   - **Google Gemini:** Enter your Gemini API key (default model `gemini-2.5-flash`).
   - **OpenAI / Compatible:** Enter your API key (and optional custom Base URL).
   - **Local Ollama:** Select `Local Ollama` (no API key needed; default `http://localhost:11434`, model `llama3.1`).
3. Click **Save** and run any scan.

---

## 8. Running Automated Tests

```bash
npm test
```
Runs the unit test suite in `tests/run-tests.js`.
