import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const SDK_SIGNATURES = [
  {
    name: 'Meta / Facebook AppEvents SDK',
    pattern: /facebook-sdk|fbsdk|com\.facebook\.appevents|fb-pixel/i,
    mappedUrl: 'https://www.facebook.com/tr?sdk=app'
  },
  {
    name: 'Google AdMob / Ads SDK',
    pattern: /admob|google-mobile-ads|com\.google\.android\.gms\.ads|doubleclick/i,
    mappedUrl: 'https://googleads.g.doubleclick.net/sdk'
  },
  {
    name: 'AppsFlyer Attribution SDK',
    pattern: /appsflyer|com\.appsflyer/i,
    mappedUrl: 'https://t.appsflyer.com/sdk'
  },
  {
    name: 'Adjust Attribution SDK',
    pattern: /react-native-adjust|com\.adjust\.sdk/i,
    mappedUrl: 'https://app.adjust.com/sdk'
  },
  {
    name: 'Branch Deep-Link / Tracking SDK',
    pattern: /react-native-branch|io\.branch\.sdk/i,
    mappedUrl: 'https://api2.branch.io/sdk'
  },
  {
    name: 'Mixpanel Analytics SDK',
    pattern: /mixpanel/i,
    mappedUrl: 'https://api.mixpanel.com/sdk'
  },
  {
    name: 'Amplitude Analytics SDK',
    pattern: /amplitude/i,
    mappedUrl: 'https://api.amplitude.com/sdk'
  },
  {
    name: 'FingerprintJS Device Fingerprinting',
    pattern: /fingerprintjs|@fingerprintjs|fpjs/i,
    mappedUrl: 'https://cdn.fpjs.io/sdk'
  },
  {
    name: 'Hotjar / Clarity Session Replay',
    pattern: /hotjar|microsoft-clarity|clarity\.ms/i,
    mappedUrl: 'https://static.hotjar.com/sdk'
  },
  {
    name: 'Braze / OneSignal Marketing SDK',
    pattern: /braze|appboy|onesignal/i,
    mappedUrl: 'https://sdk.iad-01.braze.com/sdk'
  },
  {
    name: 'Google / Firebase Analytics',
    pattern: /firebase\/analytics|@react-native-firebase\/analytics|google-analytics/i,
    mappedUrl: 'https://www.google-analytics.com/sdk'
  }
];

const SENSITIVE_PERMISSIONS = [
  { key: 'ACCESS_FINE_LOCATION', label: 'Precise GPS Location', policyKeyword: /\b(?:location|gps|geolocation)\b/i },
  { key: 'READ_CONTACTS', label: 'Read Contacts List', policyKeyword: /\b(?:contacts|address\s+book)\b/i },
  { key: 'RECORD_AUDIO', label: 'Microphone / Audio Recording', policyKeyword: /\b(?:microphone|audio|voice)\b/i },
  { key: 'CAMERA', label: 'Camera Access', policyKeyword: /\bcamera\b/i },
  { key: 'READ_SMS', label: 'Read SMS Messages', policyKeyword: /\b(?:sms|text\s+messages)\b/i },
  { key: 'READ_PHONE_STATE', label: 'Device IMEI / Phone State', policyKeyword: /\b(?:device\s+id|imei|phone\s+state)\b/i }
];

/**
 * Scan raw app manifest / package.json / code text or a local directory/APK path.
 */
export async function scanAppTarget({ appName = 'App Audit', targetPath = '', manifestText = '', policyText = '' }) {
  let corpus = String(manifestText || '');
  const detectedFiles = [];

  if (targetPath && fs.existsSync(targetPath)) {
    const stat = fs.statSync(targetPath);
    if (stat.isFile() && /\.(apk|zip|ipa)$/i.test(targetPath)) {
      try {
        // Inspect archive file list & manifest strings without executing anything
        const { stdout } = await execFileAsync('unzip', ['-p', targetPath, 'AndroidManifest.xml'], {
          maxBuffer: 2 * 1024 * 1024
        });
        corpus += '\n' + stdout.toString('utf8');
        detectedFiles.push('AndroidManifest.xml');
      } catch {
        // Fallback: list zip entries
        try {
          const { stdout } = await execFileAsync('unzip', ['-l', targetPath], {
            maxBuffer: 2 * 1024 * 1024
          });
          corpus += '\n' + stdout;
        } catch {
          // ignore if unzip not installed
        }
      }
    } else if (stat.isFile()) {
      corpus += '\n' + fs.readFileSync(targetPath, 'utf8').slice(0, 500000);
      detectedFiles.push(path.basename(targetPath));
    } else if (stat.isDirectory()) {
      const candidates = [
        'package.json',
        'AndroidManifest.xml',
        'app/src/main/AndroidManifest.xml',
        'android/app/src/main/AndroidManifest.xml',
        'ios/Podfile',
        'pubspec.yaml',
        'app.json'
      ];
      for (const rel of candidates) {
        const full = path.join(targetPath, rel);
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          corpus += '\n' + fs.readFileSync(full, 'utf8').slice(0, 200000);
          detectedFiles.push(rel);
        }
      }
    }
  }

  const matchedSdks = [];
  const syntheticRequests = [];
  for (const sdk of SDK_SIGNATURES) {
    if (sdk.pattern.test(corpus)) {
      matchedSdks.push(sdk.name);
      syntheticRequests.push(sdk.mappedUrl);
    }
  }

  const undisclosedPermissions = [];
  for (const perm of SENSITIVE_PERMISSIONS) {
    if (corpus.includes(perm.key) && !perm.policyKeyword.test(policyText)) {
      undisclosedPermissions.push({
        type: 'undisclosed_app_permission',
        title: `Undisclosed App Permission: ${perm.label}`,
        evidence: `Manifest requests ${perm.key}, but Privacy Policy does not mention ${perm.label.toLowerCase()}.`
      });
    }
  }

  return {
    url: `app://${appName.toLowerCase().replace(/[^a-z0-9-]+/g, '-') || 'mobile-app'}`,
    policyText,
    detectedFiles,
    matchedSdks,
    telemetry: {
      requests: syntheticRequests,
      cookies: [],
      fingerprints: matchedSdks.some((s) => /FingerprintJS/i.test(s))
        ? [{ api: 'FingerprintJS.SDK', count: 1 }]
        : [],
      darkPatterns: undisclosedPermissions
    }
  };
}
