# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Everyday privacy-conscious users checking a website or app before clicking "I Agree" or subscribing, who want plain-English proof without reading 20-page legal policies.

## Product Purpose

Privacy Lie-Detector compares what a website or app promises in its Privacy Policy against what its background code actually does (ad-tech trackers, data brokers, session replay, device fingerprinting, long-lived cookies, embedded app SDKs, and UI dark patterns). Success means a user immediately sees whether a service is lying and why, within 3 seconds of a scan.

## Positioning

Unlike generic cookie blockers or legal-summary tools, Privacy Lie-Detector pairs verbatim Privacy Policy promise quotes side-by-side against live observed runtime contradictions ("Promise vs. Reality").

## Operating Context

Users paste a website URL, inspect an App/APK/SDK manifest, or use the Chrome/Edge Manifest V3 extension while browsing. Works 100% offline with a deterministic rule engine, with optional Gemini, OpenAI-compatible, or local Ollama deep legal audit.

## Capabilities and Constraints

- Live website scanning via headless Chromium (`playwright-core`) with static HTTP + inline-script fallback
- App / APK / SDK manifest auditing (`POST /api/scan-app`) for embedded trackers and undisclosed permissions
- Manual Privacy Policy + telemetry paste mode
- Built-in offline demos (`demo://shady-shop`, `demo://honest-site`, and Shady Fitness App demo)
- Exportable Markdown and JSON evidence reports and recent scan history
- Plain HTML, CSS, and vanilla JavaScript frontend served by Express (`server/index.js`) with no frontend build step

## Brand Commitments

- Name: Privacy Lie-Detector (Privacy Policy vs. Reality Detector)

## Evidence on Hand

- Live Express backend (`server/index.js`), core engine (`core/`), Chrome MV3 extension (`extension/`), and 5 passing unit tests (`tests/run-tests.js`).
- No user testimonials or external benchmark datasets; demos use built-in synthetic scenarios (`demo://shady-shop`, `demo://honest-site`).

## Product Principles

1. **Verdict first, evidence beside it:** Lead with the "Lie Caught" Promise-vs-Reality proof before deep technical telemetry.
2. **Plain English over legal jargon:** Translate tracker domains, fingerprinting APIs, and dark patterns into clear user-impact statements.
3. **Zero-setup reliability:** Always work offline with deterministic rules and instant demos; treat AI keys as optional enhancement.
4. **Honest evidence:** Never fabricate tracking claims; show exact verbatim policy quotes and observed endpoints.
