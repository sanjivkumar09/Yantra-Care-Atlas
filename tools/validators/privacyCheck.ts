import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface PrivacyViolation {
  file: string;
  rule: string;
  match: string;
}

const CHECK_RULES: { name: string; pattern: RegExp }[] = [
  { name: 'Windows user path leak', pattern: /[A-Za-z]:\\Users\\[^\s"'`]+/g },
  { name: 'Forward Windows user path leak', pattern: /[A-Za-z]:\/Users\/[^\s"'`]+/g },
  { name: 'Linux home user path leak', pattern: /\/home\/[a-zA-Z0-9._-]+\/yantra/g },
  { name: 'Private RFC1918 IP leak', pattern: /\b(?:10\.(?:\d{1,3}\.){2}\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})\b/g },
  { name: 'Tailscale CGNAT IP leak', pattern: /\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b/g },
  { name: 'Razorpay live/test secret pattern', pattern: /rzp_(?:live|test)_[A-Za-z0-9]{10,}/g },
  { name: 'Google API key pattern', pattern: /AIza[0-9A-Za-z\-_]{35}/g },
  { name: 'Private key block', pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
  { name: 'Debug endpoint exposed in public artifact', pattern: /\/api\/debug\//g },
  { name: 'Admin internal endpoint exposed in public artifact', pattern: /\/admin\/api\//g },
  { name: 'TEMS internal endpoint exposed in public artifact', pattern: /\/api\/tems\//g },
  { name: 'Test reset route exposed in public artifact', pattern: /reset-for-testing/g },
  { name: 'Local-only visibility leaked', pattern: /"visibility"\s*:\s*"local_only"/g },
  { name: 'Local edition marker in public artifact', pattern: /"edition"\s*:\s*"local"/g },
  { name: 'Line range leaked into public snapshot', pattern: /"lineRange"\s*:\s*"L\d+/g },
];

export function scanDirectoryForPrivacy(targetDir: string): PrivacyViolation[] {
  const violations: PrivacyViolation[] = [];
  if (!fs.existsSync(targetDir)) return violations;

  function walk(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(json|js|html|css|txt|md|svg)$/i.test(entry.name)) {
        if (entry.name.endsWith('.map')) {
          violations.push({
            file: path.relative(process.cwd(), full).replace(/\\/g, '/'),
            rule: 'Source map emitted in public build',
            match: entry.name,
          });
          continue;
        }
        const content = fs.readFileSync(full, 'utf8');
        for (const rule of CHECK_RULES) {
          const matches = content.match(rule.pattern);
          if (matches) {
            for (const m of matches.slice(0, 3)) {
              violations.push({
                file: path.relative(process.cwd(), full).replace(/\\/g, '/'),
                rule: rule.name,
                match: m,
              });
            }
          }
        }
      }
    }
  }

  walk(targetDir);
  return violations;
}

const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isCli) {
  const root = process.cwd();
  const publicDataDir = path.join(root, 'data', 'public');
  const distDir = path.join(root, 'dist');
  const violations = [
    ...scanDirectoryForPrivacy(publicDataDir),
    ...scanDirectoryForPrivacy(distDir),
  ];

  if (violations.length > 0) {
    console.error(`[PRIVACY CHECK FAILED] Found ${violations.length} violation(s):`);
    for (const v of violations) {
      console.error(`  - [${v.rule}] in ${v.file}: ${v.match}`);
    }
    process.exit(1);
  }
  console.log('[PRIVACY CHECK PASSED] Zero secrets, private paths, RFC1918/Tailscale IPs, source maps, or local-only metadata found in data/public and dist.');
}
