import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as acorn from 'acorn';
import type {
  ApiEndpoint,
  DatabaseColumn,
  DatabaseEntity,
  DatabaseRelationship,
  RealtimeEvent,
  RepositoryMetadata,
} from '../../src/types/architecture';

export interface AtlasConfig {
  repositories: {
    'yantra-care': string;
    'yantra-care-flutter': string;
    'yantra-tech-flutter': string;
    'yantra-erp': string;
  };
  excludePatterns?: string[];
}

export interface ScanResult {
  generatedAt: string;
  repositories: RepositoryMetadata[];
  discoveredEndpoints: ApiEndpoint[];
  discoveredTables: DatabaseEntity[];
  discoveredEvents: RealtimeEvent[];
  flutterCustomerSummary: {
    screens: string[];
    providers: string[];
    services: string[];
    routes: string[];
  };
  flutterTechSummary: {
    screens: string[];
    providers: string[];
    services: string[];
  };
  stats: {
    totalFilesScanned: number;
    jsAstParsedFiles: number;
    sqlFilesParsed: number;
    prismaModelsParsed: number;
    dartFilesParsed: number;
    endpointsDiscovered: number;
    tablesDiscovered: number;
    eventsDiscovered: number;
  };
  warnings: string[];
}

const DEFAULT_IGNORE = new Set([
  'node_modules',
  '.git',
  'build',
  'dist',
  'dist-electron',
  '.dart_tool',
  '.venv',
  'backups',
  'logs',
  'uploads',
  'coverage',
  'keystore',
  '.gradle',
  '.idea',
  '.vscode',
  'graphify-out',
  '.artifacts',
  '.agents',
  '.claude',
  'tests',
]);

function walkFiles(dir: string, extRegex: RegExp, ignore = DEFAULT_IGNORE): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignore.has(entry.name)) continue;
    // Never scan env or private key files
    if (/^\.env/i.test(entry.name) || /\.(pem|key|jks|p12|keystore)$/i.test(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, extRegex, ignore));
    } else if (extRegex.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function readGitMeta(repoPath: string, id: string, name: string, role: string, techStack: string[]): RepositoryMetadata {
  let commitHash = 'unknown';
  let branch = 'unknown';
  let lastCommitMessage = '';
  try {
    commitHash = execFileSync('git', ['-C', repoPath, 'rev-parse', '--short=9', 'HEAD'], { encoding: 'utf8' }).trim();
    branch = execFileSync('git', ['-C', repoPath, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).trim();
    lastCommitMessage = execFileSync('git', ['-C', repoPath, 'log', '-1', '--pretty=%s'], { encoding: 'utf8' }).trim();
  } catch {
    // Fallback if git metadata unavailable
  }
  const files = walkFiles(repoPath, /\.(js|mjs|cjs|ts|tsx|dart|sql|prisma|sh)$/i);
  return {
    id,
    name,
    role,
    techStack,
    commitHash,
    branch,
    lastCommitMessage,
    fileCount: files.length,
    verifiedDate: new Date().toISOString().slice(0, 10),
  };
}

function walkAst(node: any, visitor: (n: any) => void) {
  if (!node || typeof node !== 'object') return;
  visitor(node);
  for (const key of Object.keys(node)) {
    const val = node[key];
    if (Array.isArray(val)) {
      for (const item of val) walkAst(item, visitor);
    } else if (val && typeof val === 'object' && typeof val.type === 'string') {
      walkAst(val, visitor);
    }
  }
}

function extractRouteMountPrefixes(routesIndexPath: string): Map<string, string> {
  const prefixMap = new Map<string, string>();
  if (!fs.existsSync(routesIndexPath)) return prefixMap;
  const src = fs.readFileSync(routesIndexPath, 'utf8');
  const importToFile = new Map<string, string>();

  try {
    const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module' });
    walkAst(ast, (node) => {
      if (node.type === 'ImportDeclaration' && node.source?.value) {
        for (const spec of node.specifiers || []) {
          if (spec.local?.name) {
            importToFile.set(spec.local.name, String(node.source.value));
          }
        }
      }
      if (
        node.type === 'CallExpression' &&
        node.callee?.type === 'MemberExpression' &&
        node.callee.object?.name === 'app' &&
        node.callee.property?.name === 'use' &&
        node.arguments?.length >= 2
      ) {
        const arg0 = node.arguments[0];
        const prefix = arg0.type === 'Literal' ? String(arg0.value) : null;
        const lastArg = node.arguments[node.arguments.length - 1];
        if (prefix && lastArg?.type === 'Identifier') {
          const importPath = importToFile.get(lastArg.name);
          if (importPath) {
            const base = path.basename(importPath);
            if (!prefixMap.has(base)) prefixMap.set(base, prefix);
          }
        }
      }
    });
  } catch {
    // fallback regex if needed
  }
  return prefixMap;
}

function inferModuleFromFile(fileName: string): string {
  return fileName
    .replace(/Routes?\.js$/i, '')
    .replace(/Api/i, '')
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .toLowerCase();
}

function inferNodeIdForModule(mod: string): string {
  if (mod.includes('auth')) return 'svc-auth';
  if (mod.includes('booking') || mod.includes('inspection') || mod.includes('availability')) return 'svc-booking-engine';
  if (mod.includes('payment') || mod.includes('billing')) return 'svc-payment-billing';
  if (mod.includes('yani') || mod.includes('ai') || mod.includes('diagnosis')) return 'svc-yani';
  if (mod.includes('store_integration') || mod.includes('storeintegration')) return 'svc-erp-integration';
  if (mod.includes('technician')) return 'svc-technician-ops';
  if (mod.includes('service') || mod.includes('location')) return 'svc-serviceability';
  if (mod.includes('notification') || mod.includes('sms')) return 'svc-notifications';
  if (mod.includes('product') || mod.includes('cart') || mod.includes('order')) return 'svc-store-commerce';
  if (mod.includes('admin') || mod.includes('dm') || mod.includes('tems')) return 'svc-admin-api';
  if (mod.includes('support') || mod.includes('chat')) return 'svc-support';
  return 'api-core';
}

function scanExpressRoutesAst(
  routeFile: string,
  repoRoot: string,
  mountPrefix: string,
  app: 'yantra_api' | 'yantra_erp'
): { endpoints: ApiEndpoint[]; parsedOk: boolean } {
  const src = fs.readFileSync(routeFile, 'utf8');
  const relPath = path.relative(repoRoot, routeFile).replace(/\\/g, '/');
  const fileName = path.basename(routeFile);
  const mod = inferModuleFromFile(fileName);
  const endpoints: ApiEndpoint[] = [];
  let parsedOk = false;

  const isSensitiveDebug = fileName.toLowerCase().includes('debug');

  try {
    const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
    parsedOk = true;
    walkAst(ast, (node) => {
      if (
        node.type === 'CallExpression' &&
        node.callee?.type === 'MemberExpression' &&
        ['router', 'app', 'inspectionFeeAdminRouter'].includes(node.callee.object?.name) &&
        ['get', 'post', 'put', 'patch', 'delete'].includes(node.callee.property?.name) &&
        node.arguments?.length >= 2
      ) {
        const method = node.callee.property.name.toUpperCase() as ApiEndpoint['method'];
        const firstArg = node.arguments[0];
        if (firstArg.type !== 'Literal' || typeof firstArg.value !== 'string') return;
        const subPath = firstArg.value;
        const fullPath = `${mountPrefix === '/' ? '' : mountPrefix}${subPath === '/' ? '' : subPath}` || '/';

        const middlewareNames: string[] = [];
        for (let i = 1; i < node.arguments.length - 1; i++) {
          const arg = node.arguments[i];
          if (arg.type === 'Identifier') middlewareNames.push(arg.name);
          else if (arg.type === 'CallExpression' && arg.callee?.name) middlewareNames.push(arg.callee.name);
        }
        const handlerArg = node.arguments[node.arguments.length - 1];
        const controller =
          handlerArg?.type === 'Identifier'
            ? handlerArg.name
            : handlerArg?.type === 'MemberExpression'
              ? handlerArg.property?.name || 'handler'
              : 'inlineHandler';

        const authRequired =
          middlewareNames.some((m) => /auth|admin|dm|hmac|approved/i.test(m)) ||
          mountPrefix.startsWith('/admin') ||
          mountPrefix.startsWith('/api/admin') ||
          mountPrefix.startsWith('/api/tems');

        const roles: string[] = [];
        if (middlewareNames.some((m) => /admin/i.test(m)) || mountPrefix.includes('admin')) roles.push('admin');
        if (middlewareNames.some((m) => /technician|approved/i.test(m)) || fullPath.includes('technician')) roles.push('technician');
        if (middlewareNames.some((m) => /hmac/i.test(m))) roles.push('erp_store_hmac');
        if (roles.length === 0 && authRequired) roles.push('authenticated_user');
        if (!authRequired) roles.push('public');

        const lineRange = node.loc ? `L${node.loc.start.line}-L${node.loc.end.line}` : undefined;
        const id = `ep-${app}-${method.toLowerCase()}-${fullPath.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '')}`;

        endpoints.push({
          id,
          method,
          path: fullPath,
          module: mod,
          app,
          description: `${method} ${fullPath} handled by ${controller}`,
          authRequired,
          authorizationRoles: roles,
          controller,
          relatedServices: [],
          errorCodes: authRequired ? ['400', '401', '403', '500'] : ['400', '404', '500'],
          callers: inferCallers(fullPath, mod),
          relatedEntities: [],
          relatedWorkflows: [],
          relatedNodeId: inferNodeIdForModule(mod),
          status: isSensitiveDebug ? 'verified_implemented' : 'verified_implemented',
          sourceRefs: [
            {
              repo: app === 'yantra_api' ? 'yantra-care' : 'yantra-erp',
              file: relPath,
              symbol: controller,
              lineRange,
              description: `Express route definition for ${method} ${fullPath}`,
            },
          ],
          visibility: isSensitiveDebug || fullPath.includes('/reset-for-testing') ? 'local_only' : 'public',
        });
      }
    });
  } catch {
    // Non-fatal fallback
  }

  return { endpoints, parsedOk };
}

function inferCallers(fullPath: string, mod: string): string[] {
  const callers = new Set<string>();
  if (fullPath.startsWith('/admin') || fullPath.startsWith('/api/admin') || fullPath.startsWith('/api/tems') || fullPath.startsWith('/api/dm')) {
    callers.add('Admin & TEMS Panel');
  }
  if (fullPath.includes('technician') || fullPath.includes('inspection') || fullPath.includes('engineering') || fullPath.includes('kyc')) {
    callers.add('Yantra Pro Technician App');
  }
  if (fullPath.includes('integration/stores') || fullPath.includes('tunnel')) {
    callers.add('Yantra ERP Backend');
  }
  if (
    mod.includes('auth') ||
    mod.includes('booking') ||
    mod.includes('payment') ||
    mod.includes('service') ||
    mod.includes('yani') ||
    mod.includes('support') ||
    mod.includes('review') ||
    mod.includes('notification')
  ) {
    callers.add('Yantra Care Customer App');
    callers.add('Yantra Care Website');
  }
  if (callers.size === 0) callers.add('Internal / Multi-Client');
  return [...callers];
}

function scanErpRoutesTs(serverTsPath: string, repoRoot: string): ApiEndpoint[] {
  if (!fs.existsSync(serverTsPath)) return [];
  const src = fs.readFileSync(serverTsPath, 'utf8');
  const lines = src.split('\n');
  const relPath = path.relative(repoRoot, serverTsPath).replace(/\\/g, '/');
  const endpoints: ApiEndpoint[] = [];
  const seen = new Set<string>();

  lines.forEach((line, idx) => {
    const m = line.match(/app\.(get|post|put|patch|delete)\s*\(\s*['"`]([^'"`]+)['"`]/i);
    if (!m) return;
    const method = m[1].toUpperCase() as ApiEndpoint['method'];
    const fullPath = m[2];
    const key = `${method}:${fullPath}`;
    if (seen.has(key)) return;
    seen.add(key);

    const mod = fullPath.split('/')[2] || 'erp';
    const authRequired = !fullPath.includes('/auth/login') && !fullPath.includes('/auth/register') && !fullPath.includes('/health');
    const isAdminOnly = fullPath.includes('/admin/');

    endpoints.push({
      id: `ep-erp-${method.toLowerCase()}-${fullPath.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
      method,
      path: fullPath,
      module: `erp_${mod}`,
      app: 'yantra_erp',
      description: `ERP local backend endpoint ${method} ${fullPath}`,
      authRequired,
      authorizationRoles: isAdminOnly ? ['SUPER_ADMIN', 'OWNER'] : authRequired ? ['OWNER', 'MANAGER', 'CASHIER'] : ['public'],
      controller: 'Yantra ERP Express Handler',
      relatedServices: mod.includes('marketplace') ? ['MarketplaceOrderService', 'CloudConnectorService'] : ['InventoryService', 'AccountingEngine'],
      errorCodes: authRequired ? ['400', '401', '403', '500'] : ['400', '500'],
      callers: ['Yantra ERP Electron UI', 'Yantra Care Cloud Tunnel RPC'],
      relatedEntities: [],
      relatedWorkflows: [],
      relatedNodeId: mod.includes('marketplace') ? 'erp-marketplace' : 'erp-backend',
      status: 'verified_implemented',
      sourceRefs: [
        {
          repo: 'yantra-erp',
          file: relPath,
          lineRange: `L${idx + 1}`,
          description: `ERP route ${method} ${fullPath}`,
        },
      ],
      visibility: isAdminOnly ? 'local_only' : 'public',
    });
  });

  return endpoints;
}

function inferSqlDomain(tableName: string): DatabaseEntity['domain'] {
  const t = tableName.toLowerCase();
  if (t.includes('store_') || t.includes('technician_cart') || t.includes('technician_parts') || t.includes('marketplace') || t.includes('yantra_erp') || t.includes('cart_') || t.includes('order_')) return 'store';
  if (t.includes('booking')) return 'bookings';
  if (t.includes('payment') || t.includes('webhook') || t.includes('refund')) return 'payments';
  if (t.includes('technician') || t.includes('training')) return 'technicians';
  if (t.includes('engineering') || t.includes('eng_') || t.includes('tems_')) return 'engineering_tems';
  if (t.includes('service_area') || t.includes('district_service')) return 'serviceability';
  if (t.includes('notification') || t.includes('fcm') || t.includes('sms')) return 'notifications';
  if (t.includes('support') || t.includes('chat')) return 'support';
  if (t.includes('warranty') || t.includes('amc') || t.includes('referral')) return 'billing';
  if (t.includes('yani') || t.includes('analytics') || t.includes('review')) return 'analytics';
  if (t.includes('migration') || t.includes('audit')) return 'background_jobs';
  return 'customers';
}

function parseSqlTables(beDir: string, repoRoot: string): { tables: DatabaseEntity[]; sqlFileCount: number } {
  const files = walkFiles(beDir, /\.(sql|js|mjs)$/i);
  const tableMap = new Map<string, DatabaseEntity>();
  let sqlFileCount = 0;

  for (const file of files) {
    if (file.endsWith('.sql')) sqlFileCount++;
    const src = fs.readFileSync(file, 'utf8');
    const rel = path.relative(repoRoot, file).replace(/\\/g, '/');

    const regex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?([a-zA-Z0-9_]+)`?\s*\(([\s\S]*?)\)\s*(?:ENGINE|;)/gi;
    for (const match of src.matchAll(regex)) {
      const tableName = match[1].toLowerCase();
      if (tableName === 'if' || tableMap.has(tableName)) continue;
      const body = match[2];
      const columns: DatabaseColumn[] = [];
      const indexes: string[] = [];
      const relationships: DatabaseRelationship[] = [];

      const rawLines = body.split(/,\s*\n/).map((l) => l.trim()).filter(Boolean);
      for (const raw of rawLines) {
        const line = raw.replace(/--.*$/, '').trim();
        if (!line) continue;

        const fkMatch = line.match(
          /FOREIGN\s+KEY\s*\(`?([a-zA-Z0-9_]+)`?\)\s*REFERENCES\s+`?([a-zA-Z0-9_]+)`?\s*\(`?([a-zA-Z0-9_]+)`?\)/i
        );
        if (fkMatch) {
          relationships.push({
            targetTable: fkMatch[2].toLowerCase(),
            type: 'many-to-one',
            kind: 'declared_fk',
            column: fkMatch[1],
            targetColumn: fkMatch[3],
          });
          continue;
        }
        if (/^(?:PRIMARY\s+KEY|UNIQUE\s+KEY|KEY|INDEX|CONSTRAINT)\b/i.test(line)) {
          indexes.push(line.slice(0, 90));
          continue;
        }

        const colMatch = line.match(/^`?([a-zA-Z0-9_]+)`?\s+([A-Z]+(?:\([^)]*\))?)(.*)$/i);
        if (colMatch) {
          const colName = colMatch[1];
          const colType = colMatch[2].toUpperCase();
          const rest = colMatch[3] || '';
          columns.push({
            name: colName,
            type: colType,
            nullable: !/NOT\s+NULL/i.test(rest),
            isPrimaryKey: /PRIMARY\s+KEY/i.test(rest),
            isUnique: /UNIQUE/i.test(rest),
            isForeignKey: /_id$/i.test(colName) && colName !== 'id',
          });
        }
      }

      tableMap.set(tableName, {
        id: `tbl-yc-${tableName}`,
        name: tableName,
        domain: inferSqlDomain(tableName),
        sourceSystem: 'yantra_care_mysql',
        description: `MySQL table ${tableName} defined in ${rel}`,
        columns,
        indexes,
        relationships,
        relatedServices: [],
        relatedEndpoints: [],
        migrationFile: rel,
        status: 'verified_implemented',
        sourceRefs: [
          {
            repo: 'yantra-care',
            file: rel,
            symbol: tableName,
            description: `Table schema definition for ${tableName}`,
          },
        ],
        visibility: 'public',
      });
    }
  }

  return { tables: [...tableMap.values()], sqlFileCount };
}

function parsePrismaModels(prismaPath: string, repoRoot: string): DatabaseEntity[] {
  if (!fs.existsSync(prismaPath)) return [];
  const src = fs.readFileSync(prismaPath, 'utf8');
  const rel = path.relative(repoRoot, prismaPath).replace(/\\/g, '/');
  const entities: DatabaseEntity[] = [];

  const modelRegex = /model\s+(\w+)\s*\{([\s\S]*?)\n\}/g;
  for (const m of src.matchAll(modelRegex)) {
    const modelName = m[1];
    const body = m[2];
    const columns: DatabaseColumn[] = [];
    const indexes: string[] = [];
    const relationships: DatabaseRelationship[] = [];

    for (const raw of body.split('\n')) {
      const line = raw.trim();
      if (!line || line.startsWith('//')) continue;
      if (line.startsWith('@@')) {
        indexes.push(line);
        continue;
      }
      const fieldMatch = line.match(/^(\w+)\s+([A-Za-z0-9_\[\]?]+)(.*)$/);
      if (!fieldMatch) continue;
      const [, fname, ftype, rest] = fieldMatch;
      const isScalar = /^(String|Int|Float|Decimal|Boolean|DateTime|Json|BigInt|Bytes)\??$/.test(ftype);
      if (isScalar) {
        columns.push({
          name: fname,
          type: ftype.replace('?', ''),
          nullable: ftype.endsWith('?'),
          isPrimaryKey: rest.includes('@id'),
          isUnique: rest.includes('@unique'),
          isForeignKey: fname.endsWith('Id') && fname !== 'id',
        });
      } else {
        const relMatch = rest.match(/@relation\([^)]*fields:\s*\[([^\]]+)\][^)]*references:\s*\[([^\]]+)\]/);
        if (relMatch) {
          relationships.push({
            targetTable: ftype.replace(/[?\[\]]/g, ''),
            type: 'many-to-one',
            kind: 'declared_fk',
            column: relMatch[1].trim(),
            targetColumn: relMatch[2].trim(),
          });
        }
      }
    }

    const domain: DatabaseEntity['domain'] =
      modelName.includes('marketplace') ? 'store' :
      modelName.includes('ledger') || modelName.includes('voucher') || modelName.includes('account') || modelName.includes('expense') ? 'billing' :
      modelName.includes('item') || modelName.includes('stock') || modelName.includes('warehouse') || modelName.includes('brand') || modelName.includes('category') || modelName.includes('purchase') || modelName.includes('sales') ? 'inventory' :
      'erp';

    entities.push({
      id: `tbl-erp-${modelName}`,
      name: `erp.${modelName}`,
      domain,
      sourceSystem: 'yantra_erp_prisma',
      description: `Yantra ERP Prisma model ${modelName}`,
      columns,
      indexes,
      relationships,
      relatedServices: ['InventoryService', 'AccountingEngine', 'MarketplaceOrderService'],
      relatedEndpoints: [],
      migrationFile: rel,
      status: 'verified_implemented',
      sourceRefs: [
        {
          repo: 'yantra-erp',
          file: rel,
          symbol: `model ${modelName}`,
          description: `Prisma schema model ${modelName}`,
        },
      ],
      visibility: 'public',
    });
  }

  return entities;
}

function parseSocketEvents(socketPath: string, repoRoot: string): RealtimeEvent[] {
  if (!fs.existsSync(socketPath)) return [];
  const src = fs.readFileSync(socketPath, 'utf8');
  const rel = path.relative(repoRoot, socketPath).replace(/\\/g, '/');
  const events: RealtimeEvent[] = [];
  const seen = new Set<string>();

  try {
    const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
    walkAst(ast, (node) => {
      if (node.type !== 'CallExpression' || node.callee?.type !== 'MemberExpression') return;
      const prop = node.callee.property?.name;
      if (prop !== 'on' && prop !== 'emit') return;
      const arg0 = node.arguments?.[0];
      if (!arg0 || arg0.type !== 'Literal' || typeof arg0.value !== 'string') return;
      const eventName = arg0.value;
      if (['connection', 'disconnect', 'error', 'connect', 'ready', 'close', 'message'].includes(eventName)) return;
      const dir = prop === 'on' ? 'client_to_server' : 'server_to_client';
      const key = `${dir}:${eventName}`;
      if (seen.has(key)) return;
      seen.add(key);

      events.push({
        id: `evt-sio-${eventName.replace(/[^a-zA-Z0-9]+/g, '-')}`,
        name: eventName,
        channelType: 'socketio',
        direction: dir,
        publisher: dir === 'client_to_server' ? 'Flutter / Web Client' : 'Yantra Care API (Socket.IO)',
        subscriber: dir === 'client_to_server' ? 'Yantra Care API (Socket.IO)' : 'Authorized Room Subscribers',
        payloadShape: '{ bookingId | userId | techId | location | status }',
        authBoundary: 'JWT handshake + Redis revocation check + room ownership query',
        trigger: `Socket.IO ${prop}('${eventName}')`,
        destinationApp: dir === 'client_to_server' ? 'yantra_api' : 'customer_app / technician_app / web_admin',
        dbUpdates: eventName.includes('Location') ? ['technicians.current_lat / current_lng'] : [],
        retryBehavior: 'Socket.IO automatic reconnect + Redis adapter cross-process pub/sub',
        relatedNodeIds: ['rt-socketio', 'api-core', 'infra-redis'],
        status: 'verified_implemented',
        sourceRefs: [
          {
            repo: 'yantra-care',
            file: rel,
            symbol: eventName,
            lineRange: node.loc ? `L${node.loc.start.line}-L${node.loc.end.line}` : undefined,
          },
        ],
        visibility: 'public',
      });
    });
  } catch {
    // non-fatal
  }

  return events;
}

export function scanRepositories(config: AtlasConfig): ScanResult {
  const warnings: string[] = [];
  const repos: RepositoryMetadata[] = [];

  const ycarePath = config.repositories['yantra-care'];
  const custPath = config.repositories['yantra-care-flutter'];
  const techPath = config.repositories['yantra-tech-flutter'];
  const erpPath = config.repositories['yantra-erp'];

  for (const [k, p] of Object.entries(config.repositories)) {
    if (!fs.existsSync(p)) warnings.push(`Repository path not found: ${k} -> ${p}`);
  }

  repos.push(
    readGitMeta(ycarePath, 'yantra-care', 'Yantra Care (Web, Admin, TEMS, Backend API & Worker)', 'Main website, Admin panel, TEMS, Node.js Express API, Socket.IO & background worker', ['React 18', 'TypeScript', 'Node.js', 'Express', 'MySQL', 'Redis', 'Socket.IO', 'PM2']),
    readGitMeta(custPath, 'yantra-care-flutter', 'Yantra Care Customer App', 'Cross-platform customer mobile & web application', ['Flutter', 'Dart', 'Riverpod', 'GoRouter', 'Dio', 'Razorpay', 'Firebase FCM']),
    readGitMeta(techPath, 'yantra-tech-flutter', 'Yantra Pro Technician App', 'Field technician job, inspection, offline outbox, engineering suite & parts store app', ['Flutter', 'Dart', 'Riverpod', 'Hive Offline Outbox', 'Socket.IO', 'Firebase FCM']),
    readGitMeta(erpPath, 'yantra-erp', 'Yantra ERP', 'Shopkeeper inventory, accounting, POS, marketplace listings & cloud tunnel client', ['Electron', 'React 19', 'TypeScript', 'Express', 'Prisma', 'MySQL', 'WSS Tunnel'])
  );

  // Scan Backend Routes with Acorn AST
  const beDir = path.join(ycarePath, 'backend');
  const prefixMap = extractRouteMountPrefixes(path.join(beDir, 'routes', 'index.js'));
  prefixMap.set('adminApiRoutes.js', '/admin/api');

  const routeFiles = walkFiles(path.join(beDir, 'routes'), /\.js$/).concat(
    walkFiles(path.join(beDir, 'admin', 'routes'), /\.js$/)
  );

  let jsAstParsedFiles = 0;
  const discoveredEndpoints: ApiEndpoint[] = [];
  const seenEndpointIds = new Set<string>();

  for (const rf of routeFiles) {
    const base = path.basename(rf);
    if (base === 'index.js') continue;
    const prefix = prefixMap.get(base) || `/api/${inferModuleFromFile(base)}`;
    const { endpoints, parsedOk } = scanExpressRoutesAst(rf, ycarePath, prefix, 'yantra_api');
    if (parsedOk) jsAstParsedFiles++;
    for (const ep of endpoints) {
      if (!seenEndpointIds.has(ep.id)) {
        seenEndpointIds.add(ep.id);
        discoveredEndpoints.push(ep);
      }
    }
  }

  // Scan ERP Endpoints
  const erpEndpoints = scanErpRoutesTs(path.join(erpPath, 'src', 'backend', 'server.ts'), erpPath);
  for (const ep of erpEndpoints) {
    if (!seenEndpointIds.has(ep.id)) {
      seenEndpointIds.add(ep.id);
      discoveredEndpoints.push(ep);
    }
  }

  // Scan SQL + Prisma
  const { tables: mysqlTables, sqlFileCount } = parseSqlTables(beDir, ycarePath);
  const prismaTables = parsePrismaModels(path.join(erpPath, 'prisma', 'schema.prisma'), erpPath);
  const discoveredTables = [...mysqlTables, ...prismaTables];

  // Scan Socket.IO
  const discoveredEvents = parseSocketEvents(path.join(beDir, 'socket.js'), ycarePath);

  // Scan Flutter Dart summaries
  const custDart = walkFiles(path.join(custPath, 'lib'), /\.dart$/);
  const techDart = walkFiles(path.join(techPath, 'lib'), /\.dart$/);

  const custScreens = custDart.filter((f) => f.includes('screen')).map((f) => path.basename(f));
  const custProviders = custDart.filter((f) => f.includes('provider')).map((f) => path.basename(f));
  const custServices = custDart.filter((f) => f.includes('service')).map((f) => path.basename(f));

  const techScreens = techDart.filter((f) => f.includes('screen')).map((f) => path.basename(f));
  const techProviders = techDart.filter((f) => f.includes('provider')).map((f) => path.basename(f));
  const techServices = techDart.filter((f) => f.includes('service')).map((f) => path.basename(f));

  return {
    generatedAt: new Date().toISOString(),
    repositories: repos,
    discoveredEndpoints,
    discoveredTables,
    discoveredEvents,
    flutterCustomerSummary: {
      screens: custScreens,
      providers: custProviders,
      services: custServices,
      routes: [],
    },
    flutterTechSummary: {
      screens: techScreens,
      providers: techProviders,
      services: techServices,
    },
    stats: {
      totalFilesScanned: repos.reduce((acc, r) => acc + r.fileCount, 0),
      jsAstParsedFiles,
      sqlFilesParsed: sqlFileCount,
      prismaModelsParsed: prismaTables.length,
      dartFilesParsed: custDart.length + techDart.length,
      endpointsDiscovered: discoveredEndpoints.length,
      tablesDiscovered: discoveredTables.length,
      eventsDiscovered: discoveredEvents.length,
    },
    warnings,
  };
}
