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

  it('passes automated privacy scan across data/public', () => {
    const violations = scanDirectoryForPrivacy(path.resolve(process.cwd(), 'data/public'));
    expect(violations).toEqual([]);
  });
});
