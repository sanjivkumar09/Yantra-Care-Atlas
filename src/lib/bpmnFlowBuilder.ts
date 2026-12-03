import type { Edge, Node } from '@xyflow/react';
import { MarkerType } from '@xyflow/react';
import type { BusinessWorkflow, WorkflowBranch } from '../types/architecture';

export type BpmnNodeKind =
  | 'start'
  | 'process'
  | 'decision'
  | 'end-success'
  | 'exception';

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
  verified: boolean;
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
}

export interface SwimlaneBandData extends Record<string, unknown> {
  label: string;
  width: number;
  height: number;
  index: number;
}

interface NormalizedLane {
  id: string;
  label: string;
}

const LANE_HEADER_WIDTH = 168;
const LANE_PADDING_X = 36;
const COL_STEP_X = 278;
const LANE_BASE_HEIGHT = 132;
const LANE_WITH_BRANCH_HEIGHT = 220;

export function normalizeActorLane(rawActor: string, fromNodeId?: string): NormalizedLane {
  const s = `${rawActor} ${fromNodeId || ''}`.toLowerCase();
  if (s.includes('customer') || s.includes('cust') || s.includes('web')) {
    return { id: 'lane-customer', label: 'Customer & App' };
  }
  if (s.includes('tech') && !s.includes('erp')) {
    return { id: 'lane-technician', label: 'Technician & App' };
  }
  if (s.includes('admin') || s.includes('tems') || s.includes('district')) {
    return { id: 'lane-admin', label: 'Admin & Operations' };
  }
  if (s.includes('erp') || s.includes('shopkeeper') || s.includes('marketplace') || s.includes('store')) {
    return { id: 'lane-erp', label: 'Yantra ERP & Store' };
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
  // Strip noisy SQL keywords / raw paths for primary business view while retaining honest meaning
  if (/^(SELECT|INSERT|UPDATE|DELETE)\b/i.test(action.trim())) {
    return `${title} recorded cleanly in authoritative database state.`;
  }
  return action
    .replace(/\/api\/[^\s,)]+/g, 'backend API')
    .replace(/\[Admin API\]/g, 'administration service')
    .trim();
}

export function buildBpmnSwimlaneGraph(workflow: BusinessWorkflow): {
  nodes: Node[];
  edges: Edge[];
  inspectionById: Record<string, BpmnStepInspection>;
  totalWidth: number;
  totalHeight: number;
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

  // Track which lanes need extra vertical room because of inline decision/exception branches
  const laneHasBranch = new Map<string, boolean>();
  for (const s of steps) {
    const lane = normalizeActorLane(s.actor, s.fromNodeId);
    if ((s.branches && s.branches.length > 0)) {
      laneHasBranch.set(lane.id, true);
    }
  }
  if (workflow.alternativeBranches.length > 0 && steps.length > 0) {
    const lastLane = normalizeActorLane(steps[steps.length - 1].actor, steps[steps.length - 1].fromNodeId);
    laneHasBranch.set(lastLane.id, true);
  }

  const laneGeometry = new Map<string, { y: number; height: number; index: number }>();
  let cursorY = 0;
  laneOrder.forEach((lane, idx) => {
    const h = laneHasBranch.get(lane.id) ? LANE_WITH_BRANCH_HEIGHT : LANE_BASE_HEIGHT;
    laneGeometry.set(lane.id, { y: cursorY, height: h, index: idx });
    cursorY += h;
  });

  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const inspectionById: Record<string, BpmnStepInspection> = {};

  const firstLane = normalizeActorLane(steps[0]?.actor || '', steps[0]?.fromNodeId);
  const firstGeom = laneGeometry.get(firstLane.id)!;

  // Compute horizontal columns dynamically: Start -> Stages (+ inline Decision Gateways) -> End
  let colX = LANE_HEADER_WIDTH + LANE_PADDING_X;

  const startId = `${workflow.id}-start`;
  const startInspection: BpmnStepInspection = {
    id: startId,
    kind: 'start',
    title: 'Process Triggered',
    actor: firstLane.label,
    businessSummary:
      workflow.preconditions.length > 0
        ? `Preconditions: ${workflow.preconditions.join('; ')}`
        : workflow.summary,
    trigger: workflow.preconditions[0] || 'User or system event initiated',
    expectedResult: 'Process begins stage 1 execution.',
    verified: true,
    branches: [],
    technicalDetails: {
      sourceEvidence: workflow.sourceRefs?.[0]?.description || 'Workflow entry point',
    },
  };
  inspectionById[startId] = startInspection;

  nodes.push({
    id: startId,
    type: 'bpmnNode',
    position: { x: colX, y: firstGeom.y + 38 },
    data: {
      inspection: startInspection,
      isActiveStep: false,
      isSelected: false,
      highlightDimmed: false,
    } satisfies BpmnNodeData,
  });

  let prevMainNodeId = startId;
  let prevEdgeLabel: string | undefined;
  colX += 188;

  steps.forEach((step, idx) => {
    const lane = normalizeActorLane(step.actor, step.fromNodeId);
    const geom = laneGeometry.get(lane.id)!;
    const stepId = `step-${step.stepNumber}`;

    const stepBranches = step.branches || [];
    const inspection: BpmnStepInspection = {
      id: stepId,
      stepNumber: step.stepNumber,
      kind: 'process',
      title: step.title,
      actor: step.actor,
      businessSummary: summarizeBusinessAction(step.action, step.title),
      trigger: idx === 0 ? workflow.preconditions[0] || 'Triggered from start event' : `Follows step ${step.stepNumber - 1}`,
      expectedResult: step.stateTransition
        ? `Transitions state: ${step.stateTransition}`
        : `Completes stage ${step.stepNumber} handoff.`,
      stateTransition: step.stateTransition,
      verified: true,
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

    nodes.push({
      id: stepId,
      type: 'bpmnNode',
      position: { x: colX, y: geom.y + 24 },
      data: {
        inspection,
        isActiveStep: false,
        isSelected: false,
        highlightDimmed: false,
      } satisfies BpmnNodeData,
    });

    edges.push({
      id: `flow-${prevMainNodeId}-${stepId}`,
      source: prevMainNodeId,
      target: stepId,
      type: 'atlasEdge',
      markerEnd: { type: MarkerType.ArrowClosed, width: 13, height: 13, color: '#64748B' },
      data: {
        archEdge: {
          id: `flow-${prevMainNodeId}-${stepId}`,
          source: prevMainNodeId,
          target: stepId,
          direction: 'unidirectional',
          relationshipType: 'business_workflow',
          protocol: prevEdgeLabel || '',
          dataExchanged: step.dataExchanged,
          trigger: step.action,
          workflows: [workflow.id],
          failureBehavior: '',
          supportingEvidence: step.sourceEvidence,
          visibility: 'public',
        },
        showLabel: Boolean(prevEdgeLabel),
        isHighlighted: false,
        isDimmed: false,
      },
    });

    prevMainNodeId = stepId;
    prevEdgeLabel = undefined;

    // Inline decision gateway if step declares verified conditional branches
    if (stepBranches.length > 0) {
      colX += COL_STEP_X;
      const firstBranch = stepBranches[0];
      const gwId = `gw-step-${step.stepNumber}`;
      const gwInspection: BpmnStepInspection = {
        id: gwId,
        stepNumber: step.stepNumber,
        kind: 'decision',
        title: firstBranch.condition,
        actor: step.actor,
        businessSummary: `Decision checkpoint evaluating condition: ${firstBranch.condition}`,
        trigger: step.title,
        expectedResult: 'Proceeds along verified happy path when check succeeds, or routes to exception handling.',
        verified: firstBranch.verified,
        branches: stepBranches,
        technicalDetails: {
          recoveryLogic: firstBranch.description,
          sourceEvidence: step.sourceEvidence,
        },
      };
      inspectionById[gwId] = gwInspection;

      nodes.push({
        id: gwId,
        type: 'bpmnNode',
        position: { x: colX + 20, y: geom.y + 24 },
        data: {
          inspection: gwInspection,
          isActiveStep: false,
          isSelected: false,
          highlightDimmed: false,
        } satisfies BpmnNodeData,
      });

      edges.push({
        id: `flow-${stepId}-${gwId}`,
        source: stepId,
        target: gwId,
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
            dataExchanged: '',
            trigger: firstBranch.condition,
            workflows: [workflow.id],
            failureBehavior: firstBranch.description,
            supportingEvidence: step.sourceEvidence,
            visibility: 'public',
          },
          showLabel: false,
          isHighlighted: false,
          isDimmed: false,
        },
      });

      // Alternate / Exception node cleanly positioned in bottom band of same lane
      const excId = `exc-step-${step.stepNumber}`;
      const excInspection: BpmnStepInspection = {
        id: excId,
        kind: 'exception',
        title: `${firstBranch.outcome.toUpperCase()}: ${firstBranch.condition}`,
        actor: step.actor,
        businessSummary: firstBranch.description,
        trigger: firstBranch.condition,
        expectedResult: firstBranch.description,
        verified: firstBranch.verified,
        branches: [],
        technicalDetails: {
          recoveryLogic: firstBranch.description,
          sourceEvidence: step.sourceEvidence,
        },
      };
      inspectionById[excId] = excInspection;

      nodes.push({
        id: excId,
        type: 'bpmnNode',
        position: { x: colX - 24, y: geom.y + 132 },
        data: {
          inspection: excInspection,
          isActiveStep: false,
          isSelected: false,
          highlightDimmed: false,
        } satisfies BpmnNodeData,
      });

      edges.push({
        id: `flow-${gwId}-${excId}`,
        source: gwId,
        sourceHandle: 'bottom',
        target: excId,
        targetHandle: 'top',
        type: 'atlasEdge',
        markerEnd: { type: MarkerType.ArrowClosed, width: 13, height: 13, color: '#B45309' },
        data: {
          archEdge: {
            id: `flow-${gwId}-${excId}`,
            source: gwId,
            target: excId,
            direction: 'unidirectional',
            relationshipType: 'background_job',
            protocol: 'Exception',
            dataExchanged: '',
            trigger: firstBranch.condition,
            workflows: [workflow.id],
            failureBehavior: firstBranch.description,
            supportingEvidence: step.sourceEvidence,
            visibility: 'public',
          },
          showLabel: true,
          isHighlighted: false,
          isDimmed: false,
        },
      });

      prevMainNodeId = gwId;
      prevEdgeLabel = 'Valid';
      colX += 240;
    } else {
      colX += COL_STEP_X;
    }
  });

  // Final Success End Event in the final step's lane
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
    verified: workflow.status === 'verified_implemented',
    branches: [],
    technicalDetails: {
      sourceEvidence: lastStep?.sourceEvidence,
    },
  };
  inspectionById[endId] = endInspection;

  nodes.push({
    id: endId,
    type: 'bpmnNode',
    position: { x: colX, y: lastGeom.y + 38 },
    data: {
      inspection: endInspection,
      isActiveStep: false,
      isSelected: false,
      highlightDimmed: false,
    } satisfies BpmnNodeData,
  });

  edges.push({
    id: `flow-${prevMainNodeId}-${endId}`,
    source: prevMainNodeId,
    target: endId,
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
        dataExchanged: '',
        trigger: 'Happy path completion',
        workflows: [workflow.id],
        failureBehavior: '',
        supportingEvidence: '',
        visibility: 'public',
      },
      showLabel: Boolean(prevEdgeLabel),
      isHighlighted: false,
      isDimmed: false,
    },
  });

  // Workflow-level recovery branch (e.g. Reassignment / Timeout recovery) if not already drawn via inline branch
  if (workflow.alternativeBranches.length > 0 && lastStep) {
    const alt = workflow.alternativeBranches[0];
    const altId = `recovery-${workflow.id}`;
    const altX = Math.max(LANE_HEADER_WIDTH + LANE_PADDING_X + 200, colX - 240);
    const altInspection: BpmnStepInspection = {
      id: altId,
      kind: 'exception',
      title: alt.title,
      actor: lastLane.label,
      businessSummary: `${alt.behavior}`,
      trigger: alt.trigger,
      expectedResult: alt.recovery,
      verified: alt.verified,
      branches: [],
      technicalDetails: {
        recoveryLogic: alt.recovery,
      },
    };
    inspectionById[altId] = altInspection;

    nodes.push({
      id: altId,
      type: 'bpmnNode',
      position: { x: altX, y: lastGeom.y + 122 },
      data: {
        inspection: altInspection,
        isActiveStep: false,
        isSelected: false,
        highlightDimmed: false,
      } satisfies BpmnNodeData,
    });

    edges.push({
      id: `flow-step-${lastStep.stepNumber}-${altId}`,
      source: `step-${lastStep.stepNumber}`,
      sourceHandle: 'bottom',
      target: altId,
      targetHandle: 'left',
      type: 'atlasEdge',
      markerEnd: { type: MarkerType.ArrowClosed, width: 13, height: 13, color: '#B45309' },
      data: {
        archEdge: {
          id: `flow-step-${lastStep.stepNumber}-${altId}`,
          source: `step-${lastStep.stepNumber}`,
          target: altId,
          direction: 'unidirectional',
          relationshipType: 'background_job',
          protocol: 'Fallback / Recovery',
          dataExchanged: '',
          trigger: alt.trigger,
          workflows: [workflow.id],
          failureBehavior: alt.recovery,
          supportingEvidence: '',
          visibility: 'public',
        },
        showLabel: true,
        isHighlighted: false,
        isDimmed: false,
      },
    });
  }

  const totalWidth = Math.max(960, colX + 220);
  const totalHeight = cursorY;

  // Prepend non-interactive horizontal swimlane bands aligned cleanly behind the process nodes
  const bandNodes: Node[] = laneOrder.map((lane) => {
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
      } satisfies SwimlaneBandData,
    };
  });

  return {
    nodes: [...bandNodes, ...nodes],
    edges,
    inspectionById,
    totalWidth,
    totalHeight,
  };
}
