import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyRequest } from '../core/trackerDb.js';
import { parsePrivacyPolicy } from '../core/policyParser.js';
import { detectLies } from '../core/lieDetector.js';
import { getDemoScenario } from '../server/scanner.js';

test('classifyRequest identifies third-party ad brokers and first-party assets', () => {
  const firstParty = classifyRequest('https://shop.example.com/assets/app.js', 'shop.example.com');
  assert.equal(firstParty.isThirdParty, false);
  assert.equal(firstParty.category, null);

  const fbPixel = classifyRequest('https://www.facebook.com/tr?id=123&ev=PageView', 'shop.example.com');
  assert.equal(fbPixel.isThirdParty, true);
  assert.equal(fbPixel.category, 'advertising_broker');

  const hotjar = classifyRequest('https://static.hotjar.com/c/hotjar-123.js', 'shop.example.com');
  assert.equal(hotjar.isThirdParty, true);
  assert.equal(hotjar.category, 'session_replay');

  const fpjs = classifyRequest('https://cdn.fpjs.io/v3/agent.min.js', 'shop.example.com');
  assert.equal(fpjs.isThirdParty, true);
  assert.equal(fpjs.category, 'fingerprinting');
});

test('parsePrivacyPolicy extracts explicit promises and loopholes', () => {
  const text =
    'We do not sell your personal data. We only use strictly necessary cookies. ' +
    'However, we may share your information with trusted partners for legitimate business interests.';
  const parsed = parsePrivacyPolicy(text);

  assert.equal(parsed.found, true);
  const promiseIds = parsed.promises.map((p) => p.id);
  assert.ok(promiseIds.includes('no_data_selling'));
  assert.ok(promiseIds.includes('minimal_cookies'));

  const loopholeIds = parsed.loopholes.map((l) => l.id);
  assert.ok(loopholeIds.includes('broad_partner_sharing'));
  assert.ok(loopholeIds.includes('legitimate_interest_catchall'));
});

test('detectLies catches deceptive shady-shop scenario', () => {
  const demo = getDemoScenario('demo://shady-shop');
  const report = detectLies(demo);

  assert.ok(report.truthScore < 40, `Expected low truthScore, got ${report.truthScore}`);
  assert.equal(report.grade, 'F');
  assert.ok(report.liesCaught.length >= 4, `Expected >=4 lies caught, got ${report.liesCaught.length}`);
  assert.equal(report.darkPatterns.length, 3);
});

test('detectLies gives high score to honest-site scenario', () => {
  const demo = getDemoScenario('demo://honest-site');
  const report = detectLies(demo);

  assert.ok(report.truthScore >= 90, `Expected high truthScore, got ${report.truthScore}`);
  assert.equal(report.grade, 'A');
  assert.equal(report.liesCaught.length, 0);
});

import { scanAppTarget } from '../server/appScanner.js';

test('scanAppTarget detects embedded ad SDKs and undisclosed permissions', async () => {
  const appScan = await scanAppTarget({
    appName: 'FitTrack Pro',
    manifestText: 'com.facebook.appevents.AppEventsLogger android.permission.ACCESS_FINE_LOCATION',
    policyText: 'We do not sell your personal data. We do not share your personal information with third parties.'
  });
  const report = detectLies(appScan);

  assert.ok(appScan.matchedSdks.includes('Meta / Facebook AppEvents SDK'));
  assert.ok(report.liesCaught.length >= 2);
  assert.ok(report.darkPatterns.some((d) => d.type === 'undisclosed_app_permission'));
  assert.ok(report.truthScore < 50);
});
