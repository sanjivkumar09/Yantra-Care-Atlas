import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { sanitizeSnapshotForPublic, sanitizeText } from '../../tools/sanitizers/publicSanitizer';
import {
  redactIdentifier,
  scanDirectoryForPrivacy,
  scanRepositoryPrivacy,
} from '../../tools/validators/privacyCheck';
import type { AtlasSnapshot } from '../../src/types/architecture';

const publicSnapshot = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'data/public/atlas.public.json'), 'utf8')
) as AtlasSnapshot;

describe('Public Sanitizer & Privacy Security Checks', () => {
  it('strips private paths, RFC1918/Tailscale IPs, and secrets from text', () => {
    const winUser = ['C:', 'Users', 'TestDev', 'secret', 'file.js'].join('\\');
    const linuxUser = ['', 'home', 'test-operator', 'yantra-care', '.env'].join('/');
    const rfc1918 = ['172', '16', '178', '43'].join('.');
    const tailscale = ['100', '64', '10', '5'].join('.');
    const testKey = 'rzp_' + 'live_' + '1234567890abcdef';

    const raw = `Connected from ${winUser} and ${linuxUser} using ${rfc1918} and ${tailscale} with ${testKey}`;
    const clean = sanitizeText(raw);
    expect(clean).not.toContain('TestDev');
    expect(clean).not.toContain('test-operator');
    expect(clean).not.toContain(rfc1918);
    expect(clean).not.toContain(tailscale);
    expect(clean).not.toContain('rzp_');
  });

  it('physically excludes local_only nodes, edges, and /api/debug endpoints', () => {
    const syntheticLocal: AtlasSnapshot = {
      ...publicSnapshot,
      edition: 'local',
      nodes: [
        ...publicSnapshot.nodes,
        {
          ...publicSnapshot.nodes[0],
          id: 'secret-local-node',
          visibility: 'local_only',
        },
      ],
      endpoints: [
        ...publicSnapshot.endpoints,
        {
          ...publicSnapshot.endpoints[0],
          id: 'debug-ep',
          path: '/api/debug/list-all-users',
          visibility: 'local_only',
        },
      ],
    };

    const sanitized = sanitizeSnapshotForPublic(syntheticLocal);
    expect(sanitized.edition).toBe('public');
    expect(sanitized.nodes.some((n) => n.id === 'secret-local-node')).toBe(false);
    expect(sanitized.endpoints.some((e) => e.path.includes('/api/debug'))).toBe(false);
  });

  it('strips source paths, unknown extra fields, and local_only operational artifacts via allowlist', () => {
    const poisonedLocal: AtlasSnapshot = {
      ...publicSnapshot,
      edition: 'local',
      workflows: [
        ...publicSnapshot.workflows,
        {
          ...publicSnapshot.workflows[0],
          id: 'secret-wf',
          visibility: 'local_only',
        },
      ],
      nodes: publicSnapshot.nodes.map((n, idx) =>
        idx === 0
          ? ({
              ...n,
              secretExtraField: 'INTERNAL_SHOULD_NOT_SURVIVE_SPREAD',
              sourceRefs: [
                {
                  repo: 'yantra_care',
                  file: ['backend', 'controllers', 'secretAdminController.js'].join('/'),
                  symbol: 'dumpAllPasswords',
                  lineRange: 'L12-L99',
                  description: 'Internal controller',
                },
              ],
            } as unknown as typeof n)
          : n
      ),
    };

    const sanitized = sanitizeSnapshotForPublic(poisonedLocal);
    const json = JSON.stringify(sanitized);
    expect(json).not.toContain('INTERNAL_SHOULD_NOT_SURVIVE_SPREAD');
    expect(json).not.toContain('secretAdminController.js');
    expect(json).not.toContain('dumpAllPasswords');
    expect(json).not.toContain('L12-L99');
    expect(sanitized.workflows.some((w) => w.id === 'secret-wf')).toBe(false);
    expect(sanitized.nodes[0].sourceRefs[0]?.file).toBe('verified-public-capability');
    expect(sanitized.nodes[0].sourceRefs[0]?.symbol).toBeUndefined();
    expect(sanitized.nodes[0].sourceRefs[0]?.lineRange).toBeUndefined();
  });

  it('denies items with missing/undefined visibility across all collections', () => {
    const missingVisLocal: AtlasSnapshot = {
      ...publicSnapshot,
      edition: 'local',
      workflows: [{ ...publicSnapshot.workflows[0], id: 'wf-missing-vis', visibility: undefined }],
      failureScenarios: [
        { ...publicSnapshot.failureScenarios[0], id: 'fs-missing-vis', visibility: undefined },
      ],
      deploymentStages: [
        { ...publicSnapshot.deploymentStages[0], id: 'ds-missing-vis', visibility: undefined },
      ],
      presentationScenes: [
        { ...publicSnapshot.presentationScenes[0], id: 'ps-missing-vis', visibility: undefined },
      ],
    };

    const sanitized = sanitizeSnapshotForPublic(missingVisLocal);
    expect(sanitized.workflows).toEqual([]);
    expect(sanitized.failureScenarios).toEqual([]);
    expect(sanitized.deploymentStages).toEqual([]);
    expect(sanitized.presentationScenes).toEqual([]);
  });

  it('detects nested generated .js.map files and redacts matched secret values cleanly', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-privacy-test-'));
    try {
      const assetsDir = path.join(tmpDir, 'assets');
      fs.mkdirSync(assetsDir, { recursive: true });
      fs.writeFileSync(
        path.join(assetsDir, 'index-fake.js.map'),
        '{"version":3,"sources":["secret.ts"]}',
        'utf8'
      );
      const fakeSecret = 'rzp_' + 'test_' + 'SuperSecretToken98765';
      fs.writeFileSync(
        path.join(assetsDir, 'leaked.js'),
        `const key = "${fakeSecret}";`,
        'utf8'
      );

      const violations = scanDirectoryForPrivacy(tmpDir, { rootDir: tmpDir });
      expect(violations.some((v) => v.rule.includes('Source map') && v.file === 'assets/index-fake.js.map')).toBe(
        true
      );
      const secretViolation = violations.find((v) => v.rule.includes('Razorpay'));
      expect(secretViolation).toBeDefined();
      expect(secretViolation!.redactedId).not.toContain('SuperSecretToken98765');
      expect(secretViolation!.redactedId).toContain('[REDACTED');
      expect(redactIdentifier('Razorpay', fakeSecret)).not.toContain('SuperSecretToken98765');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('passes automated privacy scan across all public artifacts and tracked source directories', () => {
    const violations = scanRepositoryPrivacy(process.cwd());
    expect(violations).toEqual([]);
  });
});
