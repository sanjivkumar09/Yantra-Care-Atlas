import type { Edge, Node } from '@xyflow/react';
import { MarkerType, Position } from '@xyflow/react';
import type {
  BusinessWorkflow,
  ImplementationStatus,
  WorkflowBranch,
  WorkflowStep,
} from '../types/architecture';

export type BpmnNodeKind =
  | 'start'
  | 'process'
  | 'decision'
  | 'end-success'
  | 'exception';

export type BpmnLayoutMode = 'swimlanes' | 'vertical' | 'compact';

export type VerificationLabel =
  | 'Verified'
  | 'Partially verified'
  | 'Inferred'
  | 'Hypothetical'
  | 'Unresolved'
  | 'Planned';

export interface BpmnStepInspection {
  id: string;
  stepNumber?: number;
  kind: BpmnNodeKind;
  title: string;
  actor: string;
  businessSummary: string;
  trigger: string;
  expectedResult: string;
  stateTransition?: string;
  verificationStatus: VerificationLabel;
  branches: WorkflowBranch[];
  technicalDetails: {
    protocol?: string;
    action?: string;
    dataExchanged?: string;
    fromComponent?: string;
    toComponent?: string;
    sourceEvidence?: string;
    recoveryLogic?: string;
  };
}

export interface BpmnNodeData extends Record<string, unknown> {
  inspection: BpmnStepInspection;
  isActiveStep: boolean;
  isSelected: boolean;
  highlightDimmed: boolean;
  orientation?: 'RIGHT' | 'DOWN';
}

export interface SwimlaneBandData extends Record<string, unknown> {
  label: string;
  width: number;
  height: number;
  index: number;
  isActiveLane?: boolean;
}

interface NormalizedLane {
  id: string;
  label: string;
}

const LANE_HEADER_WIDTH = 168;
const LANE_PADDING_X = 36;
const COL_STEP_X = 274;
const LANE_BASE_HEIGHT = 128;
const BRANCH_ROW_HEIGHT = 88;

export type BranchOriginResolution =
  | { kind: 'explicit'; stepNumber: number }
  | { kind: 'inferred'; stepNumber: number; matchedScore: number }
  | { kind: 'unresolved' };

export function deriveVerificationLabel(
  workflowStatus: ImplementationStatus,
  flag?: boolean,
  evidence?: string,
  originKind?: 'explicit' | 'inferred' | 'unresolved'
): VerificationLabel {
  if (originKind === 'unresolved') return 'Unresolved';
  if (workflowStatus === 'unknown') return 'Unresolved';
  if (workflowStatus === 'planned') return 'Planned';
  if (originKind === 'inferred') return 'Inferred';
  if (flag === false) return 'Inferred';
  if (workflowStatus === 'partially_implemented') return 'Partially verified';
  if (workflowStatus === 'inferred') return 'Inferred';
  if (!evidence || /unresolved|not verified/i.test(evidence)) return 'Unresolved';
  if (workflowStatus === 'verified_implemented') return 'Verified';
  return 'Hypothetical';
}

export function normalizeActorLane(rawActor: string, fromNodeId?: string): NormalizedLane {
  const s = `${rawActor} ${fromNodeId || ''}`.toLowerCase();
  if (s.includes('customer') || s.includes('cust') || s.includes('web')) {
    return { id: 'lane-customer', label: 'Customer & App' };
  }
  if ((s.includes('tech') && !s.includes('erp')) || s.includes('store')) {
    return { id: 'lane-technician', label: 'Technician & Store' };
  }
  if (s.includes('admin') || s.includes('tems') || s.includes('district')) {
    return { id: 'lane-admin', label: 'Admin & Operations' };
  }
  if (s.includes('erp') || s.includes('shopkeeper') || s.includes('marketplace')) {
    return { id: 'lane-erp', label: 'Yantra ERP & Commerce' };
  }
  if (s.includes('razorpay') || s.includes('payment') || s.includes('billing') || s.includes('invoice')) {
    return { id: 'lane-payment', label: 'Payments & Billing' };
  }
  if (s.includes('mysql') || s.includes('database') || s.includes('db-')) {
    return { id: 'lane-data', label: 'Database & Cache' };
  }
  if (s.includes('notif') || s.includes('fcm') || s.includes('sms') || s.includes('socket') || s.includes('firebase')) {
    return { id: 'lane-notify', label: 'Notifications & Realtime' };
  }
  if (s.includes('deploy') || s.includes('pm2') || s.includes('nginx') || s.includes('backup') || s.includes('worker')) {
    return { id: 'lane-ops', label: 'Worker & Deployment' };
  }
  return { id: 'lane-core', label: 'Core Backend' };
}

function summarizeBusinessAction(action: string, title: string): string {
  if (/^(SELECT|INSERT|UPDATE|DELETE)\b/i.test(action.trim())) {
    return `${title} recorded cleanly in authoritative database state.`;
  }
  return action
    .replace(/\/api\/[^\s,)]+/g, 'backend service')
    .replace(/\[Admin API\]/g, 'administration service')
    .trim();
}

function deriveProceedLabel(branches: WorkflowBranch[]): string {
  if (branches.length === 0) return '';
  const cond = branches[0].condition.toLowerCase();
  if (cond.includes('unavailable') || cond.includes('offline')) return 'Available';
  if (cond.includes('fail') || cond.includes('error') || cond.includes('invalid')) return 'Succeeded';
  if (cond.includes('stock') || cond.includes('insufficient')) return 'In stock';
  if (cond.includes('decline') || cond.includes('reject')) return 'Approved';
  if (cond.includes('timeout') || cond.includes('unpaid')) return 'Confirmed';
  return 'Passed';
}

export function resolveBranchOrigin(
  alt: BusinessWorkflow['alternativeBranches'][number],
  steps: WorkflowStep[]
): BranchOriginResolution {
  if (
    alt.originStepNumber &&
    steps.some((s) => s.stepNumber === alt.originStepNumber)
  ) {
    return { kind: 'explicit', stepNumber: alt.originStepNumber };
  }

  const hay = `${alt.title} ${alt.trigger} ${alt.behavior}`.toLowerCase();
  let bestStep: WorkflowStep | null = null;
  let bestScore = 0;

  for (const s of steps) {
    const words = `${s.title} ${s.action} ${s.actor}`
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4);
    let score = 0;
    for (const w of words) {
      if (hay.includes(w)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestStep = s;
    }
  }

  if (bestScore >= 2 && bestStep) {
    return { kind: 'inferred', stepNumber: bestStep.stepNumber, matchedScore: bestScore };
  }
  return { kind: 'unresolved' };
}

export function buildBpmnSwimlaneGraph(
  workflow: BusinessWorkflow,
  layoutMode: BpmnLayoutMode = 'swimlanes'
): {
  nodes: Node[];
  edges: Edge[];
  inspectionById: Record<string, BpmnStepInspection>;
  totalWidth: number;
  totalHeight: number;
  stepNodeIds: Record<number, string>;
  stepLaneIds: Record<number, string>;
} {
  const steps = workflow.steps || [];
  const laneOrder: NormalizedLane[] = [];
  const laneSet = new Set<string>();
  const registerLane = (lane: NormalizedLane) => {
    if (!laneSet.has(lane.id)) {
      laneSet.add(lane.id);
      laneOrder.push(lane);
    }
  };

  for (const s of steps) {
    registerLane(normalizeActorLane(s.actor, s.fromNodeId));
  }
  if (laneOrder.length === 0) {
    registerLane({ id: 'lane-core', label: 'Process Flow' });
  }

  // Group workflow alternativeBranches by explicit, inferred, or unresolved origin
  type AttachedAlt = {
    alt: BusinessWorkflow['alternativeBranches'][number];
    originKind: 'explicit' | 'inferred';
  };
  const altByStep = new Map<number, AttachedAlt[]>();
  const unresolvedAlts: typeof workflow.alternativeBranches = [];

  for (const alt of workflow.alternativeBranches) {
    const resolved = resolveBranchOrigin(alt, steps);
    if (resolved.kind === 'explicit' || resolved.kind === 'inferred') {
      const list = altByStep.get(resolved.stepNumber) || [];
      list.push({ alt, originKind: resolved.kind });
      altByStep.set(resolved.stepNumber, list);
    } else {
      unresolvedAlts.push(alt);
    }
  }

  // Count maximum stacked branch cards inside each horizontal lane so height adapts cleanly
  const laneBranchRows = new Map<string, number>();
  for (const s of steps) {
    const lane = normalizeActorLane(s.actor, s.fromNodeId);
    const totalForStep = (s.branches?.length || 0) + (altByStep.get(s.stepNumber)?.length || 0);
    laneBranchRows.set(lane.id, Math.max(laneBranchRows.get(lane.id) || 0, totalForStep));
  }
  if (unresolvedAlts.length > 0 && steps.length > 0) {
    const lastLane = normalizeActorLane(steps[steps.length - 1].actor, steps[steps.length - 1].fromNodeId);
    laneBranchRows.set(
      lastLane.id,
      Math.max(laneBranchRows.get(lastLane.id) || 0, unresolvedAlts.length)
    );
  }

  const laneGeometry = new Map<string, { y: number; height: number; index: number }>();
  let cursorY = 0;
  laneOrder.forEach((lane, idx) => {
    const branchRows = laneBranchRows.get(lane.id) || 0;
    const h = LANE_BASE_HEIGHT + branchRows * BRANCH_ROW_HEIGHT;
    laneGeometry.set(lane.id, { y: cursorY, height: h, index: idx });
    cursorY += h;
  });

  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const inspectionById: Record<string, BpmnStepInspection> = {};
  const stepNodeIds: Record<number, string> = {};
  const stepLaneIds: Record<number, string> = {};

  const isVertical = layoutMode === 'vertical';
  const showBands = layoutMode === 'swimlanes';
  const startLeftX = showBands ? LANE_HEADER_WIDTH + LANE_PADDING_X : 40;

  const firstLane = normalizeActorLane(steps[0]?.actor || '', steps[0]?.fromNodeId);
  const firstGeom = laneGeometry.get(firstLane.id)!;

  let colX = startLeftX;
  let verticalY = 36;

  // Start Event
  const startId = `${workflow.id}-start`;
  const startInspection: BpmnStepInspection = {
    id: startId,
    kind: 'start',
    title: 'Process Started',
    actor: firstLane.label,
    businessSummary:
      workflow.preconditions.length > 0
        ? `Preconditions: ${workflow.preconditions.join('; ')}`
        : workflow.summary,
    trigger: workflow.preconditions[0] || 'Initiated by actor or external event',
    expectedResult: 'Enters stage 1 processing.',
    verificationStatus: deriveVerificationLabel(workflow.status, true, workflow.sourceRefs?.[0]?.file),
    branches: [],
    technicalDetails: {
      sourceEvidence: workflow.sourceRefs?.[0]?.description || 'Workflow entry point',
    },
  };
  inspectionById[startId] = startInspection;

  nodes.push({
    id: startId,
    type: 'bpmnNode',
    position: isVertical ? { x: 80, y: verticalY } : { x: colX, y: firstGeom.y + 38 },
    data: {
      inspection: startInspection,
      isActiveStep: false,
      isSelected: false,
      highlightDimmed: false,
      orientation: isVertical ? 'DOWN' : 'RIGHT',
    } satisfies BpmnNodeData,
  });

  let prevMainNodeId = startId;
  let prevEdgeLabel: string | undefined;
  colX += 188;
  verticalY += 96;

  steps.forEach((step, idx) => {
    const lane = normalizeActorLane(step.actor, step.fromNodeId);
    const geom = laneGeometry.get(lane.id)!;
    const stepId = `step-${step.stepNumber}`;
    stepNodeIds[step.stepNumber] = stepId;
    stepLaneIds[step.stepNumber] = lane.id;

    const stepBranches = step.branches || [];
    const originAlts = altByStep.get(step.stepNumber) || [];

    const inspection: BpmnStepInspection = {
      id: stepId,
      stepNumber: step.stepNumber,
      kind: 'process',
      title: step.title,
      actor: step.actor,
      businessSummary: summarizeBusinessAction(step.action, step.title),
      trigger:
        idx === 0
          ? workflow.preconditions[0] || 'Triggered from start event'
          : `Follows stage ${step.stepNumber - 1}`,
      expectedResult: step.stateTransition
        ? `State updates to ${step.stateTransition.split('->').pop()?.trim()}`
        : `Completes stage ${step.stepNumber} processing.`,
      stateTransition: step.stateTransition,
      verificationStatus: deriveVerificationLabel(workflow.status, step.verified, step.sourceEvidence),
      branches: stepBranches,
      technicalDetails: {
        protocol: step.protocol,
        action: step.action,
        dataExchanged: step.dataExchanged,
        fromComponent: step.fromNodeId,
        toComponent: step.toNodeId,
        sourceEvidence: step.sourceEvidence,
      },
    };
    inspectionById[stepId] = inspection;

    const stepPos = isVertical ? { x: 40, y: verticalY } : { x: colX, y: geom.y + 24 };
    nodes.push({
      id: stepId,
      type: 'bpmnNode',
      position: stepPos,
      data: {
        inspection,
        isActiveStep: false,
        isSelected: false,
        highlightDimmed: false,
        orientation: isVertical ? 'DOWN' : 'RIGHT',
      } satisfies BpmnNodeData,
    });

    edges.push({
      id: `flow-${prevMainNodeId}-${stepId}`,
      source: prevMainNodeId,
      sourceHandle: isVertical ? 'bottom' : undefined,
      target: stepId,
      targetHandle: isVertical ? 'top' : undefined,
      type: 'atlasEdge',
      markerEnd: { type: MarkerType.ArrowClosed, width: 13, height: 13, color: '#64748B' },
      data: {
        archEdge: {
          id: `flow-${prevMainNodeId}-${stepId}`,
          source: prevMainNodeId,
          target: stepId,
          direction: 'unidirectional',
          relationshipType: prevEdgeLabel ? 'decision_path' : 'business_workflow',
          protocol: prevEdgeLabel || '',
          businessLabel: prevEdgeLabel || '',
          technicalLabel: prevEdgeLabel || '',
          dataExchanged: step.dataExchanged,
          trigger: step.action,
          workflows: [workflow.id],
          failureBehavior: '',
          supportingEvidence: step.sourceEvidence,
          visibility: 'public',
        },
        showLabel: Boolean(prevEdgeLabel),
        labelMode: prevEdgeLabel ? 'business' : 'hidden',
        isHighlighted: false,
        isDimmed: false,
      },
    });

    prevMainNodeId = stepId;
    prevEdgeLabel = undefined;

    // Decision Gateway + ALL conditional branches for this step + originating alt branches
    if (stepBranches.length > 0 || originAlts.length > 0) {
      if (isVertical) {
        verticalY += 126;
      } else {
        colX += COL_STEP_X;
      }

      const firstAlt = originAlts[0];
      const primaryBranch = stepBranches[0] || {
        condition: firstAlt.alt.trigger,
        outcome: 'fallback' as const,
        description: firstAlt.alt.behavior,
        verified: firstAlt.originKind === 'explicit' ? firstAlt.alt.verified : false,
      };

      const gwId = `gw-step-${step.stepNumber}`;
      const gwInspection: BpmnStepInspection = {
        id: gwId,
        stepNumber: step.stepNumber,
        kind: 'decision',
        title:
          stepBranches.length > 1
            ? `${primaryBranch.condition} (+${stepBranches.length - 1})`
            : primaryBranch.condition,
        actor: step.actor,
        businessSummary: `Decision checkpoint checking: ${stepBranches.map((b) => b.condition).concat(originAlts.map((a) => a.alt.title)).join('; ')}`,
        trigger: step.title,
        expectedResult: 'Routes forward along verified main flow or branches to documented fallback/exception handling.',
        verificationStatus: deriveVerificationLabel(
          workflow.status,
          primaryBranch.verified,
          step.sourceEvidence,
          stepBranches[0] ? 'explicit' : firstAlt.originKind
        ),
        branches: stepBranches,
        technicalDetails: {
          recoveryLogic: primaryBranch.description,
          sourceEvidence: step.sourceEvidence,
        },
      };
      inspectionById[gwId] = gwInspection;

      const gwPos = isVertical ? { x: 64, y: verticalY } : { x: colX + 16, y: geom.y + 24 };
      nodes.push({
        id: gwId,
        type: 'bpmnNode',
        position: gwPos,
        data: {
          inspection: gwInspection,
          isActiveStep: false,
          isSelected: false,
          highlightDimmed: false,
          orientation: isVertical ? 'DOWN' : 'RIGHT',
        } satisfies BpmnNodeData,
      });

      edges.push({
        id: `flow-${stepId}-${gwId}`,
        source: stepId,
        sourceHandle: isVertical ? 'bottom' : undefined,
        target: gwId,
        targetHandle: isVertical ? 'top' : undefined,
        type: 'atlasEdge',
        markerEnd: { type: MarkerType.ArrowClosed, width: 13, height: 13, color: '#64748B' },
        data: {
          archEdge: {
            id: `flow-${stepId}-${gwId}`,
            source: stepId,
            target: gwId,
            direction: 'unidirectional',
            relationshipType: 'business_workflow',
            protocol: '',
            businessLabel: '',
            technicalLabel: '',
            dataExchanged: '',
            trigger: primaryBranch.condition,
            workflows: [workflow.id],
            failureBehavior: primaryBranch.description,
            supportingEvidence: step.sourceEvidence,
            visibility: 'public',
          },
          showLabel: false,
          labelMode: 'hidden',
          isHighlighted: false,
          isDimmed: false,
        },
      });

      // Render ALL step.branches + ALL attached alternativeBranches sequentially in sub-rows!
      const combinedOutcomes: {
        id: string;
        outcome: WorkflowBranch['outcome'];
        title: string;
        description: string;
        recovery?: string;
        verified: boolean;
        originKind: 'explicit' | 'inferred';
      }[] = [
        ...stepBranches.map((b, bIdx) => ({
          id: `exc-step-${step.stepNumber}-${bIdx}`,
          outcome: b.outcome,
          title: `${b.outcome.toUpperCase()}: ${b.condition}`,
          description: b.description,
          verified: b.verified,
          originKind: 'explicit' as const,
        })),
        ...originAlts.map(({ alt: a, originKind }, aIdx) => ({
          id: `alt-step-${step.stepNumber}-${aIdx}`,
          outcome: 'fallback' as const,
          title: originKind === 'inferred' ? `${a.title} (Origin Inferred)` : a.title,
          description: a.behavior,
          recovery: a.recovery,
          verified: originKind === 'explicit' ? a.verified : false,
          originKind,
        })),
      ];

      combinedOutcomes.forEach((item, outIdx) => {
        const excInspection: BpmnStepInspection = {
          id: item.id,
          kind: 'exception',
          title: item.title,
          actor: step.actor,
          businessSummary: item.description,
          trigger: step.title,
          expectedResult: item.recovery || item.description,
          verificationStatus: deriveVerificationLabel(
            workflow.status,
            item.verified,
            step.sourceEvidence,
            item.originKind
          ),
          branches: [],
          technicalDetails: {
            recoveryLogic: item.recovery || item.description,
            sourceEvidence:
              item.originKind === 'inferred'
                ? 'Attachment inferred from text match (origin step not explicitly verified)'
                : step.sourceEvidence,
          },
        };
        inspectionById[item.id] = excInspection;

        const excPos = isVertical
          ? { x: 320, y: verticalY + outIdx * BRANCH_ROW_HEIGHT }
          : { x: colX - 24, y: geom.y + LANE_BASE_HEIGHT + outIdx * BRANCH_ROW_HEIGHT };

        nodes.push({
          id: item.id,
          type: 'bpmnNode',
          position: excPos,
          data: {
            inspection: excInspection,
            isActiveStep: false,
            isSelected: false,
            highlightDimmed: false,
            orientation: isVertical ? 'DOWN' : 'RIGHT',
          } satisfies BpmnNodeData,
        });

        const relType =
          item.outcome === 'retry' || item.outcome === 'recovered'
            ? 'recovery_path'
            : 'exception_path';
        const branchLabel =
          item.originKind === 'inferred'
            ? 'Inferred branch'
            : item.outcome === 'retry' || item.outcome === 'recovered'
              ? 'Recovery'
              : 'Exception';

        edges.push({
          id: `flow-${gwId}-${item.id}`,
          source: gwId,
          sourceHandle: isVertical ? undefined : 'bottom',
          target: item.id,
          targetHandle: isVertical ? 'left' : 'top',
          type: 'atlasEdge',
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 13,
            height: 13,
            color: relType === 'recovery_path' ? '#1D6FA5' : '#B45309',
          },
          data: {
            archEdge: {
              id: `flow-${gwId}-${item.id}`,
              source: gwId,
              target: item.id,
              direction: 'unidirectional',
              relationshipType: relType,
              protocol: branchLabel,
              businessLabel: branchLabel,
              technicalLabel: branchLabel,
              routeOffset: outIdx * 10,
              dataExchanged: '',
              trigger: item.title,
              workflows: [workflow.id],
              failureBehavior: item.description,
              supportingEvidence: step.sourceEvidence,
              visibility: 'public',
            },
            showLabel: outIdx === 0,
            labelMode: outIdx === 0 ? 'business' : 'hidden',
            isHighlighted: false,
            isDimmed: false,
          },
        });
      });

      prevMainNodeId = gwId;
      prevEdgeLabel = deriveProceedLabel(stepBranches) || 'Proceed';
      if (isVertical) {
        verticalY += Math.max(126, combinedOutcomes.length * BRANCH_ROW_HEIGHT + 40);
      } else {
        colX += 284;
      }
    } else {
      if (isVertical) {
        verticalY += 126;
      } else {
        colX += COL_STEP_X;
      }
    }
  });

  // Render any workflow alternative branches whose origin couldn't be proven strictly from step text as explicit "Unresolved Origin"
  unresolvedAlts.forEach((alt, uIdx) => {
    const lastStep = steps[steps.length - 1];
    const lastLane = normalizeActorLane(lastStep?.actor || '', lastStep?.fromNodeId);
    const lastGeom = laneGeometry.get(lastLane.id)!;
    const altId = `unresolved-alt-${workflow.id}-${uIdx}`;

    const altInspection: BpmnStepInspection = {
      id: altId,
      kind: 'exception',
      title: `${alt.title} (Origin Unresolved)`,
      actor: lastLane.label,
      businessSummary: alt.behavior,
      trigger: alt.trigger,
      expectedResult: alt.recovery,
      verificationStatus: deriveVerificationLabel(
        workflow.status,
        alt.verified,
        undefined,
        'unresolved'
      ),
      branches: [],
      technicalDetails: {
        recoveryLogic: alt.recovery,
        sourceEvidence: 'Origin stage unresolved from workflow definition metadata',
      },
    };
    inspectionById[altId] = altInspection;

    const altPos = isVertical
      ? { x: 320, y: verticalY - 90 + uIdx * BRANCH_ROW_HEIGHT }
      : {
          x: Math.max(startLeftX + 180, colX - 240),
          y: lastGeom.y + LANE_BASE_HEIGHT + uIdx * BRANCH_ROW_HEIGHT,
        };

    nodes.push({
      id: altId,
      type: 'bpmnNode',
      position: altPos,
      data: {
        inspection: altInspection,
        isActiveStep: false,
        isSelected: false,
        highlightDimmed: false,
        orientation: isVertical ? 'DOWN' : 'RIGHT',
      } satisfies BpmnNodeData,
    });
  });

  // Final Success End Event
  const lastStep = steps[steps.length - 1];
  const lastLane = normalizeActorLane(lastStep?.actor || '', lastStep?.fromNodeId);
  const lastGeom = laneGeometry.get(lastLane.id)!;
  const endId = `${workflow.id}-end`;

  const endInspection: BpmnStepInspection = {
    id: endId,
    kind: 'end-success',
    title: lastStep?.stateTransition
      ? `Completed: ${lastStep.stateTransition.split('->').pop()?.trim()}`
      : 'Process Completed',
    actor: lastLane.label,
    businessSummary: `End of workflow: ${workflow.summary}`,
    trigger: lastStep?.title || 'Final process step',
    expectedResult: workflow.summary,
    verificationStatus: deriveVerificationLabel(workflow.status, true, lastStep?.sourceEvidence),
    branches: [],
    technicalDetails: {
      sourceEvidence: lastStep?.sourceEvidence,
    },
  };
  inspectionById[endId] = endInspection;

  nodes.push({
    id: endId,
    type: 'bpmnNode',
    position: isVertical ? { x: 64, y: verticalY } : { x: colX, y: lastGeom.y + 38 },
    data: {
      inspection: endInspection,
      isActiveStep: false,
      isSelected: false,
      highlightDimmed: false,
      orientation: isVertical ? 'DOWN' : 'RIGHT',
    } satisfies BpmnNodeData,
  });

  edges.push({
    id: `flow-${prevMainNodeId}-${endId}`,
    source: prevMainNodeId,
    sourceHandle: isVertical ? 'bottom' : undefined,
    target: endId,
    targetHandle: isVertical ? 'top' : undefined,
    type: 'atlasEdge',
    markerEnd: { type: MarkerType.ArrowClosed, width: 13, height: 13, color: '#64748B' },
    data: {
      archEdge: {
        id: `flow-${prevMainNodeId}-${endId}`,
        source: prevMainNodeId,
        target: endId,
        direction: 'unidirectional',
        relationshipType: 'business_workflow',
        protocol: prevEdgeLabel || '',
        businessLabel: prevEdgeLabel || '',
        technicalLabel: prevEdgeLabel || '',
        dataExchanged: '',
        trigger: 'Happy path completion',
        workflows: [workflow.id],
        failureBehavior: '',
        supportingEvidence: '',
        visibility: 'public',
      },
      showLabel: Boolean(prevEdgeLabel),
      labelMode: prevEdgeLabel ? 'business' : 'hidden',
      isHighlighted: false,
      isDimmed: false,
    },
  });

  const totalWidth = isVertical ? 600 : Math.max(960, colX + 230);
  const totalHeight = isVertical ? verticalY + 120 : cursorY;

  const bandNodes: Node[] = showBands
    ? laneOrder.map((lane) => {
        const geom = laneGeometry.get(lane.id)!;
        return {
          id: `band-${lane.id}`,
          type: 'swimlaneBand',
          position: { x: 0, y: geom.y },
          draggable: false,
          selectable: false,
          focusable: false,
          zIndex: -10,
          style: { pointerEvents: 'none' },
          data: {
            label: lane.label,
            width: totalWidth,
            height: geom.height,
            index: geom.index,
            isActiveLane: false,
          } satisfies SwimlaneBandData,
        };
      })
    : [];

  return {
    nodes: [...bandNodes, ...nodes],
    edges,
    inspectionById,
    totalWidth,
    totalHeight,
    stepNodeIds,
    stepLaneIds,
  };
}

// Re-export Position intentionally unused guard
export { Position };
