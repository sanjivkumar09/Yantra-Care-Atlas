import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface PrivacyViolation {
  file: string;
  rule: string;
  redactedId: string;
}

export function redactIdentifier(rule: string, raw: string): string {
  const s = String(raw || '');
  if (rule.toLowerCase().includes('source map')) {
    return path.basename(s);
  }
  const safePrefix = s.slice(0, 4).replace(/[^A-Za-z0-9_-]/g, '');
  return `${safePrefix || 'id'}***[REDACTED len=${s.length}]`;
}

const SECRET_AND_INFRA_RULES: { name: string; pattern: RegExp }[] = [
  { name: 'Windows user path leak', pattern: /[A-Za-z]:\\Users\\[^\s"'`]+/g },
  { name: 'Forward Windows user path leak', pattern: /[A-Za-z]:\/Users\/[^\s"'`]+/g },
  { name: 'Linux home user path leak', pattern: /\/home\/[a-zA-Z0-9._-]+\/yantra/g },
  {
    name: 'Private RFC1918 IP leak',
    pattern:
      /\b(?:10\.(?:\d{1,3}\.){2}\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})\b/g,
  },
  {
    name: 'Tailscale CGNAT IP leak',
    pattern: /\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b/g,
  },
  { name: 'Razorpay live/test secret pattern', pattern: /rzp_(?:live|test)_[A-Za-z0-9]{10,}/g },
  { name: 'Google API key pattern', pattern: /AIza[0-9A-Za-z\-_]{35}/g },
  { name: 'Private key block', pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
  {
    name: 'Live JWT token leak',
    pattern: /\beyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}\b/g,
  },
];

const PUBLIC_BOUNDARY_RULES: { name: string; pattern: RegExp }[] = [
  { name: 'Debug endpoint exposed in public artifact', pattern: /\/api\/debug\//g },
  { name: 'Admin internal endpoint exposed in public artifact', pattern: /\/(?:admin\/api|api\/admin)\//g },
  { name: 'TEMS internal endpoint exposed in public artifact', pattern: /\/api\/tems\//g },
  { name: 'Test reset route exposed in public artifact', pattern: /reset-for-testing/g },
  { name: 'Local-only visibility leaked', pattern: /"visibility"\s*:\s*"local_only"/g },
  { name: 'Local edition marker in public artifact', pattern: /"edition"\s*:\s*"local"/g },
  { name: 'Line range leaked into public snapshot', pattern: /"lineRange"\s*:\s*"L\d+/g },
  {
    name: 'Internal source file path leaked in public artifact',
    pattern:
      /\b(?:backend\/(?:controllers|routes|services|middleware|jobs|utils|migrations|docs)\/[A-Za-z0-9_.\-\/]+|src\/backend\/[A-Za-z0-9_.\-\/]+|lib\/(?:core|features)\/[A-Za-z0-9_.\-\/]+\.dart|deploy\/(?:deploy|rollback)\.sh)\b/g,
  },
];

const TEXT_EXTENSIONS = /\.(json|js|mjs|cjs|ts|tsx|html|css|txt|md|svg|yml|yaml)$/i;

export function scanFileForPrivacy(
  fullPath: string,
  rootDir: string,
  includeBoundaryRules = true
): PrivacyViolation[] {
  const violations: PrivacyViolation[] = [];
  const relPath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
  const fileName = path.basename(fullPath).toLowerCase();

  // Check .map FIRST so nested *.js.map / *.css.map / *.map files are never skipped
  if (fileName.endsWith('.map')) {
    violations.push({
      file: relPath,
      rule: 'Source map emitted in public build',
      redactedId: redactIdentifier('Source map', fileName),
    });
    return violations;
  }

  if (!TEXT_EXTENSIONS.test(fileName)) {
    return violations;
  }

  const content = fs.readFileSync(fullPath, 'utf8');
  const activeRules = includeBoundaryRules
    ? [...SECRET_AND_INFRA_RULES, ...PUBLIC_BOUNDARY_RULES]
    : SECRET_AND_INFRA_RULES;

  for (const rule of activeRules) {
    rule.pattern.lastIndex = 0;
    const matches = content.match(rule.pattern);
    if (matches) {
      for (const m of matches.slice(0, 3)) {
        violations.push({
          file: relPath,
          rule: rule.name,
          redactedId: redactIdentifier(rule.name, m),
        });
      }
    }
  }

  return violations;
}

export function scanDirectoryForPrivacy(
  targetDir: string,
  options?: { rootDir?: string; includeBoundaryRules?: boolean }
): PrivacyViolation[] {
  const violations: PrivacyViolation[] = [];
  if (!fs.existsSync(targetDir)) return violations;
  const rootDir = options?.rootDir ?? process.cwd();
  const includeBoundaryRules = options?.includeBoundaryRules ?? true;

  function walk(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist-local') {
        continue;
      }
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        violations.push(...scanFileForPrivacy(full, rootDir, includeBoundaryRules));
      }
    }
  }

  walk(targetDir);
  return violations;
}

export function scanRepositoryPrivacy(rootDir: string): PrivacyViolation[] {
  const violations: PrivacyViolation[] = [
    ...scanDirectoryForPrivacy(path.join(rootDir, 'data', 'public'), { rootDir, includeBoundaryRules: true }),
    ...scanDirectoryForPrivacy(path.join(rootDir, 'data', 'curated'), { rootDir, includeBoundaryRules: true }),
    ...scanDirectoryForPrivacy(path.join(rootDir, 'dist'), { rootDir, includeBoundaryRules: true }),
    ...scanDirectoryForPrivacy(path.join(rootDir, 'src'), { rootDir, includeBoundaryRules: true }),
    ...scanDirectoryForPrivacy(path.join(rootDir, 'docs'), { rootDir, includeBoundaryRules: true }),
    ...scanDirectoryForPrivacy(path.join(rootDir, 'tools'), { rootDir, includeBoundaryRules: false }),
    ...scanDirectoryForPrivacy(path.join(rootDir, 'tests'), { rootDir, includeBoundaryRules: false }),
  ];

  for (const singleFile of ['README.md', 'index.html', 'package.json']) {
    const p = path.join(rootDir, singleFile);
    if (fs.existsSync(p)) {
      violations.push(...scanFileForPrivacy(p, rootDir, true));
    }
  }

  return violations;
}

const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isCli) {
  const root = process.cwd();
  const violations = scanRepositoryPrivacy(root);

  if (violations.length > 0) {
    console.error(`[PRIVACY CHECK FAILED] Found ${violations.length} violation(s):`);
    for (const v of violations) {
      console.error(`  - [${v.rule}] in ${v.file} (${v.redactedId})`);
    }
    process.exit(1);
  }
  console.log(
    '[PRIVACY CHECK PASSED] Zero source maps, secrets, private paths, RFC1918/Tailscale IPs, restricted routes, or internal file leaks across public artifacts and tracked source directories.'
  );
}
