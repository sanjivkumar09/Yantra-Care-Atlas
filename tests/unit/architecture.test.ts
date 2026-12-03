import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AtlasSnapshotSchema } from '../../src/schemas/architecture';
import {
  computeUpstreamDownstream,
  filterArchitectureGraph,
  resolveEffectiveZoomTier,
} from '../../src/lib/graphUtils';
import { searchAtlas } from '../../src/lib/search';
import {
  buildMarkdownDocumentation,
  buildStandaloneOfflineHtml,
  buildVectorDiagramSvg,
} from '../../src/lib/exporters';
import { diffSnapshots } from '../../tools/cli';
import {
  buildBpmnSwimlaneGraph,
  deriveVerificationLabel,
  resolveBranchOrigin,
} from '../../src/lib/bpmnFlowBuilder';
import type { AtlasSnapshot } from '../../src/types/architecture';

const publicSnapshot = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'data/public/atlas.public.json'), 'utf8')
) as AtlasSnapshot;

describe('Yantra Care Atlas Knowledge Model & Explorers', () => {
  it('validates the generated public snapshot against AtlasSnapshotSchema', () => {
    const parsed = AtlasSnapshotSchema.safeParse(publicSnapshot);
    expect(parsed.success).toBe(true);
    expect(publicSnapshot.edition).toBe('public');
    expect(publicSnapshot.workflows.length).toBe(28);
    expect(publicSnapshot.failureScenarios.length).toBe(13);
    expect(publicSnapshot.presentationScenes.length).toBe(12);
  });

  it('verifies referential integrity of all edges and workflows', () => {
    const nodeIds = new Set(publicSnapshot.nodes.map((n) => n.id));
    for (const edge of publicSnapshot.edges) {
      expect(nodeIds.has(edge.source)).toBe(true);
      expect(nodeIds.has(edge.target)).toBe(true);
    }
    for (const wf of publicSnapshot.workflows) {
      expect(wf.steps.length).toBeGreaterThan(0);
      for (const s of wf.steps) {
        expect(nodeIds.has(s.fromNodeId)).toBe(true);
        expect(nodeIds.has(s.toNodeId)).toBe(true);
      }
    }
  });

  it('computes upstream and downstream dependency tracing correctly', () => {
    const trace = computeUpstreamDownstream('api-core', publicSnapshot.edges);
    expect(trace.upstream.has('infra-nginx')).toBe(true);
    expect(trace.downstream.has('db-mysql-primary')).toBe(true);
    expect(trace.connectedEdges.size).toBeGreaterThan(0);
  });

  it('filters graph by semantic zoom, layers, and focus mode', () => {
    expect(resolveEffectiveZoomTier('auto', 0.4)).toBe(1);
    expect(resolveEffectiveZoomTier('auto', 0.8)).toBe(2);
    expect(resolveEffectiveZoomTier('auto', 1.3)).toBe(3);

    const l1Only = filterArchitectureGraph({
      nodes: publicSnapshot.nodes,
      edges: publicSnapshot.edges,
      activeLayers: ['customer', 'backend', 'data'],
      activeCategories: [...new Set(publicSnapshot.nodes.map((n) => n.category))],
      activeConfidences: ['high', 'medium', 'low'],
      activeStatuses: ['verified_implemented', 'partially_implemented', 'inferred'],
      effectiveZoomTier: 1,
      collapsedGroupIds: [],
      focusNodeId: null,
      focusMode: false,
    });
    expect(l1Only.nodes.every((n) => n.zoomLevel === 1)).toBe(true);
    expect(l1Only.nodes.every((n) => ['customer', 'backend', 'data'].includes(n.layer))).toBe(true);
  });

  it('performs fuzzy global search across nodes, APIs, tables, and workflows', () => {
    const res = searchAtlas(publicSnapshot, 'TunnelBroker');
    expect(res.some((r) => r.group === 'Components' && r.nodeId === 'svc-tunnel-broker')).toBe(true);

    const apiRes = searchAtlas(publicSnapshot, '/bookings');
    expect(apiRes.some((r) => r.group === 'APIs')).toBe(true);
  });

  it('generates SVG, Markdown, and offline HTML exports cleanly', () => {
    const svg = buildVectorDiagramSvg(publicSnapshot.nodes.slice(0, 4), publicSnapshot.edges, {
      title: 'Test Export',
      transparentBg: true,
    });
    expect(svg).toContain('<svg');
    expect(svg).not.toContain('fill="#0B0F14"');

    const md = buildMarkdownDocumentation(
      publicSnapshot,
      'Test Scope',
      publicSnapshot.nodes.slice(0, 3),
      publicSnapshot.edges.slice(0, 3)
    );
    expect(md).toContain('# Yantra Care Atlas — Test Scope');

    const html = buildStandaloneOfflineHtml(publicSnapshot, 'Test Offline', svg);
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('Offline Export');
    expect(html).not.toContain('C:\\Users\\Asus');
  });

  it('aggregates overview subsystem relationships and resolves hidden nodes', () => {
    const overview = filterArchitectureGraph({
      nodes: publicSnapshot.nodes,
      edges: publicSnapshot.edges,
      activeLayers: ['customer', 'technician', 'admin', 'erp', 'backend', 'data', 'infra', 'external'],
      activeCategories: [...new Set(publicSnapshot.nodes.map((n) => n.category))],
      activeConfidences: ['high', 'medium', 'low'],
      activeStatuses: ['verified_implemented', 'partially_implemented', 'inferred'],
      effectiveZoomTier: 1,
      collapsedGroupIds: [],
      focusNodeId: null,
      focusMode: false,
      overviewContextMode: true,
    });
    expect(overview.nodes.some((n) => n.id === 'api-core')).toBe(true);
    expect(overview.nodes.some((n) => n.id === 'mod-tech-store')).toBe(true);
    expect(overview.nodes.some((n) => n.id === 'group-infra')).toBe(true);
    expect(overview.edges.some((e) => (e.aggregatedCount ?? 0) > 1)).toBe(true);
    expect(overview.edges.every((e) => Boolean(e.businessLabel) && Boolean(e.technicalLabel))).toBe(true);
    expect(overview.edges.some((e) => typeof e.routeOffset === 'number')).toBe(true);
  });

  it('builds multi-branch BPMN swimlane workflows with honest origin & verification status', () => {
    const e2e = publicSnapshot.workflows.find((w) => w.id === 'wf-00-e2e-service-lifecycle')!;
    expect(e2e).toBeDefined();
    const horizontal = buildBpmnSwimlaneGraph(e2e, 'swimlanes');
    const vertical = buildBpmnSwimlaneGraph(e2e, 'vertical');

    // Step 2 has 2 step branches + 1 originStepNumber=2 alternative branch = 3 branch cards attached to gw-step-2
    expect(horizontal.nodes.some((n) => n.id === 'exc-step-2-0')).toBe(true);
    expect(horizontal.nodes.some((n) => n.id === 'exc-step-2-1')).toBe(true);
    expect(horizontal.nodes.some((n) => n.id === 'alt-step-2-0')).toBe(true);
    expect(vertical.nodes.length).toBeLessThan(horizontal.nodes.length); // vertical omits lane bands

    expect(deriveVerificationLabel('verified_implemented', true, 'Verified capability')).toBe('Verified');
    expect(deriveVerificationLabel('verified_implemented', true, 'Verified capability', 'inferred')).toBe(
      'Inferred'
    );
    expect(deriveVerificationLabel('verified_implemented', true, 'Verified capability', 'unresolved')).toBe(
      'Unresolved'
    );
    expect(deriveVerificationLabel('verified_implemented', false, 'Verified capability')).toBe('Inferred');
    expect(deriveVerificationLabel('partially_implemented', true, 'Verified capability')).toBe(
      'Partially verified'
    );
    expect(deriveVerificationLabel('planned', true, '')).toBe('Planned');
    expect(deriveVerificationLabel('unknown', true, '')).toBe('Unresolved');

    // Explicit origin vs keyword-inferred origin vs unresolved origin must stay cleanly distinguished
    const syntheticWf = {
      ...e2e,
      alternativeBranches: [
        {
          title: 'Explicit branch',
          trigger: 'Payment failure',
          behavior: 'Explicit origin step 2',
          recovery: 'Retry',
          verified: true,
          originStepNumber: 2,
        },
        {
          title: 'Keyword matched diagnosis branch',
          trigger: 'Inspection estimate network failure',
          behavior: 'Inspection estimate queues offline during field visit',
          recovery: 'Replay',
          verified: true,
        },
        {
          title: 'Ambiguous disconnected edge',
          trigger: 'ZzzUnmatchedSignalXyz',
          behavior: 'QqqUnrelatedBehaviorYyy',
          recovery: 'Manual investigation',
          verified: true,
        },
      ],
    };

    expect(resolveBranchOrigin(syntheticWf.alternativeBranches[0], syntheticWf.steps).kind).toBe('explicit');
    expect(resolveBranchOrigin(syntheticWf.alternativeBranches[1], syntheticWf.steps).kind).toBe('inferred');
    expect(resolveBranchOrigin(syntheticWf.alternativeBranches[2], syntheticWf.steps).kind).toBe('unresolved');

    const built = buildBpmnSwimlaneGraph(syntheticWf, 'swimlanes');
    const explicitNode = Object.values(built.inspectionById).find((n) => n.title === 'Explicit branch');
    const inferredNode = Object.values(built.inspectionById).find((n) =>
      n.title.includes('Keyword matched diagnosis branch (Origin Inferred)')
    );
    const unresolvedNode = Object.values(built.inspectionById).find((n) =>
      n.title.includes('Ambiguous disconnected edge (Origin Unresolved)')
    );

    expect(explicitNode?.verificationStatus).toBe('Verified');
    expect(inferredNode?.verificationStatus).toBe('Inferred');
    expect(unresolvedNode?.verificationStatus).toBe('Unresolved');
  });

  it('computes snapshot diffs cleanly', () => {
    const modified: AtlasSnapshot = {
      ...publicSnapshot,
      nodes: publicSnapshot.nodes.slice(1),
    };
    const diff = diffSnapshots(modified, publicSnapshot);
    expect(diff.addedNodes).toEqual([publicSnapshot.nodes[0].id]);
    expect(diff.removedNodes).toEqual([]);
  });
});
