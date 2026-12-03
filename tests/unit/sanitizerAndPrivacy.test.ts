import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { sanitizeSnapshotForPublic, sanitizeText } from '../../tools/sanitizers/publicSanitizer';
import { scanDirectoryForPrivacy } from '../../tools/validators/privacyCheck';
import type { AtlasSnapshot } from '../../src/types/architecture';

const publicSnapshot = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'data/public/atlas.public.json'), 'utf8')
) as AtlasSnapshot;

describe('Public Sanitizer & Privacy Security Checks', () => {
  it('strips private paths, RFC1918/Tailscale IPs, and secrets from text', () => {
    const raw =
      'Connected from C:\\Users\\Asus\\secret\\file.js and /home/rohan-singh/yantra-care/.env using 172.16.178.43 and 100.64.10.5 with rzp_live_1234567890abcdef';
    const clean = sanitizeText(raw);
    expect(clean).not.toContain('C:\\Users\\Asus');
    expect(clean).not.toContain('/home/rohan-singh');
    expect(clean).not.toContain('172.16.178.43');
    expect(clean).not.toContain('100.64.10.5');
    expect(clean).not.toContain('rzp_live_');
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
                  file: 'backend/controllers/secretAdminController.js',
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
      workflows: [
        { ...publicSnapshot.workflows[0], id: 'wf-missing-vis', visibility: undefined },
      ],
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

  it('passes automated privacy scan across data/public', () => {
    const violations = scanDirectoryForPrivacy(path.resolve(process.cwd(), 'data/public'));
    expect(violations).toEqual([]);
  });
});
