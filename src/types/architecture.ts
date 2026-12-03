export type ImplementationStatus =
  | 'verified_implemented'
  | 'partially_implemented'
  | 'planned'
  | 'deprecated'
  | 'inferred'
  | 'unknown';

export type EvidenceConfidence = 'high' | 'medium' | 'low';

export type PublicVisibility = 'public' | 'local_only';

export type ArchitectureLayer =
  | 'customer'
  | 'technician'
  | 'admin'
  | 'erp'
  | 'backend'
  | 'data'
  | 'infra'
  | 'external';

export type ComponentCategory =
  | 'client_app'
  | 'web_portal'
  | 'admin_tems'
  | 'erp_store'
  | 'api_gateway'
  | 'backend_service'
  | 'realtime'
  | 'worker_job'
  | 'database'
  | 'cache'
  | 'infrastructure'
  | 'external_service';

export type RelationshipType =
  | 'rest_api'
  | 'api_response'
  | 'db_read'
  | 'db_write'
  | 'websocket'
  | 'redis_op'
  | 'background_job'
  | 'auth'
  | 'payment_verification'
  | 'erp_sync'
  | 'notification'
  | 'dependency'
  | 'deployment'
  | 'business_workflow'
  | 'decision_path'
  | 'exception_path'
  | 'recovery_path';

export interface SourceReference {
  repo: string;
  file: string;
  symbol?: string;
  lineRange?: string;
  commitHash?: string;
  provenanceState?: 'committed' | 'modified_local' | 'untracked';
  description?: string;
}

export interface NodeFailureBehavior {
  scenarioId: string;
  impact: 'failed' | 'degraded' | 'unaffected';
  behavior: string;
  verified: boolean;
}

export interface ArchitectureNode {
  id: string;
  name: string;
  category: ComponentCategory;
  app: string;
  layer: ArchitectureLayer;
  zoomLevel: 1 | 2 | 3 | 4;
  parentId?: string;
  isGroup?: boolean;
  shortDescription: string;
  detailedDescription: string;
  responsibilities: string[];
  inputs: string[];
  outputs: string[];
  dependencies: string[];
  dependents: string[];
  relatedEndpoints: string[];
  relatedEntities: string[];
  relatedEvents: string[];
  securityConsiderations: string[];
  failureScenarios: NodeFailureBehavior[];
  status: ImplementationStatus;
  sourceRepo: string;
  sourceRefs: SourceReference[];
  evidenceConfidence: EvidenceConfidence;
  lastVerifiedDate: string;
  visibility: PublicVisibility;
  tags?: string[];
  metrics?: {
    endpointCount?: number;
    fileCount?: number;
    tableCount?: number;
  };
}

export interface ArchitectureEdge {
  id: string;
  source: string;
  target: string;
  direction: 'unidirectional' | 'bidirectional';
  relationshipType: RelationshipType;
  protocol: string;
  dataExchanged: string;
  trigger: string;
  workflows: string[];
  failureBehavior: string;
  supportingEvidence: string;
  animated?: boolean;
  visibility: PublicVisibility;
}

export interface ApiEndpoint {
  id: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  mountPrefixes?: string[];
  module: string;
  app: 'yantra_api' | 'yantra_erp';
  description: string;
  authRequired: boolean | 'unknown';
  authorizationRoles: string[];
  middlewareChain?: string[];
  controller: string;
  relatedServices: string[];
  validationSchema?: string;
  queryParams?: string[];
  requestBody?: string;
  responseStructure?: string;
  errorCodes: string[];
  callers: string[];
  relatedEntities: string[];
  relatedWorkflows: string[];
  relatedNodeId: string;
  status: ImplementationStatus;
  sourceRefs: SourceReference[];
  visibility: PublicVisibility;
}

export interface DatabaseColumn {
  name: string;
  type: string;
  nullable: boolean;
  isPrimaryKey?: boolean;
  isForeignKey?: boolean;
  isUnique?: boolean;
  defaultValue?: string;
}

export interface DatabaseRelationship {
  targetTable: string;
  type: 'one-to-many' | 'many-to-one' | 'one-to-one' | 'many-to-many';
  kind: 'declared_fk' | 'inferred_query';
  column: string;
  targetColumn: string;
  description?: string;
}

export interface DatabaseEntity {
  id: string;
  name: string;
  domain:
    | 'customers'
    | 'technicians'
    | 'bookings'
    | 'payments'
    | 'billing'
    | 'service_catalog'
    | 'serviceability'
    | 'store'
    | 'erp'
    | 'inventory'
    | 'notifications'
    | 'support'
    | 'analytics'
    | 'background_jobs'
    | 'engineering_tems';
  sourceSystem: 'yantra_care_mysql' | 'yantra_erp_prisma';
  description: string;
  columns: DatabaseColumn[];
  indexes: string[];
  relationships: DatabaseRelationship[];
  relatedServices: string[];
  relatedEndpoints: string[];
  migrationFile?: string;
  status: ImplementationStatus;
  sourceRefs: SourceReference[];
  visibility: PublicVisibility;
}

export interface RealtimeEvent {
  id: string;
  name: string;
  channelType: 'socketio' | 'redis_pubsub' | 'wss_tunnel' | 'fcm_push';
  direction: 'client_to_server' | 'server_to_client' | 'bidirectional' | 'worker_to_api';
  publisher: string;
  subscriber: string;
  payloadShape: string;
  authBoundary: string;
  trigger: string;
  destinationApp: string;
  dbUpdates: string[];
  retryBehavior: string;
  relatedNodeIds: string[];
  status: ImplementationStatus;
  sourceRefs: SourceReference[];
  visibility: PublicVisibility;
}

export interface WorkflowBranch {
  condition: string;
  targetStepIndex?: number;
  outcome: 'fallback' | 'error' | 'retry' | 'cancel' | 'recovered';
  description: string;
  verified: boolean;
}

export interface WorkflowStep {
  stepNumber: number;
  title: string;
  actor: string;
  fromNodeId: string;
  toNodeId: string;
  action: string;
  dataExchanged: string;
  protocol: string;
  stateTransition?: string;
  parallel?: boolean;
  verified?: boolean;
  branches?: WorkflowBranch[];
  sourceEvidence: string;
}

export interface BusinessWorkflow {
  id: string;
  title: string;
  category:
    | 'customer_journey'
    | 'technician_operations'
    | 'payments_billing'
    | 'erp_store'
    | 'realtime_notifications'
    | 'operations_deployment';
  summary: string;
  actors: string[];
  preconditions: string[];
  steps: WorkflowStep[];
  alternativeBranches: {
    title: string;
    trigger: string;
    behavior: string;
    recovery: string;
    verified: boolean;
    originStepNumber?: number;
  }[];
  stateMachineMermaid: string;
  sequenceMermaid: string;
  status: ImplementationStatus;
  sourceRefs: SourceReference[];
  visibility?: PublicVisibility;
}

export interface FailureScenario {
  id: string;
  title: string;
  targetNodeId: string;
  severity: 'critical' | 'major' | 'degraded';
  summary: string;
  failedNodeIds: string[];
  degradedNodeIds: string[];
  unaffectedNodeIds: string[];
  customerFeatureImpact: string[];
  technicianFeatureImpact: string[];
  unaffectedServices: string[];
  expectedBehavior: { text: string; verified: boolean }[];
  recoveryProcedures: { text: string; verified: boolean }[];
  dataConsistencyImplications: string;
  monitoringChecks: string[];
  visibility?: PublicVisibility;
}

export interface SecurityBoundary {
  id: string;
  title: string;
  layer: ArchitectureLayer;
  mechanism: string;
  description: string;
  controls: string[];
  protectedAssets: string[];
  status: ImplementationStatus;
  sourceRefs: SourceReference[];
  visibility: PublicVisibility;
}

export interface DeploymentStage {
  id: string;
  order: number;
  name: string;
  description: string;
  checks: string[];
  failureBehavior: string;
  rollbackLimitation?: string;
  sourceRef?: string;
  visibility?: PublicVisibility;
}

export interface PresentationScene {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  focusNodeIds: string[];
  highlightWorkflowId?: string;
  routeTarget: string;
  speakerNotes: string;
  keyTakeaways: string[];
  visibility?: PublicVisibility;
}

export interface RepositoryMetadata {
  id: string;
  name: string;
  role: string;
  techStack: string[];
  commitHash: string;
  fullCommitHash?: string;
  branch: string;
  dirty?: boolean;
  modifiedFilesCount?: number;
  lastCommitMessage?: string;
  fileCount: number;
  verifiedDate: string;
}

export interface UnresolvedFinding {
  id: string;
  area: string;
  description: string;
  classification: 'unresolved' | 'inferred' | 'partially_implemented' | 'planned';
  reason: string;
}

export interface AtlasSnapshot {
  schemaVersion: string;
  edition: 'public' | 'local';
  generatedAt: string;
  repositories: RepositoryMetadata[];
  nodes: ArchitectureNode[];
  edges: ArchitectureEdge[];
  endpoints: ApiEndpoint[];
  tables: DatabaseEntity[];
  events: RealtimeEvent[];
  workflows: BusinessWorkflow[];
  failureScenarios: FailureScenario[];
  securityBoundaries: SecurityBoundary[];
  deploymentStages: DeploymentStage[];
  presentationScenes: PresentationScene[];
  unresolvedFindings: UnresolvedFinding[];
}
