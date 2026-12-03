import { z } from 'zod';

export const ImplementationStatusSchema = z.enum([
  'verified_implemented',
  'partially_implemented',
  'planned',
  'deprecated',
  'inferred',
  'unknown',
]);

export const EvidenceConfidenceSchema = z.enum(['high', 'medium', 'low']);
export const PublicVisibilitySchema = z.enum(['public', 'local_only']);

export const ArchitectureLayerSchema = z.enum([
  'customer',
  'technician',
  'admin',
  'erp',
  'backend',
  'data',
  'infra',
  'external',
]);

export const ComponentCategorySchema = z.enum([
  'client_app',
  'web_portal',
  'admin_tems',
  'erp_store',
  'api_gateway',
  'backend_service',
  'realtime',
  'worker_job',
  'database',
  'cache',
  'infrastructure',
  'external_service',
]);

export const RelationshipTypeSchema = z.enum([
  'rest_api',
  'api_response',
  'db_read',
  'db_write',
  'websocket',
  'redis_op',
  'background_job',
  'auth',
  'payment_verification',
  'erp_sync',
  'notification',
  'dependency',
  'deployment',
  'business_workflow',
  'decision_path',
  'exception_path',
  'recovery_path',
]);

export const SourceReferenceSchema = z.object({
  repo: z.string().min(1),
  file: z.string().min(1),
  symbol: z.string().optional(),
  lineRange: z.string().optional(),
  commitHash: z.string().optional(),
  provenanceState: z.enum(['committed', 'modified_local', 'untracked']).optional(),
  description: z.string().optional(),
});

export const NodeFailureBehaviorSchema = z.object({
  scenarioId: z.string().min(1),
  impact: z.enum(['failed', 'degraded', 'unaffected']),
  behavior: z.string().min(1),
  verified: z.boolean(),
});

export const ArchitectureNodeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: ComponentCategorySchema,
  app: z.string().min(1),
  layer: ArchitectureLayerSchema,
  zoomLevel: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  parentId: z.string().optional(),
  isGroup: z.boolean().optional(),
  shortDescription: z.string().min(1),
  detailedDescription: z.string().min(1),
  responsibilities: z.array(z.string()),
  inputs: z.array(z.string()),
  outputs: z.array(z.string()),
  dependencies: z.array(z.string()),
  dependents: z.array(z.string()),
  relatedEndpoints: z.array(z.string()),
  relatedEntities: z.array(z.string()),
  relatedEvents: z.array(z.string()),
  securityConsiderations: z.array(z.string()),
  failureScenarios: z.array(NodeFailureBehaviorSchema),
  status: ImplementationStatusSchema,
  sourceRepo: z.string().min(1),
  sourceRefs: z.array(SourceReferenceSchema),
  evidenceConfidence: EvidenceConfidenceSchema,
  lastVerifiedDate: z.string().min(1),
  visibility: PublicVisibilitySchema,
  tags: z.array(z.string()).optional(),
  metrics: z
    .object({
      endpointCount: z.number().optional(),
      fileCount: z.number().optional(),
      tableCount: z.number().optional(),
    })
    .optional(),
});

export const ArchitectureEdgeSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  direction: z.enum(['unidirectional', 'bidirectional']),
  relationshipType: RelationshipTypeSchema,
  protocol: z.string().min(1),
  dataExchanged: z.string().min(1),
  trigger: z.string().min(1),
  workflows: z.array(z.string()),
  failureBehavior: z.string().min(1),
  supportingEvidence: z.string().min(1),
  animated: z.boolean().optional(),
  visibility: PublicVisibilitySchema,
});

export const ApiEndpointSchema = z.object({
  id: z.string().min(1),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']),
  path: z.string().min(1),
  mountPrefixes: z.array(z.string()).optional(),
  module: z.string().min(1),
  app: z.enum(['yantra_api', 'yantra_erp']),
  description: z.string().min(1),
  authRequired: z.union([z.boolean(), z.literal('unknown')]),
  authorizationRoles: z.array(z.string()),
  middlewareChain: z.array(z.string()).optional(),
  controller: z.string().min(1),
  relatedServices: z.array(z.string()),
  validationSchema: z.string().optional(),
  queryParams: z.array(z.string()).optional(),
  requestBody: z.string().optional(),
  responseStructure: z.string().optional(),
  errorCodes: z.array(z.string()),
  callers: z.array(z.string()),
  relatedEntities: z.array(z.string()),
  relatedWorkflows: z.array(z.string()),
  relatedNodeId: z.string().min(1),
  status: ImplementationStatusSchema,
  sourceRefs: z.array(SourceReferenceSchema),
  visibility: PublicVisibilitySchema,
});

export const DatabaseColumnSchema = z.object({
  name: z.string().min(1),
  type: z.string().min(1),
  nullable: z.boolean(),
  isPrimaryKey: z.boolean().optional(),
  isForeignKey: z.boolean().optional(),
  isUnique: z.boolean().optional(),
  defaultValue: z.string().optional(),
});

export const DatabaseRelationshipSchema = z.object({
  targetTable: z.string().min(1),
  type: z.enum(['one-to-many', 'many-to-one', 'one-to-one', 'many-to-many']),
  kind: z.enum(['declared_fk', 'inferred_query']),
  column: z.string().min(1),
  targetColumn: z.string().min(1),
  description: z.string().optional(),
});

export const DatabaseEntitySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  domain: z.enum([
    'customers',
    'technicians',
    'bookings',
    'payments',
    'billing',
    'service_catalog',
    'serviceability',
    'store',
    'erp',
    'inventory',
    'notifications',
    'support',
    'analytics',
    'background_jobs',
    'engineering_tems',
  ]),
  sourceSystem: z.enum(['yantra_care_mysql', 'yantra_erp_prisma']),
  description: z.string().min(1),
  columns: z.array(DatabaseColumnSchema),
  indexes: z.array(z.string()),
  relationships: z.array(DatabaseRelationshipSchema),
  relatedServices: z.array(z.string()),
  relatedEndpoints: z.array(z.string()),
  migrationFile: z.string().optional(),
  status: ImplementationStatusSchema,
  sourceRefs: z.array(SourceReferenceSchema),
  visibility: PublicVisibilitySchema,
});

export const RealtimeEventSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  channelType: z.enum(['socketio', 'redis_pubsub', 'wss_tunnel', 'fcm_push']),
  direction: z.enum(['client_to_server', 'server_to_client', 'bidirectional', 'worker_to_api']),
  publisher: z.string().min(1),
  subscriber: z.string().min(1),
  payloadShape: z.string().min(1),
  authBoundary: z.string().min(1),
  trigger: z.string().min(1),
  destinationApp: z.string().min(1),
  dbUpdates: z.array(z.string()),
  retryBehavior: z.string().min(1),
  relatedNodeIds: z.array(z.string()),
  status: ImplementationStatusSchema,
  sourceRefs: z.array(SourceReferenceSchema),
  visibility: PublicVisibilitySchema,
});

export const WorkflowBranchSchema = z.object({
  condition: z.string().min(1),
  targetStepIndex: z.number().optional(),
  outcome: z.enum(['fallback', 'error', 'retry', 'cancel', 'recovered']),
  description: z.string().min(1),
  verified: z.boolean(),
});

export const WorkflowStepSchema = z.object({
  stepNumber: z.number().int().positive(),
  title: z.string().min(1),
  actor: z.string().min(1),
  fromNodeId: z.string().min(1),
  toNodeId: z.string().min(1),
  action: z.string().min(1),
  dataExchanged: z.string().min(1),
  protocol: z.string().min(1),
  stateTransition: z.string().optional(),
  parallel: z.boolean().optional(),
  verified: z.boolean().optional(),
  branches: z.array(WorkflowBranchSchema).optional(),
  sourceEvidence: z.string().min(1),
});

export const BusinessWorkflowSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  category: z.enum([
    'customer_journey',
    'technician_operations',
    'payments_billing',
    'erp_store',
    'realtime_notifications',
    'operations_deployment',
  ]),
  summary: z.string().min(1),
  actors: z.array(z.string()),
  preconditions: z.array(z.string()),
  steps: z.array(WorkflowStepSchema).min(1),
  alternativeBranches: z.array(
    z.object({
      title: z.string().min(1),
      trigger: z.string().min(1),
      behavior: z.string().min(1),
      recovery: z.string().min(1),
      verified: z.boolean(),
      originStepNumber: z.number().int().positive().optional(),
    })
  ),
  stateMachineMermaid: z.string().min(1),
  sequenceMermaid: z.string().min(1),
  status: ImplementationStatusSchema,
  sourceRefs: z.array(SourceReferenceSchema),
  visibility: PublicVisibilitySchema.optional(),
});

export const FailureScenarioSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  targetNodeId: z.string().min(1),
  severity: z.enum(['critical', 'major', 'degraded']),
  summary: z.string().min(1),
  failedNodeIds: z.array(z.string()),
  degradedNodeIds: z.array(z.string()),
  unaffectedNodeIds: z.array(z.string()),
  customerFeatureImpact: z.array(z.string()),
  technicianFeatureImpact: z.array(z.string()),
  unaffectedServices: z.array(z.string()),
  expectedBehavior: z.array(z.object({ text: z.string(), verified: z.boolean() })),
  recoveryProcedures: z.array(z.object({ text: z.string(), verified: z.boolean() })),
  dataConsistencyImplications: z.string().min(1),
  monitoringChecks: z.array(z.string()),
  visibility: PublicVisibilitySchema.optional(),
});

export const SecurityBoundarySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  layer: ArchitectureLayerSchema,
  mechanism: z.string().min(1),
  description: z.string().min(1),
  controls: z.array(z.string()),
  protectedAssets: z.array(z.string()),
  status: ImplementationStatusSchema,
  sourceRefs: z.array(SourceReferenceSchema),
  visibility: PublicVisibilitySchema,
});

export const DeploymentStageSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().positive(),
  name: z.string().min(1),
  description: z.string().min(1),
  checks: z.array(z.string()),
  failureBehavior: z.string().min(1),
  rollbackLimitation: z.string().optional(),
  sourceRef: z.string().optional(),
  visibility: PublicVisibilitySchema.optional(),
});

export const PresentationSceneSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().positive(),
  title: z.string().min(1),
  subtitle: z.string().min(1),
  focusNodeIds: z.array(z.string()),
  highlightWorkflowId: z.string().optional(),
  routeTarget: z.string().min(1),
  speakerNotes: z.string().min(1),
  keyTakeaways: z.array(z.string()),
  visibility: PublicVisibilitySchema.optional(),
});

export const RepositoryMetadataSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  role: z.string().min(1),
  techStack: z.array(z.string()),
  commitHash: z.string().min(1),
  fullCommitHash: z.string().optional(),
  branch: z.string().min(1),
  dirty: z.boolean().optional(),
  modifiedFilesCount: z.number().int().nonnegative().optional(),
  lastCommitMessage: z.string().optional(),
  fileCount: z.number().int().nonnegative(),
  verifiedDate: z.string().min(1),
});

export const UnresolvedFindingSchema = z.object({
  id: z.string().min(1),
  area: z.string().min(1),
  description: z.string().min(1),
  classification: z.enum(['unresolved', 'inferred', 'partially_implemented', 'planned']),
  reason: z.string().min(1),
});

export const AtlasSnapshotSchema = z.object({
  schemaVersion: z.string().min(1),
  edition: z.enum(['public', 'local']),
  generatedAt: z.string().min(1),
  repositories: z.array(RepositoryMetadataSchema),
  nodes: z.array(ArchitectureNodeSchema),
  edges: z.array(ArchitectureEdgeSchema),
  endpoints: z.array(ApiEndpointSchema),
  tables: z.array(DatabaseEntitySchema),
  events: z.array(RealtimeEventSchema),
  workflows: z.array(BusinessWorkflowSchema),
  failureScenarios: z.array(FailureScenarioSchema),
  securityBoundaries: z.array(SecurityBoundarySchema),
  deploymentStages: z.array(DeploymentStageSchema),
  presentationScenes: z.array(PresentationSceneSchema),
  unresolvedFindings: z.array(UnresolvedFindingSchema),
});
