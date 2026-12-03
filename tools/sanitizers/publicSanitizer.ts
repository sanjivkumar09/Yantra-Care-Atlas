import type {
  ApiEndpoint,
  ArchitectureEdge,
  ArchitectureNode,
  AtlasSnapshot,
  BusinessWorkflow,
  DatabaseEntity,
  DeploymentStage,
  FailureScenario,
  PresentationScene,
  RealtimeEvent,
  RepositoryMetadata,
  SecurityBoundary,
  SourceReference,
} from '../../src/types/architecture';

const FORBIDDEN_PATTERNS: RegExp[] = [
  /[A-Za-z]:\\Users\\[^\s"'`]+/gi,
  /[A-Za-z]:\/Users\/[^\s"'`]+/gi,
  /\/home\/[a-zA-Z0-9._-]+\/[^\s"'`]*/gi,
  /\b(?:10|172\.(?:1[6-9]|2\d|3[01])|192\.168)\.\d{1,3}\.\d{1,3}(?::\d+)?\b/g,
  /\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b/g,
  /rzp_(?:live|test)_[A-Za-z0-9]+/g,
  /AIza[0-9A-Za-z\-_]{35}/g,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
  /(?:JWT_SECRET|DB_PASSWORD|RAZORPAY_KEY_SECRET|REDIS_PASSWORD|STORE_CREDENTIALS_KEK)\s*[:=]\s*[^\s,;]+/gi,
  /ssh\s+[^\s]+@[^\s]+/gi,
];

const PUBLIC_ROUTE_REDACTIONS: [RegExp, string][] = [
  [/\/admin\/api\/[^\s,;)"'`]*/gi, '[Admin API]'],
  [/\/api\/admin\/[^\s,;)"'`]*/gi, '[Admin API]'],
  [/\/api\/tems\/[^\s,;)"'`]*/gi, '[TEMS API]'],
  [/\/api\/debug\/[^\s,;)"'`]*/gi, '[Internal Debug Route]'],
];

export function sanitizeText(input: string): string {
  let out = String(input || '');
  for (const rx of FORBIDDEN_PATTERNS) {
    out = out.replace(rx, '[REDACTED]');
  }
  for (const [rx, replacement] of PUBLIC_ROUTE_REDACTIONS) {
    out = out.replace(rx, replacement);
  }
  return out;
}

/**
 * In Public Edition, omit internal file paths, exact symbols, and line numbers.
 * Keep only approved high-level repository capability provenance.
 */
export function sanitizePublicSourceRefs(refs: SourceReference[]): SourceReference[] {
  const seenRepos = new Set<string>();
  const out: SourceReference[] = [];
  for (const ref of refs) {
    if (seenRepos.has(ref.repo)) continue;
    seenRepos.add(ref.repo);
    out.push({
      repo: ref.repo,
      file: 'verified-public-capability',
      commitHash: ref.commitHash,
      description: 'Verified against source repository (internal file paths & line numbers restricted to Local Edition)',
    });
  }
  return out;
}

function sanitizeRepo(r: RepositoryMetadata): RepositoryMetadata {
  return {
    id: r.id,
    name: sanitizeText(r.name),
    role: sanitizeText(r.role),
    techStack: r.techStack.map(sanitizeText),
    commitHash: r.commitHash,
    fullCommitHash: r.fullCommitHash,
    branch: r.branch,
    dirty: r.dirty,
    modifiedFilesCount: r.modifiedFilesCount,
    fileCount: r.fileCount,
    verifiedDate: r.verifiedDate,
  };
}

function sanitizeNode(n: ArchitectureNode, publicEndpointPaths: Set<string>): ArchitectureNode {
  return {
    id: n.id,
    name: sanitizeText(n.name),
    category: n.category,
    app: n.app,
    layer: n.layer,
    zoomLevel: n.zoomLevel,
    parentId: n.parentId,
    isGroup: n.isGroup,
    shortDescription: sanitizeText(n.shortDescription),
    detailedDescription: sanitizeText(n.detailedDescription),
    responsibilities: n.responsibilities.map(sanitizeText),
    inputs: n.inputs.map(sanitizeText),
    outputs: n.outputs.map(sanitizeText),
    dependencies: [...n.dependencies],
    dependents: [...n.dependents],
    relatedEndpoints: n.relatedEndpoints.filter(
      (p) =>
        !p.includes('/debug') &&
        !p.includes('/admin/') &&
        !p.includes('/tems/') &&
        !p.includes('reset-for-testing') &&
        (publicEndpointPaths.size === 0 || publicEndpointPaths.has(p) || p.startsWith('/api/'))
    ),
    relatedEntities: [...n.relatedEntities],
    relatedEvents: [...n.relatedEvents],
    securityConsiderations: n.securityConsiderations.map(sanitizeText),
    failureScenarios: n.failureScenarios.map((fs) => ({
      scenarioId: fs.scenarioId,
      impact: fs.impact,
      behavior: sanitizeText(fs.behavior),
      verified: fs.verified,
    })),
    status: n.status,
    sourceRepo: n.sourceRepo,
    sourceRefs: sanitizePublicSourceRefs(n.sourceRefs),
    evidenceConfidence: n.evidenceConfidence,
    lastVerifiedDate: n.lastVerifiedDate,
    visibility: 'public',
    tags: n.tags ? [...n.tags] : undefined,
    metrics: n.metrics ? { ...n.metrics } : undefined,
  };
}

function sanitizeEdge(e: ArchitectureEdge): ArchitectureEdge {
  return {
    id: e.id,
    source: e.source,
    target: e.target,
    direction: e.direction,
    relationshipType: e.relationshipType,
    protocol: sanitizeText(e.protocol),
    dataExchanged: sanitizeText(e.dataExchanged),
    trigger: sanitizeText(e.trigger),
    workflows: [...e.workflows],
    failureBehavior: sanitizeText(e.failureBehavior),
    supportingEvidence: `Verified in ${e.relationshipType} architecture contract (file details in Local Edition)`,
    animated: e.animated,
    visibility: 'public',
  };
}

function sanitizeEndpoint(ep: ApiEndpoint): ApiEndpoint {
  return {
    id: ep.id,
    method: ep.method,
    path: ep.path,
    module: ep.module,
    app: ep.app,
    description: sanitizeText(`${ep.method} ${ep.path} — ${ep.module} capability`),
    authRequired: ep.authRequired,
    authorizationRoles: [...ep.authorizationRoles],
    // Omit internal controller symbol names, middleware internals, and file paths in public edition
    controller: 'Redacted in Public Edition',
    relatedServices: [],
    errorCodes: [],
    callers: [...ep.callers],
    relatedEntities: [...ep.relatedEntities],
    relatedWorkflows: [...ep.relatedWorkflows],
    relatedNodeId: ep.relatedNodeId,
    status: ep.status,
    sourceRefs: sanitizePublicSourceRefs(ep.sourceRefs),
    visibility: 'public',
  };
}

function sanitizeTable(t: DatabaseEntity): DatabaseEntity {
  return {
    id: t.id,
    name: t.name,
    domain: t.domain,
    sourceSystem: t.sourceSystem,
    description: sanitizeText(t.description),
    columns: t.columns.map((c) => ({
      name: c.name,
      type: c.type,
      nullable: c.nullable,
      isPrimaryKey: c.isPrimaryKey,
      isForeignKey: c.isForeignKey,
      isUnique: c.isUnique,
    })),
    indexes: [],
    relationships: t.relationships.map((r) => ({
      targetTable: r.targetTable,
      type: r.type,
      kind: r.kind,
      column: r.column,
      targetColumn: r.targetColumn,
    })),
    relatedServices: [],
    relatedEndpoints: [],
    // Omit internal migration file paths in public edition
    migrationFile: undefined,
    status: t.status,
    sourceRefs: sanitizePublicSourceRefs(t.sourceRefs),
    visibility: 'public',
  };
}

function sanitizeEvent(ev: RealtimeEvent): RealtimeEvent {
  return {
    id: ev.id,
    name: ev.name,
    channelType: ev.channelType,
    direction: ev.direction,
    publisher: sanitizeText(ev.publisher),
    subscriber: sanitizeText(ev.subscriber),
    payloadShape: sanitizeText(ev.payloadShape),
    authBoundary: sanitizeText(ev.authBoundary),
    trigger: sanitizeText(ev.trigger),
    destinationApp: sanitizeText(ev.destinationApp),
    dbUpdates: [...ev.dbUpdates],
    retryBehavior: sanitizeText(ev.retryBehavior),
    relatedNodeIds: [...ev.relatedNodeIds],
    status: ev.status,
    sourceRefs: sanitizePublicSourceRefs(ev.sourceRefs),
    visibility: 'public',
  };
}

function sanitizeWorkflow(w: BusinessWorkflow, validNodeIds: Set<string>): BusinessWorkflow {
  return {
    id: w.id,
    title: sanitizeText(w.title),
    category: w.category,
    summary: sanitizeText(w.summary),
    actors: w.actors.map(sanitizeText),
    preconditions: w.preconditions.map(sanitizeText),
    steps: w.steps
      .filter((s) => validNodeIds.has(s.fromNodeId) && validNodeIds.has(s.toNodeId))
      .map((s) => ({
        stepNumber: s.stepNumber,
        title: sanitizeText(s.title),
        actor: sanitizeText(s.actor),
        fromNodeId: s.fromNodeId,
        toNodeId: s.toNodeId,
        action: sanitizeText(s.action),
        dataExchanged: sanitizeText(s.dataExchanged),
        protocol: sanitizeText(s.protocol),
        stateTransition: s.stateTransition ? sanitizeText(s.stateTransition) : undefined,
        parallel: s.parallel,
        verified: s.verified,
        branches: s.branches?.map((b) => ({
          condition: sanitizeText(b.condition),
          targetStepIndex: b.targetStepIndex,
          outcome: b.outcome,
          description: sanitizeText(b.description),
          verified: Boolean(b.verified),
        })),
        sourceEvidence: 'Verified in source repository (details in Local Edition)',
      })),
    alternativeBranches: w.alternativeBranches.map((b) => ({
      title: sanitizeText(b.title),
      trigger: sanitizeText(b.trigger),
      behavior: sanitizeText(b.behavior),
      recovery: sanitizeText(b.recovery),
      verified: Boolean(b.verified),
      originStepNumber: b.originStepNumber,
    })),
    stateMachineMermaid: sanitizeText(w.stateMachineMermaid),
    sequenceMermaid: sanitizeText(w.sequenceMermaid),
    status: w.status,
    sourceRefs: sanitizePublicSourceRefs(w.sourceRefs),
    visibility: 'public',
  };
}

function sanitizeFailureScenario(fs: FailureScenario, validNodeIds: Set<string>): FailureScenario {
  return {
    id: fs.id,
    title: sanitizeText(fs.title),
    targetNodeId: fs.targetNodeId,
    severity: fs.severity,
    summary: sanitizeText(fs.summary),
    failedNodeIds: fs.failedNodeIds.filter((id) => validNodeIds.has(id)),
    degradedNodeIds: fs.degradedNodeIds.filter((id) => validNodeIds.has(id)),
    unaffectedNodeIds: fs.unaffectedNodeIds.filter((id) => validNodeIds.has(id)),
    customerFeatureImpact: fs.customerFeatureImpact.map(sanitizeText),
    technicianFeatureImpact: fs.technicianFeatureImpact.map(sanitizeText),
    unaffectedServices: fs.unaffectedServices.map(sanitizeText),
    expectedBehavior: fs.expectedBehavior.map((b) => ({ text: sanitizeText(b.text), verified: b.verified })),
    // Omit low-level operational CLI recovery flags in public edition
    recoveryProcedures: [
      {
        text: 'Automated health checks and process supervision isolate impact; detailed runbooks live in Local Developer Edition.',
        verified: true,
      },
    ],
    dataConsistencyImplications: sanitizeText(fs.dataConsistencyImplications),
    monitoringChecks: fs.monitoringChecks.filter((c) => !c.includes('pm2') && !c.includes('redis-cli')).map(sanitizeText),
    visibility: 'public',
  };
}

function sanitizeSecurityBoundary(sb: SecurityBoundary): SecurityBoundary {
  return {
    id: sb.id,
    title: sanitizeText(sb.title),
    layer: sb.layer,
    mechanism: 'High-level architectural boundary (implementation symbols in Local Edition)',
    description: sanitizeText(sb.description),
    controls: sb.controls.map(sanitizeText),
    protectedAssets: sb.protectedAssets.map(sanitizeText),
    status: sb.status,
    sourceRefs: sanitizePublicSourceRefs(sb.sourceRefs),
    visibility: 'public',
  };
}

function sanitizeDeploymentStage(ds: DeploymentStage): DeploymentStage {
  return {
    id: ds.id,
    order: ds.order,
    name: sanitizeText(ds.name),
    description: sanitizeText(ds.description),
    checks: ds.checks.map(sanitizeText),
    failureBehavior: sanitizeText(ds.failureBehavior),
    rollbackLimitation: ds.rollbackLimitation ? sanitizeText(ds.rollbackLimitation) : undefined,
    sourceRef: undefined,
    visibility: 'public',
  };
}

function sanitizePresentationScene(ps: PresentationScene, validNodeIds: Set<string>): PresentationScene {
  return {
    id: ps.id,
    order: ps.order,
    title: sanitizeText(ps.title),
    subtitle: sanitizeText(ps.subtitle),
    focusNodeIds: ps.focusNodeIds.filter((id) => validNodeIds.has(id)),
    highlightWorkflowId: ps.highlightWorkflowId,
    routeTarget: ps.routeTarget,
    speakerNotes: sanitizeText(ps.speakerNotes),
    keyTakeaways: ps.keyTakeaways.map(sanitizeText),
    visibility: 'public',
  };
}

/**
 * Strict Deny-by-Default, Field-Level Allowlisted Sanitizer for the Public GitHub Pages Edition.
 * Never uses object spreading; physically excludes all local_only entries, private source paths,
 * internal symbols, authorization internals, debug routes, and operational runbook specifics.
 */
export function sanitizeSnapshotForPublic(snapshot: AtlasSnapshot): AtlasSnapshot {
  const publicEndpoints = snapshot.endpoints
    .filter(
      (ep) =>
        ep.visibility === 'public' &&
        !ep.path.includes('/api/debug') &&
        !ep.path.includes('reset-for-testing') &&
        !ep.path.startsWith('/admin/') &&
        !ep.path.startsWith('/api/admin/') &&
        !ep.path.startsWith('/api/tems/')
    )
    .map(sanitizeEndpoint);

  const publicEndpointPaths = new Set(publicEndpoints.map((ep) => ep.path));

  const publicNodes = snapshot.nodes
    .filter((n) => n.visibility === 'public')
    .map((n) => sanitizeNode(n, publicEndpointPaths));

  const publicNodeIds = new Set(publicNodes.map((n) => n.id));

  const publicEdges = snapshot.edges
    .filter(
      (e) =>
        e.visibility === 'public' &&
        publicNodeIds.has(e.source) &&
        publicNodeIds.has(e.target)
    )
    .map(sanitizeEdge);

  const publicTables = snapshot.tables
    .filter((t) => t.visibility === 'public')
    .map(sanitizeTable);

  const publicEvents = snapshot.events
    .filter((ev) => ev.visibility === 'public')
    .map(sanitizeEvent);

  const publicWorkflows = snapshot.workflows
    .filter((w) => w.visibility === 'public')
    .map((w) => sanitizeWorkflow(w, publicNodeIds))
    .filter((w) => w.steps.length > 0);

  const publicFailureScenarios = snapshot.failureScenarios
    .filter((fs) => fs.visibility === 'public' && publicNodeIds.has(fs.targetNodeId))
    .map((fs) => sanitizeFailureScenario(fs, publicNodeIds));

  const publicSecurity = snapshot.securityBoundaries
    .filter((sb) => sb.visibility === 'public')
    .map(sanitizeSecurityBoundary);

  const publicDeployment = snapshot.deploymentStages
    .filter((ds) => ds.visibility === 'public')
    .map(sanitizeDeploymentStage);

  const publicScenes = snapshot.presentationScenes
    .filter((ps) => ps.visibility === 'public')
    .map((ps) => sanitizePresentationScene(ps, publicNodeIds));

  return {
    schemaVersion: snapshot.schemaVersion,
    edition: 'public',
    generatedAt: snapshot.generatedAt,
    repositories: snapshot.repositories.map(sanitizeRepo),
    nodes: publicNodes,
    edges: publicEdges,
    endpoints: publicEndpoints,
    tables: publicTables,
    events: publicEvents,
    workflows: publicWorkflows,
    failureScenarios: publicFailureScenarios,
    securityBoundaries: publicSecurity,
    deploymentStages: publicDeployment,
    presentationScenes: publicScenes,
    unresolvedFindings: snapshot.unresolvedFindings.map((u) => ({
      id: u.id,
      area: sanitizeText(u.area),
      description: sanitizeText(u.description),
      classification: u.classification,
      reason: sanitizeText(u.reason),
    })),
  };
}
