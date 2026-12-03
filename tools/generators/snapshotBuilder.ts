import type { AtlasSnapshot, DatabaseEntity, RealtimeEvent } from '../../src/types/architecture';
import { CURATED_EDGES, CURATED_NODES } from '../../data/curated/nodesAndEdges';
import { CORE_INFERRED_TABLES } from '../../data/curated/coreTables';
import { BUSINESS_WORKFLOWS } from '../../data/curated/workflows';
import {
  DEPLOYMENT_STAGES,
  FAILURE_SCENARIOS,
  PRESENTATION_SCENES,
  SECURITY_BOUNDARIES,
  UNRESOLVED_FINDINGS,
} from '../../data/curated/operationsAndPresentation';
import type { ScanResult } from '../scanner/repoScanner';
import { sanitizeSnapshotForPublic } from '../sanitizers/publicSanitizer';

const EXTRA_VERIFIED_EVENTS: RealtimeEvent[] = [
  {
    id: 'evt-redis-socket-bridge',
    name: 'yc:socket:bridge',
    channelType: 'redis_pubsub',
    direction: 'worker_to_api',
    publisher: 'Yantra Worker / API Service',
    subscriber: 'Socket.IO Redis Adapter (yantra-api)',
    payloadShape: '{ room, event, data }',
    authBoundary: 'Authenticated internal Redis instance',
    trigger: 'Cross-process real-time state notification',
    destinationApp: 'customer_app / technician_app / web_admin',
    dbUpdates: [],
    retryBehavior: 'Transient pub/sub; critical state also persisted in MySQL notification_records',
    relatedNodeIds: ['infra-redis', 'rt-socketio', 'worker-core'],
    status: 'verified_implemented',
    sourceRefs: [{ repo: 'yantra-care', file: 'backend/socket.js', symbol: 'CROSS_PROCESS_SOCKET_CHANNEL' }],
    visibility: 'public',
  },
  {
    id: 'evt-wss-tunnel-handshake',
    name: 'wss:tunnel_handshake',
    channelType: 'wss_tunnel',
    direction: 'bidirectional',
    publisher: 'Yantra ERP CloudConnectorService',
    subscriber: 'Yantra Care TunnelBroker (/tunnel/v1)',
    payloadShape: 'Headers: X-Store-Id, X-Key-Id, X-Timestamp, X-Nonce, X-Signature',
    authBoundary: 'HMAC-SHA256 + 60s clock skew + 120s nonce replay check',
    trigger: 'ERP startup or exponential-backoff reconnect',
    destinationApp: 'yantra_api',
    dbUpdates: ['store_registry.is_online = 1', 'store_audit_log (WSS_CONNECTED)'],
    retryBehavior: 'CloudConnector reconnects from 2s up to 60s max backoff',
    relatedNodeIds: ['erp-cloud-connector', 'svc-tunnel-broker', 'db-mysql-primary'],
    status: 'verified_implemented',
    sourceRefs: [
      { repo: 'yantra-care', file: 'backend/services/tunnelBroker.js' },
      { repo: 'yantra-erp', file: 'src/backend/services/cloudConnector.service.ts' },
    ],
    visibility: 'public',
  },
  {
    id: 'evt-wss-rpc-catalog',
    name: 'wss:rpc_catalog_sync',
    channelType: 'wss_tunnel',
    direction: 'bidirectional',
    publisher: 'ERP Integration / Sync Dispatcher',
    subscriber: 'Yantra ERP CloudConnector (catalogProvider)',
    payloadShape: '{ jsonrpc: "2.0", method: "catalog.sync", params: { cursor, pageSize } }',
    authBoundary: 'Active authenticated WSS tunnel session per storeId',
    trigger: 'Admin catalog sync trigger or store_sync_jobs execution',
    destinationApp: 'yantra_erp -> yantra_api',
    dbUpdates: ['store_catalog_item', 'store_sync_jobs', 'store_registry.last_catalog_sync_at'],
    retryBehavior: 'store_sync_jobs retries up to 3 attempts; offline RPCs queue in store_outbound_queue',
    relatedNodeIds: ['job-store-sync', 'svc-tunnel-broker', 'erp-cloud-connector', 'db-mysql-store'],
    status: 'verified_implemented',
    sourceRefs: [{ repo: 'yantra-care', file: 'backend/services/erpApiClientService.js' }],
    visibility: 'public',
  },
  {
    id: 'evt-wss-rpc-reserve',
    name: 'wss:rpc_marketplace_reserve',
    channelType: 'wss_tunnel',
    direction: 'bidirectional',
    publisher: 'Technician Store Commerce Engine',
    subscriber: 'Yantra ERP MarketplaceOrderService',
    payloadShape: '{ idempotencyKey, orderNumber, technicianId, items[], shippingAddress }',
    authBoundary: 'Approved Technician + Authenticated Store WSS Tunnel',
    trigger: 'Technician parts order checkout',
    destinationApp: 'yantra_erp',
    dbUpdates: ['erp.marketplaceorder', 'erp.item stock reservation', 'technician_parts_orders'],
    retryBehavior: 'Idempotency key prevents duplicate reservation; worker expires stale unpaid holds',
    relatedNodeIds: ['svc-store-commerce', 'svc-tunnel-broker', 'erp-marketplace', 'job-reservation-expiry'],
    status: 'verified_implemented',
    sourceRefs: [{ repo: 'yantra-erp', file: 'src/backend/services/MarketplaceOrderService.ts' }],
    visibility: 'public',
  },
  {
    id: 'evt-fcm-push',
    name: 'fcm:push',
    channelType: 'fcm_push',
    direction: 'server_to_client',
    publisher: 'NotificationService (yantra-api / yantra-worker)',
    subscriber: 'Customer App / Technician App / Web PWA',
    payloadShape: '{ notification: { title, body }, data: { type, bookingId, orderId } }',
    authBoundary: 'Firebase Service Account + user_fcm_tokens registration',
    trigger: 'Booking confirmation, technician assignment, bill ready, warranty expiry reminder',
    destinationApp: 'customer_app / technician_app',
    dbUpdates: ['notification_records', 'prunes invalid user_fcm_tokens'],
    retryBehavior: 'In-app notification_records always saved in MySQL even if FCM fails',
    relatedNodeIds: ['svc-notifications', 'ext-firebase', 'app-customer-flutter', 'app-tech-flutter'],
    status: 'verified_implemented',
    sourceRefs: [{ repo: 'yantra-care', file: 'backend/services/notificationService.js' }],
    visibility: 'public',
  },
];

export function buildSnapshotsFromScan(scan: ScanResult): {
  localSnapshot: AtlasSnapshot;
  publicSnapshot: AtlasSnapshot;
} {
  // Merge SQL/Prisma discovered tables with curated core inferred tables (dedup by name)
  const seenTableNames = new Set(scan.discoveredTables.map((t) => t.name.toLowerCase()));
  const mergedTables: DatabaseEntity[] = [...scan.discoveredTables];
  for (const coreTbl of CORE_INFERRED_TABLES) {
    if (!seenTableNames.has(coreTbl.name.toLowerCase())) {
      mergedTables.push(coreTbl);
      seenTableNames.add(coreTbl.name.toLowerCase());
    }
  }

  // Merge Socket.IO scanned events with verified Redis/WSS/FCM events
  const seenEventIds = new Set(scan.discoveredEvents.map((e) => e.id));
  const mergedEvents: RealtimeEvent[] = [...scan.discoveredEvents];
  for (const ev of EXTRA_VERIFIED_EVENTS) {
    if (!seenEventIds.has(ev.id)) {
      mergedEvents.push(ev);
    }
  }

  const localSnapshot: AtlasSnapshot = {
    schemaVersion: '1.0.0',
    edition: 'local',
    generatedAt: scan.generatedAt,
    repositories: scan.repositories,
    nodes: CURATED_NODES,
    edges: CURATED_EDGES,
    endpoints: scan.discoveredEndpoints,
    tables: mergedTables,
    events: mergedEvents,
    workflows: BUSINESS_WORKFLOWS,
    failureScenarios: FAILURE_SCENARIOS,
    securityBoundaries: SECURITY_BOUNDARIES,
    deploymentStages: DEPLOYMENT_STAGES,
    presentationScenes: PRESENTATION_SCENES,
    unresolvedFindings: UNRESOLVED_FINDINGS,
  };

  const publicSnapshot = sanitizeSnapshotForPublic(localSnapshot);

  return { localSnapshot, publicSnapshot };
}
