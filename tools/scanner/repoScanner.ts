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
  flutterCustomerRoutes: string[];
  flutterTechRoutes: string[];
  stats: {
    totalFilesScanned: number;
    jsAstParsedFiles: number;
    sqlFilesParsed: number;
    prismaModelsParsed: number;
    dartFilesParsed: number;
    endpointsDiscovered: number;
    publicEndpointsAllowlisted: number;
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

/**
 * Explicit Deny-by-Default Public Capability Allowlist.
 * Only high-level, non-sensitive public/core capability route patterns are permitted in the public edition.
 * Admin, DM, TEMS, Debug, Engineering disk/dedupe, and internal credentials/maintenance routes stay local_only.
 */
const PUBLIC_ENDPOINT_ALLOWLIST: RegExp[] = [
  /^\/health(?:\/(?:live|ready))?$/,
  /^\/api\/health(?:\/(?:live|ready))?$/,
  /^\/api\/auth\/(?:login|register|signup|google|phone\/request-otp|phone\/verify-otp|refresh|logout)$/,
  /^\/api\/serviceability\/check$/,
  /^\/api\/service\/pricing$/,
  /^\/api\/service-areas\/(?:customer-services|public-coverage)$/,
  /^\/api\/bookings(?:\/(?:public|my-bookings|track\/:orderId))?$/,
  /^\/api\/payments\/(?:create-order|verify|reconcile|create-checkout-session|confirm-session|webhook)$/,
  /^\/api\/billing\/:bookingId$/,
  /^\/api\/yani\/(?:chat|chat\/stream|health)$/,
  /^\/api\/support\/tickets$/,
  /^\/api\/notifications(?:\/fcm-token)?$/,
  /^\/api\/technicians\/(?:catalog|register|me|my-status|my-bookings|earnings)$/,
  /^\/api\/technicians\/store\/(?:products|cart|orders)$/,
  /^\/api\/kyc\/(?:submit|my-status)$/,
  /^\/api\/v1\/integration\/stores\/(?:enroll|pair)$/,
  /^\/api\/inventory\/items$/,
  /^\/api\/sales\/invoices$/,
  /^\/api\/purchases\/orders$/,
  /^\/api\/marketplace\/(?:listings|orders)$/,
];

function isPublicCapabilityEndpoint(fullPath: string): boolean {
  return PUBLIC_ENDPOINT_ALLOWLIST.some((rx) => rx.test(fullPath));
}

function walkFiles(dir: string, extRegex: RegExp, ignore = DEFAULT_IGNORE): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignore.has(entry.name)) continue;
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

function readGitMeta(
  repoPath: string,
  id: string,
  name: string,
  role: string,
  techStack: string[]
): { meta: RepositoryMetadata; modifiedRelPaths: Set<string> } {
  let commitHash = 'unknown';
  let fullCommitHash = 'unknown';
  let branch = 'unknown';
  let lastCommitMessage = '';
  const modifiedRelPaths = new Set<string>();

  try {
    fullCommitHash = execFileSync('git', ['-C', repoPath, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    commitHash = fullCommitHash.slice(0, 9);
    branch = execFileSync('git', ['-C', repoPath, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).trim();
    lastCommitMessage = execFileSync('git', ['-C', repoPath, 'log', '-1', '--pretty=%s'], { encoding: 'utf8' }).trim();
    const porcelain = execFileSync('git', ['-C', repoPath, 'status', '--porcelain'], { encoding: 'utf8' });
    for (const line of porcelain.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const rel = line.slice(3).trim().replace(/\\/g, '/');
      if (rel) modifiedRelPaths.add(rel);
    }
  } catch {
    // Git metadata unavailable
  }

  const files = walkFiles(repoPath, /\.(js|mjs|cjs|ts|tsx|dart|sql|prisma|sh)$/i);
  return {
    meta: {
      id,
      name,
      role,
      techStack,
      commitHash,
      fullCommitHash,
      branch,
      dirty: modifiedRelPaths.size > 0,
      modifiedFilesCount: modifiedRelPaths.size,
      lastCommitMessage,
      fileCount: files.length,
      verifiedDate: new Date().toISOString().slice(0, 10),
    },
    modifiedRelPaths,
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

interface MountInfo {
  prefixes: string[];
  middlewares: string[];
  roles: string[];
}

function extractMiddlewareInfo(args: any[]): { middlewares: string[]; roles: string[] } {
  const middlewares: string[] = [];
  const roles = new Set<string>();
  for (const arg of args) {
    if (!arg) continue;
    if (arg.type === 'Identifier') {
      middlewares.push(arg.name);
      if (arg.name === 'requireAdminAuth') roles.add('admin');
      if (arg.name === 'requireApprovedTechnician') roles.add('approved_technician');
      if (arg.name === 'verifyStoreHmac') roles.add('erp_store_hmac');
    } else if (arg.type === 'CallExpression' && arg.callee?.type === 'Identifier') {
      middlewares.push(arg.callee.name);
      if (arg.callee.name === 'roleCheck' || arg.callee.name === 'authorizeRoles') {
        const arg0 = arg.arguments?.[0];
        if (arg0?.type === 'ArrayExpression') {
          for (const el of arg0.elements || []) {
            if (el?.type === 'Literal' && typeof el.value === 'string') {
              roles.add(el.value);
            }
          }
        } else {
          for (const a of arg.arguments || []) {
            if (a?.type === 'Literal' && typeof a.value === 'string') roles.add(a.value);
          }
        }
      }
    }
  }
  return { middlewares, roles: [...roles] };
}

function extractRouteMounts(routesIndexPath: string): Map<string, MountInfo> {
  const mountMap = new Map<string, MountInfo>();
  if (!fs.existsSync(routesIndexPath)) return mountMap;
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
        const prefix = arg0.type === 'Literal' && typeof arg0.value === 'string' ? arg0.value : null;
        const lastArg = node.arguments[node.arguments.length - 1];
        if (prefix && lastArg?.type === 'Identifier') {
          const importPath = importToFile.get(lastArg.name);
          if (importPath) {
            const base = path.basename(importPath);
            const mwInfo = extractMiddlewareInfo(node.arguments.slice(1, -1));
            const existing = mountMap.get(base) || { prefixes: [], middlewares: [], roles: [] };
            if (!existing.prefixes.includes(prefix)) existing.prefixes.push(prefix);
            for (const m of mwInfo.middlewares) {
              if (!existing.middlewares.includes(m)) existing.middlewares.push(m);
            }
            for (const r of mwInfo.roles) {
              if (!existing.roles.includes(r)) existing.roles.push(r);
            }
            mountMap.set(base, existing);
          }
        }
      }
    });
  } catch {
    // Non-fatal
  }

  return mountMap;
}

interface ControllerTrace {
  services: string[];
  tables: string[];
  errorCodes: string[];
}

function traceControllerFile(controllerPath: string): ControllerTrace {
  if (!fs.existsSync(controllerPath)) {
    return { services: [], tables: [], errorCodes: [] };
  }
  const src = fs.readFileSync(controllerPath, 'utf8');
  const services = new Set<string>();
  const tables = new Set<string>();
  const errorCodes = new Set<string>();

  for (const m of src.matchAll(/import\s+.*?\s+from\s+['"]([^'"]*(?:services|utils)\/[^'"]+)['"]/g)) {
    services.add(path.basename(m[1], path.extname(m[1])));
  }
  for (const m of src.matchAll(/\b(?:FROM|INTO|UPDATE|JOIN)\s+`?([a-z][a-z0-9_]{2,})`?/gi)) {
    const tbl = m[1].toLowerCase();
    if (!['select', 'where', 'values', 'set', 'dual', 'information_schema'].includes(tbl)) {
      tables.add(tbl);
    }
  }
  for (const m of src.matchAll(/\.status\(\s*(4\d{2}|5\d{2})\s*\)/g)) {
    errorCodes.add(m[1]);
  }
  return {
    services: [...services],
    tables: [...tables],
    errorCodes: [...errorCodes].sort(),
  };
}

function scanFlutterClientPaths(repoRoot: string): Set<string> {
  const paths = new Set<string>();
  const libDir = path.join(repoRoot, 'lib');
  const dartFiles = walkFiles(libDir, /\.dart$/);
  for (const df of dartFiles) {
    const src = fs.readFileSync(df, 'utf8');
    // Match string literals containing API path segments
    for (const m of src.matchAll(/['"`](?:\/?api\/)?([a-z0-9_-]+(?:\/[a-z0-9_:${}-]+)+)['"`]/gi)) {
      const clean = m[1].replace(/^\//, '').replace(/\$[a-zA-Z0-9_{}]+/g, ':param').toLowerCase();
      if (clean.includes('/') && !clean.startsWith('assets/') && !clean.startsWith('package:')) {
        paths.add(clean);
      }
    }
  }
  return paths;
}

function matchFlutterCallers(
  fullPath: string,
  custPaths: Set<string>,
  techPaths: Set<string>
): string[] {
  const norm = fullPath
    .replace(/^\/api\//, '')
    .replace(/^\/+/, '')
    .replace(/:[a-zA-Z0-9_]+/g, ':param')
    .toLowerCase();
  const baseSegment = norm.split('/').slice(0, 2).join('/');

  const callers: string[] = [];
  const matchesSet = (set: Set<string>) => {
    if (set.has(norm)) return true;
    for (const p of set) {
      if (p === norm || (baseSegment.includes('/') && p.startsWith(baseSegment))) return true;
    }
    return false;
  };

  if (matchesSet(custPaths)) callers.push('Yantra Care Customer App');
  if (matchesSet(techPaths)) callers.push('Yantra Pro Technician App');
  if (fullPath.startsWith('/admin') || fullPath.startsWith('/api/admin') || fullPath.startsWith('/api/tems')) {
    callers.push('Admin & TEMS Console');
  }
  if (fullPath.includes('integration/stores') || fullPath.includes('tunnel')) {
    callers.push('Yantra ERP CloudConnector');
  }
  return callers;
}

function inferModuleFromFile(fileName: string): string {
  return fileName
    .replace(/Routes?\.js$/i, '')
    .replace(/Api/i, '')
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .toLowerCase();
}

function inferNodeIdForModule(mod: string, fullPath: string): string {
  if (fullPath.startsWith('/admin') || fullPath.startsWith('/api/admin') || mod.includes('admin') || mod.includes('dm') || mod.includes('tems')) return 'svc-admin-api';
  if (mod.includes('auth')) return 'svc-auth';
  if (fullPath.includes('/technicians/store') || mod.includes('product') || mod.includes('cart') || mod.includes('order')) return 'svc-store-commerce';
  if (mod.includes('booking') || mod.includes('inspection') || mod.includes('availability')) return 'svc-booking-engine';
  if (mod.includes('payment') || mod.includes('billing')) return 'svc-payment-billing';
  if (mod.includes('yani') || mod.includes('ai') || mod.includes('diagnosis')) return 'svc-yani';
  if (mod.includes('store_integration') || mod.includes('storeintegration')) return 'svc-erp-integration';
  if (mod.includes('technician') || mod.includes('kyc')) return 'svc-technician-ops';
  if (mod.includes('service') || mod.includes('location')) return 'svc-serviceability';
  if (mod.includes('notification') || mod.includes('sms')) return 'svc-notifications';
  if (mod.includes('support') || mod.includes('chat')) return 'svc-support';
  return 'api-core';
}

function scanExpressRoutesAst(
  routeFile: string,
  repoRoot: string,
  mountInfo: MountInfo,
  app: 'yantra_api' | 'yantra_erp',
  modifiedRelPaths: Set<string>,
  custPaths: Set<string>,
  techPaths: Set<string>
): { endpoints: ApiEndpoint[]; parsedOk: boolean } {
  const src = fs.readFileSync(routeFile, 'utf8');
  const relPath = path.relative(repoRoot, routeFile).replace(/\\/g, '/');
  const fileName = path.basename(routeFile);
  const mod = inferModuleFromFile(fileName);
  const endpoints: ApiEndpoint[] = [];
  let parsedOk = false;

  // Map imported controller identifiers to actual file paths
  const symbolToControllerPath = new Map<string, string>();
  const controllerTraceCache = new Map<string, ControllerTrace>();

  try {
    const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
    parsedOk = true;

    walkAst(ast, (node) => {
      if (node.type === 'ImportDeclaration' && node.source?.value) {
        const target = path.resolve(path.dirname(routeFile), String(node.source.value));
        for (const spec of node.specifiers || []) {
          if (spec.local?.name) {
            symbolToControllerPath.set(spec.local.name, target);
          }
        }
      }
    });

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
        const primaryPrefix = mountInfo.prefixes[0] || `/api/${mod}`;
        const fullPath = `${primaryPrefix === '/' ? '' : primaryPrefix}${subPath === '/' ? '' : subPath}` || '/';
        const allMountPaths = mountInfo.prefixes.map(
          (p) => `${p === '/' ? '' : p}${subPath === '/' ? '' : subPath}` || '/'
        );

        const routeMw = extractMiddlewareInfo(node.arguments.slice(1, -1));
        const combinedMiddlewares = [...new Set([...mountInfo.middlewares, ...routeMw.middlewares])];
        const combinedRoles = [...new Set([...mountInfo.roles, ...routeMw.roles])];

        const handlerArg = node.arguments[node.arguments.length - 1];
        const controller =
          handlerArg?.type === 'Identifier'
            ? handlerArg.name
            : handlerArg?.type === 'MemberExpression'
              ? handlerArg.property?.name || 'handler'
              : 'inlineHandler';

        const ctrlPath = handlerArg?.type === 'Identifier' ? symbolToControllerPath.get(handlerArg.name) : undefined;
        let trace: ControllerTrace = { services: [], tables: [], errorCodes: [] };
        if (ctrlPath) {
          if (!controllerTraceCache.has(ctrlPath)) {
            controllerTraceCache.set(ctrlPath, traceControllerFile(ctrlPath));
          }
          trace = controllerTraceCache.get(ctrlPath)!;
        }

        const hasExplicitAuth =
          combinedMiddlewares.some((m) => /auth|admin|hmac|approved|districtManager/i.test(m)) ||
          combinedRoles.length > 0;
        const isConditional = combinedMiddlewares.some((m) => /optionalAuth|requireAdminOrEcosystemAuth/i.test(m));
        const authRequired: boolean | 'unknown' = isConditional ? 'unknown' : hasExplicitAuth;

        const lineRange = node.loc ? `L${node.loc.start.line}-L${node.loc.end.line}` : undefined;
        const id = `ep-${app}-${method.toLowerCase()}-${fullPath.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
        const provenanceState = modifiedRelPaths.has(relPath) ? 'modified_local' : 'committed';

        const isDebug = fileName.toLowerCase().includes('debug') || fullPath.includes('reset-for-testing');
        const visibility = !isDebug && isPublicCapabilityEndpoint(fullPath) ? 'public' : 'local_only';

        endpoints.push({
          id,
          method,
          path: fullPath,
          mountPrefixes: allMountPaths.length > 1 ? allMountPaths : undefined,
          module: mod,
          app,
          description: `${method} ${fullPath}`,
          authRequired,
          authorizationRoles: combinedRoles,
          middlewareChain: combinedMiddlewares,
          controller: ctrlPath ? `${path.basename(ctrlPath)}:${controller}` : controller,
          relatedServices: trace.services,
          errorCodes: trace.errorCodes,
          callers: matchFlutterCallers(fullPath, custPaths, techPaths),
          relatedEntities: trace.tables,
          relatedWorkflows: [],
          relatedNodeId: inferNodeIdForModule(mod, fullPath),
          status: 'verified_implemented',
          sourceRefs: [
            {
              repo: app === 'yantra_api' ? 'yantra-care' : 'yantra-erp',
              file: relPath,
              symbol: controller,
              lineRange,
              provenanceState,
              description: `AST route definition for ${method} ${fullPath}`,
            },
          ],
          visibility,
        });
      }
    });
  } catch {
    // Non-fatal fallback
  }

  return { endpoints, parsedOk };
}

function scanErpRoutesTs(
  serverTsPath: string,
  repoRoot: string,
  modifiedRelPaths: Set<string>
): ApiEndpoint[] {
  if (!fs.existsSync(serverTsPath)) return [];
  const src = fs.readFileSync(serverTsPath, 'utf8');
  const lines = src.split('\n');
  const relPath = path.relative(repoRoot, serverTsPath).replace(/\\/g, '/');
  const provenanceState = modifiedRelPaths.has(relPath) ? 'modified_local' : 'committed';
  const endpoints: ApiEndpoint[] = [];
  const seen = new Set<string>();

  lines.forEach((line, idx) => {
    const m = line.match(/app\.(get|post|put|patch|delete)\s*\(\s*['"`]([^'"`]+)['"`](.*)/i);
    if (!m) return;
    const method = m[1].toUpperCase() as ApiEndpoint['method'];
    const fullPath = m[2];
    const rest = m[3] || '';
    const key = `${method}:${fullPath}`;
    if (seen.has(key)) return;
    seen.add(key);

    const mod = fullPath.split('/')[2] || 'erp';
    const hasAuthMw = /authenticateToken/.test(rest);
    const roles: string[] = [];
    const roleMatch = rest.match(/authorizeRoles\(([^)]+)\)/);
    if (roleMatch) {
      for (const rm of roleMatch[1].matchAll(/['"`]([^'"`]+)['"`]/g)) {
        roles.push(rm[1]);
      }
    }

    const authRequired: boolean | 'unknown' = hasAuthMw
      ? true
      : fullPath.includes('/auth/') || fullPath.includes('/health')
        ? false
        : 'unknown';

    endpoints.push({
      id: `ep-erp-${method.toLowerCase()}-${fullPath.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
      method,
      path: fullPath,
      module: `erp_${mod}`,
      app: 'yantra_erp',
      description: `ERP local backend route ${method} ${fullPath}`,
      authRequired,
      authorizationRoles: roles,
      middlewareChain: hasAuthMw ? ['authenticateToken'] : [],
      controller: 'Yantra ERP server.ts',
      relatedServices: mod.includes('marketplace')
        ? ['MarketplaceOrderService', 'CloudConnectorService']
        : mod.includes('inventory')
          ? ['InventoryService']
          : [],
      errorCodes: [],
      callers: ['Yantra ERP Electron UI'],
      relatedEntities: [],
      relatedWorkflows: [],
      relatedNodeId: mod.includes('marketplace') ? 'erp-marketplace' : 'erp-backend',
      status: 'verified_implemented',
      sourceRefs: [
        {
          repo: 'yantra-erp',
          file: relPath,
          lineRange: `L${idx + 1}`,
          provenanceState,
          description: `ERP Express route ${method} ${fullPath}`,
        },
      ],
      visibility: !fullPath.includes('/admin/') && isPublicCapabilityEndpoint(fullPath) ? 'public' : 'local_only',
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

function parseSqlTables(
  beDir: string,
  repoRoot: string,
  modifiedRelPaths: Set<string>
): { tables: DatabaseEntity[]; sqlFileCount: number } {
  const files = walkFiles(beDir, /\.(sql|js|mjs)$/i);
  const tableMap = new Map<string, DatabaseEntity>();
  let sqlFileCount = 0;

  for (const file of files) {
    if (file.endsWith('.sql')) sqlFileCount++;
    const src = fs.readFileSync(file, 'utf8');
    const rel = path.relative(repoRoot, file).replace(/\\/g, '/');
    const provenanceState = modifiedRelPaths.has(rel) ? 'modified_local' : 'committed';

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
        description: `MySQL table ${tableName}`,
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
            provenanceState,
            description: `DDL schema definition for ${tableName}`,
          },
        ],
        visibility: 'public',
      });
    }
  }

  return { tables: [...tableMap.values()], sqlFileCount };
}

function parsePrismaModels(
  prismaPath: string,
  repoRoot: string,
  modifiedRelPaths: Set<string>
): DatabaseEntity[] {
  if (!fs.existsSync(prismaPath)) return [];
  const src = fs.readFileSync(prismaPath, 'utf8');
  const rel = path.relative(repoRoot, prismaPath).replace(/\\/g, '/');
  const provenanceState = modifiedRelPaths.has(rel) ? 'modified_local' : 'committed';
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
      relatedServices: modelName.includes('marketplace')
        ? ['MarketplaceOrderService']
        : ['InventoryService', 'AccountingEngine'],
      relatedEndpoints: [],
      migrationFile: rel,
      status: 'verified_implemented',
      sourceRefs: [
        {
          repo: 'yantra-erp',
          file: rel,
          symbol: `model ${modelName}`,
          provenanceState,
          description: `Prisma schema model ${modelName}`,
        },
      ],
      visibility: 'public',
    });
  }

  return entities;
}

function parseSocketEvents(
  socketPath: string,
  repoRoot: string,
  modifiedRelPaths: Set<string>
): RealtimeEvent[] {
  if (!fs.existsSync(socketPath)) return [];
  const src = fs.readFileSync(socketPath, 'utf8');
  const rel = path.relative(repoRoot, socketPath).replace(/\\/g, '/');
  const provenanceState = modifiedRelPaths.has(rel) ? 'modified_local' : 'committed';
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
        payloadShape: eventName === 'updateLocation' || eventName === 'techLocationUpdate'
          ? '{ bookingId, lat, lng }'
          : 'Room / Session Event Payload',
        authBoundary: 'JWT handshake + Redis revocation check + MySQL room membership query',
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
            provenanceState,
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
  const ycarePath = config.repositories['yantra-care'];
  const custPath = config.repositories['yantra-care-flutter'];
  const techPath = config.repositories['yantra-tech-flutter'];
  const erpPath = config.repositories['yantra-erp'];

  for (const [k, p] of Object.entries(config.repositories)) {
    if (!fs.existsSync(p)) warnings.push(`Repository path not found: ${k}`);
  }

  const ycareGit = readGitMeta(
    ycarePath,
    'yantra-care',
    'Yantra Care (Web, Admin, TEMS, Backend API & Worker)',
    'Main website, Admin panel, TEMS, Node.js Express API, Socket.IO & background worker',
    ['React 18', 'TypeScript', 'Node.js', 'Express', 'MySQL', 'Redis', 'Socket.IO', 'PM2']
  );
  const custGit = readGitMeta(
    custPath,
    'yantra-care-flutter',
    'Yantra Care Customer App',
    'Cross-platform customer mobile & web application',
    ['Flutter', 'Dart', 'Riverpod', 'GoRouter', 'Dio', 'Razorpay', 'Firebase FCM']
  );
  const techGit = readGitMeta(
    techPath,
    'yantra-tech-flutter',
    'Yantra Pro Technician App',
    'Field technician job, inspection, offline outbox, engineering suite & parts store app',
    ['Flutter', 'Dart', 'Riverpod', 'Hive Offline Outbox', 'Socket.IO', 'Firebase FCM']
  );
  const erpGit = readGitMeta(
    erpPath,
    'yantra-erp',
    'Yantra ERP',
    'Shopkeeper inventory, accounting, POS, marketplace listings & cloud tunnel client',
    ['Electron', 'React 19', 'TypeScript', 'Express', 'Prisma', 'MySQL', 'WSS Tunnel']
  );

  const repos = [ycareGit.meta, custGit.meta, techGit.meta, erpGit.meta];

  const custClientPaths = scanFlutterClientPaths(custPath);
  const techClientPaths = scanFlutterClientPaths(techPath);

  const beDir = path.join(ycarePath, 'backend');
  const mountMap = extractRouteMounts(path.join(beDir, 'routes', 'index.js'));
  mountMap.set('adminApiRoutes.js', { prefixes: ['/admin/api'], middlewares: ['requireAdminAuth'], roles: ['admin'] });

  const routeFiles = walkFiles(path.join(beDir, 'routes'), /\.js$/).concat(
    walkFiles(path.join(beDir, 'admin', 'routes'), /\.js$/)
  );

  let jsAstParsedFiles = 0;
  const discoveredEndpoints: ApiEndpoint[] = [];
  const seenEndpointIds = new Set<string>();

  for (const rf of routeFiles) {
    const base = path.basename(rf);
    if (base === 'index.js') continue;
    const mountInfo = mountMap.get(base) || {
      prefixes: [`/api/${inferModuleFromFile(base)}`],
      middlewares: [],
      roles: [],
    };
    const { endpoints, parsedOk } = scanExpressRoutesAst(
      rf,
      ycarePath,
      mountInfo,
      'yantra_api',
      ycareGit.modifiedRelPaths,
      custClientPaths,
      techClientPaths
    );
    if (parsedOk) jsAstParsedFiles++;
    for (const ep of endpoints) {
      if (!seenEndpointIds.has(ep.id)) {
        seenEndpointIds.add(ep.id);
        discoveredEndpoints.push(ep);
      }
    }
  }

  const erpEndpoints = scanErpRoutesTs(path.join(erpPath, 'src', 'backend', 'server.ts'), erpPath, erpGit.modifiedRelPaths);
  for (const ep of erpEndpoints) {
    if (!seenEndpointIds.has(ep.id)) {
      seenEndpointIds.add(ep.id);
      discoveredEndpoints.push(ep);
    }
  }

  const { tables: mysqlTables, sqlFileCount } = parseSqlTables(beDir, ycarePath, ycareGit.modifiedRelPaths);
  const prismaTables = parsePrismaModels(path.join(erpPath, 'prisma', 'schema.prisma'), erpPath, erpGit.modifiedRelPaths);
  const discoveredTables = [...mysqlTables, ...prismaTables];

  const discoveredEvents = parseSocketEvents(path.join(beDir, 'socket.js'), ycarePath, ycareGit.modifiedRelPaths);

  const custDart = walkFiles(path.join(custPath, 'lib'), /\.dart$/);
  const techDart = walkFiles(path.join(techPath, 'lib'), /\.dart$/);

  return {
    generatedAt: new Date().toISOString(),
    repositories: repos,
    discoveredEndpoints,
    discoveredTables,
    discoveredEvents,
    flutterCustomerRoutes: [...custClientPaths].sort(),
    flutterTechRoutes: [...techClientPaths].sort(),
    stats: {
      totalFilesScanned: repos.reduce((acc, r) => acc + r.fileCount, 0),
      jsAstParsedFiles,
      sqlFilesParsed: sqlFileCount,
      prismaModelsParsed: prismaTables.length,
      dartFilesParsed: custDart.length + techDart.length,
      endpointsDiscovered: discoveredEndpoints.length,
      publicEndpointsAllowlisted: discoveredEndpoints.filter((e) => e.visibility === 'public').length,
      tablesDiscovered: discoveredTables.length,
      eventsDiscovered: discoveredEvents.length,
    },
    warnings,
  };
}
