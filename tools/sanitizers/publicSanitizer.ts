import type {
  AtlasSnapshot,
  SourceReference,
} from '../../src/types/architecture';

const FORBIDDEN_PATTERNS: RegExp[] = [
  /[A-Za-z]:\\Users\\[^\s"'`]+/gi,
  /\/home\/[a-zA-Z0-9._-]+\/[^\s"'`]*/gi,
  /\b(?:10|172\.(?:1[6-9]|2\d|3[01])|192\.168)\.\d{1,3}\.\d{1,3}(?::\d+)?\b/g,
  /\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b/g, // Tailscale CGNAT
  /rzp_(?:live|test)_[A-Za-z0-9]+/g,
  /AIza[0-9A-Za-z\-_]{35}/g,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
  /(?:JWT_SECRET|DB_PASSWORD|RAZORPAY_KEY_SECRET|REDIS_PASSWORD)\s*[:=]\s*[^\s,;]+/gi,
  /ssh\s+[^\s]+@[^\s]+/gi,
];

export function sanitizeText(input: string): string {
  let out = input;
  for (const rx of FORBIDDEN_PATTERNS) {
    out = out.replace(rx, '[REDACTED]');
  }
  return out;
}

export function sanitizeSourceRefs(refs: SourceReference[], isPublic: boolean): SourceReference[] {
  return refs.map((ref) => ({
    repo: ref.repo,
    file: sanitizeText(ref.file.replace(/^[A-Za-z]:[\\/].*?[\\/](yantra[_ ]care|yantra technecian|Yantra ERP)[\\/]/i, '')),
    symbol: ref.symbol ? sanitizeText(ref.symbol) : undefined,
    // In public edition, omit exact line-level code pointers for sensitive files while keeping module provenance
    lineRange: isPublic ? undefined : ref.lineRange,
    commitHash: ref.commitHash,
    description: ref.description ? sanitizeText(ref.description) : undefined,
  }));
}

/**
 * Allowlist-based physical sanitizer for the Public GitHub Pages edition.
 * Excludes all `local_only` entities and redacts any internal paths, IPs, credentials, or debug routes.
 */
export function sanitizeSnapshotForPublic(snapshot: AtlasSnapshot): AtlasSnapshot {
  const publicNodes = snapshot.nodes
    .filter((n) => n.visibility === 'public')
    .map((n) => ({
      ...n,
      shortDescription: sanitizeText(n.shortDescription),
      detailedDescription: sanitizeText(n.detailedDescription),
      responsibilities: n.responsibilities.map(sanitizeText),
      inputs: n.inputs.map(sanitizeText),
      outputs: n.outputs.map(sanitizeText),
      securityConsiderations: n.securityConsiderations.map(sanitizeText),
      sourceRefs: sanitizeSourceRefs(n.sourceRefs, true),
    }));

  const publicNodeIds = new Set(publicNodes.map((n) => n.id));

  const publicEdges = snapshot.edges
    .filter(
      (e) =>
        e.visibility === 'public' &&
        publicNodeIds.has(e.source) &&
        publicNodeIds.has(e.target)
    )
    .map((e) => ({
      ...e,
      dataExchanged: sanitizeText(e.dataExchanged),
      trigger: sanitizeText(e.trigger),
      failureBehavior: sanitizeText(e.failureBehavior),
      supportingEvidence: sanitizeText(e.supportingEvidence),
    }));

  const publicEndpoints = snapshot.endpoints
    .filter(
      (ep) =>
        ep.visibility === 'public' &&
        !ep.path.includes('/api/debug') &&
        !ep.path.includes('reset-for-testing')
    )
    .map((ep) => ({
      ...ep,
      description: sanitizeText(ep.description),
      sourceRefs: sanitizeSourceRefs(ep.sourceRefs, true),
    }));

  const publicTables = snapshot.tables
    .filter((t) => t.visibility === 'public')
    .map((t) => ({
      ...t,
      description: sanitizeText(t.description),
      migrationFile: t.migrationFile ? sanitizeText(t.migrationFile) : undefined,
      sourceRefs: sanitizeSourceRefs(t.sourceRefs, true),
    }));

  const publicEvents = snapshot.events
    .filter((ev) => ev.visibility === 'public')
    .map((ev) => ({
      ...ev,
      payloadShape: sanitizeText(ev.payloadShape),
      authBoundary: sanitizeText(ev.authBoundary),
      sourceRefs: sanitizeSourceRefs(ev.sourceRefs, true),
    }));

  const publicSecurity = snapshot.securityBoundaries
    .filter((sb) => sb.visibility === 'public')
    .map((sb) => ({
      ...sb,
      description: sanitizeText(sb.description),
      controls: sb.controls.map(sanitizeText),
      sourceRefs: sanitizeSourceRefs(sb.sourceRefs, true),
    }));

  return {
    schemaVersion: snapshot.schemaVersion,
    edition: 'public',
    generatedAt: snapshot.generatedAt,
    repositories: snapshot.repositories.map((r) => ({
      ...r,
      lastCommitMessage: r.lastCommitMessage ? sanitizeText(r.lastCommitMessage) : undefined,
    })),
    nodes: publicNodes,
    edges: publicEdges,
    endpoints: publicEndpoints,
    tables: publicTables,
    events: publicEvents,
    workflows: snapshot.workflows.map((w) => ({
      ...w,
      summary: sanitizeText(w.summary),
      sourceRefs: sanitizeSourceRefs(w.sourceRefs, true),
      steps: w.steps.map((s) => ({
        ...s,
        action: sanitizeText(s.action),
        dataExchanged: sanitizeText(s.dataExchanged),
        sourceEvidence: sanitizeText(s.sourceEvidence),
      })),
    })),
    failureScenarios: snapshot.failureScenarios.map((fs) => ({
      ...fs,
      summary: sanitizeText(fs.summary),
      dataConsistencyImplications: sanitizeText(fs.dataConsistencyImplications),
    })),
    securityBoundaries: publicSecurity,
    deploymentStages: snapshot.deploymentStages.map((ds) => ({
      ...ds,
      description: sanitizeText(ds.description),
      checks: ds.checks.map(sanitizeText),
      failureBehavior: sanitizeText(ds.failureBehavior),
      rollbackLimitation: ds.rollbackLimitation ? sanitizeText(ds.rollbackLimitation) : undefined,
    })),
    presentationScenes: snapshot.presentationScenes,
    unresolvedFindings: snapshot.unresolvedFindings,
  };
}
