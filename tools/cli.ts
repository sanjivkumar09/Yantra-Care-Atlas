import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AtlasSnapshotSchema } from '../src/schemas/architecture';
import { scanRepositories, type AtlasConfig } from './scanner/repoScanner';
import { buildSnapshotsFromScan } from './generators/snapshotBuilder';
import { scanDirectoryForPrivacy } from './validators/privacyCheck';
import type { AtlasSnapshot } from '../src/types/architecture';

const ROOT = process.cwd();

function loadConfig(): AtlasConfig {
  const argIdx = process.argv.indexOf('--config');
  const cfgPath =
    argIdx !== -1 && process.argv[argIdx + 1]
      ? path.resolve(ROOT, process.argv[argIdx + 1])
      : path.join(ROOT, 'atlas.config.json');

  if (!fs.existsSync(cfgPath)) {
    throw new Error(`Configuration file not found at ${cfgPath}. Copy atlas.config.example.json to atlas.config.json.`);
  }
  return JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as AtlasConfig;
}

function ensureDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
}

function validateSnapshotIntegrity(snapshot: AtlasSnapshot): string[] {
  const errors: string[] = [];
  const parsed = AtlasSnapshotSchema.safeParse(snapshot);
  if (!parsed.success) {
    for (const issue of parsed.error.issues.slice(0, 15)) {
      errors.push(`Schema error at ${issue.path.join('.')}: ${issue.message}`);
    }
    return errors;
  }

  const nodeIds = new Set(snapshot.nodes.map((n) => n.id));
  for (const edge of snapshot.edges) {
    if (!nodeIds.has(edge.source)) errors.push(`Edge ${edge.id} references missing source node: ${edge.source}`);
    if (!nodeIds.has(edge.target)) errors.push(`Edge ${edge.id} references missing target node: ${edge.target}`);
  }
  for (const wf of snapshot.workflows) {
    for (const step of wf.steps) {
      if (!nodeIds.has(step.fromNodeId)) errors.push(`Workflow ${wf.id} step ${step.stepNumber} missing fromNodeId: ${step.fromNodeId}`);
      if (!nodeIds.has(step.toNodeId)) errors.push(`Workflow ${wf.id} step ${step.stepNumber} missing toNodeId: ${step.toNodeId}`);
    }
  }
  for (const fsItem of snapshot.failureScenarios) {
    if (!nodeIds.has(fsItem.targetNodeId)) errors.push(`FailureScenario ${fsItem.id} missing targetNodeId: ${fsItem.targetNodeId}`);
  }
  return errors;
}

export function diffSnapshots(prev: AtlasSnapshot, next: AtlasSnapshot) {
  const prevNodeIds = new Set(prev.nodes.map((n) => n.id));
  const nextNodeIds = new Set(next.nodes.map((n) => n.id));
  const prevEpIds = new Set(prev.endpoints.map((e) => `${e.method} ${e.path}`));
  const nextEpIds = new Set(next.endpoints.map((e) => `${e.method} ${e.path}`));
  const prevTblIds = new Set(prev.tables.map((t) => t.name));
  const nextTblIds = new Set(next.tables.map((t) => t.name));

  return {
    previousGeneratedAt: prev.generatedAt,
    currentGeneratedAt: next.generatedAt,
    commits: next.repositories.map((r) => ({
      id: r.id,
      previous: prev.repositories.find((p) => p.id === r.id)?.commitHash || 'none',
      current: r.commitHash,
    })),
    addedNodes: [...nextNodeIds].filter((id) => !prevNodeIds.has(id)),
    removedNodes: [...prevNodeIds].filter((id) => !nextNodeIds.has(id)),
    addedEndpoints: [...nextEpIds].filter((id) => !prevEpIds.has(id)),
    removedEndpoints: [...prevEpIds].filter((id) => !nextEpIds.has(id)),
    addedTables: [...nextTblIds].filter((id) => !prevTblIds.has(id)),
    removedTables: [...prevTblIds].filter((id) => !nextTblIds.has(id)),
  };
}

async function main() {
  const cmd = process.argv[2] || 'generate';

  if (cmd === 'scan') {
    const config = loadConfig();
    const scan = scanRepositories(config);
    ensureDir(path.join(ROOT, 'data', 'private'));
    fs.writeFileSync(path.join(ROOT, 'data', 'private', 'scan-report.local.json'), JSON.stringify(scan, null, 2));
    console.log('=== Yantra Care Atlas Repository Scan ===');
    console.log(`Generated at: ${scan.generatedAt}`);
    console.log('Repositories:');
    for (const r of scan.repositories) {
      console.log(`  - ${r.id}: commit=${r.commitHash} branch=${r.branch} files=${r.fileCount}`);
    }
    console.log('Stats:', JSON.stringify(scan.stats));
    if (scan.warnings.length > 0) console.warn('Warnings:', scan.warnings);
    return;
  }

  if (cmd === 'generate') {
    const config = loadConfig();
    const scan = scanRepositories(config);
    const { localSnapshot, publicSnapshot } = buildSnapshotsFromScan(scan);

    const localErrors = validateSnapshotIntegrity(localSnapshot);
    const publicErrors = validateSnapshotIntegrity(publicSnapshot);
    if (localErrors.length || publicErrors.length) {
      console.error('Snapshot validation failed:', [...localErrors, ...publicErrors]);
      process.exit(1);
    }

    ensureDir(path.join(ROOT, 'data', 'private'));
    ensureDir(path.join(ROOT, 'data', 'public'));

    fs.writeFileSync(path.join(ROOT, 'data', 'private', 'atlas.local.json'), JSON.stringify(localSnapshot, null, 2));
    fs.writeFileSync(path.join(ROOT, 'data', 'public', 'atlas.public.json'), JSON.stringify(publicSnapshot, null, 2));

    const report = {
      generatedAt: publicSnapshot.generatedAt,
      edition: 'public',
      repositories: publicSnapshot.repositories,
      stats: {
        nodes: publicSnapshot.nodes.length,
        edges: publicSnapshot.edges.length,
        endpoints: publicSnapshot.endpoints.length,
        tables: publicSnapshot.tables.length,
        events: publicSnapshot.events.length,
        workflows: publicSnapshot.workflows.length,
        failureScenarios: publicSnapshot.failureScenarios.length,
        securityBoundaries: publicSnapshot.securityBoundaries.length,
        presentationScenes: publicSnapshot.presentationScenes.length,
        scannerStats: scan.stats,
      },
    };
    fs.writeFileSync(path.join(ROOT, 'data', 'public', 'analysis-report.json'), JSON.stringify(report, null, 2));

    // Record real initial snapshot entry in snapshots.json without fabricating history
    const snapshotsPath = path.join(ROOT, 'data', 'public', 'snapshots.json');
    const existingSnapshots: any[] = fs.existsSync(snapshotsPath)
      ? JSON.parse(fs.readFileSync(snapshotsPath, 'utf8'))
      : [];
    const entry = {
      id: `snap-${publicSnapshot.repositories.map((r) => r.commitHash).join('-')}`,
      generatedAt: publicSnapshot.generatedAt,
      repositories: publicSnapshot.repositories.map((r) => ({
        id: r.id,
        name: r.name,
        commitHash: r.commitHash,
        branch: r.branch,
        fileCount: r.fileCount,
      })),
      counts: report.stats,
    };
    const nextSnapshots = [
      entry,
      ...existingSnapshots.filter((s) => s.id !== entry.id),
    ].slice(0, 10);
    fs.writeFileSync(snapshotsPath, JSON.stringify(nextSnapshots, null, 2));

    const privacyViolations = scanDirectoryForPrivacy(path.join(ROOT, 'data', 'public'));
    if (privacyViolations.length > 0) {
      console.error('Public snapshot failed privacy check:', privacyViolations);
      process.exit(1);
    }

    console.log('✓ Generated data/private/atlas.local.json and sanitized data/public/atlas.public.json');
    console.log('✓ Stats:', JSON.stringify(report.stats));
    return;
  }

  if (cmd === 'validate') {
    const pubPath = path.join(ROOT, 'data', 'public', 'atlas.public.json');
    if (!fs.existsSync(pubPath)) {
      console.error('Missing data/public/atlas.public.json. Run npm run atlas:generate first.');
      process.exit(1);
    }
    const pub = JSON.parse(fs.readFileSync(pubPath, 'utf8')) as AtlasSnapshot;
    const errs = validateSnapshotIntegrity(pub);
    if (errs.length > 0) {
      console.error('Public snapshot validation failed:', errs);
      process.exit(1);
    }
    const privacyViolations = scanDirectoryForPrivacy(path.join(ROOT, 'data', 'public'));
    if (privacyViolations.length > 0) {
      console.error('Public privacy validation failed:', privacyViolations);
      process.exit(1);
    }
    console.log(`✓ Public snapshot valid (${pub.nodes.length} nodes, ${pub.edges.length} edges, ${pub.endpoints.length} endpoints, ${pub.tables.length} tables, ${pub.workflows.length} workflows).`);
    return;
  }

  if (cmd === 'diff') {
    const prevArg = process.argv[3];
    const pubPath = path.join(ROOT, 'data', 'public', 'atlas.public.json');
    const cur = JSON.parse(fs.readFileSync(pubPath, 'utf8')) as AtlasSnapshot;
    const prev = prevArg
      ? (JSON.parse(fs.readFileSync(path.resolve(ROOT, prevArg), 'utf8')) as AtlasSnapshot)
      : cur;
    console.log(JSON.stringify(diffSnapshots(prev, cur), null, 2));
    return;
  }

  console.error(`Unknown command: ${cmd}. Use scan | generate | validate | diff.`);
  process.exit(1);
}

const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isCli) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
