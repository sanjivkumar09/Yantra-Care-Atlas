import React, { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  PlayCircle,
} from 'lucide-react';
import type { BpmnNodeData, SwimlaneBandData } from '../../lib/bpmnFlowBuilder';

function SwimlaneBandComponent({ data }: NodeProps) {
  const d = data as SwimlaneBandData;
  const bg = d.index % 2 === 0 ? 'var(--bg-swimlane-even)' : 'var(--bg-swimlane-odd)';

  return (
    <div
      style={{
        width: d.width,
        height: d.height,
        backgroundColor: bg,
      }}
      className="border-b border-[var(--border-subtle)] flex items-stretch pointer-events-none select-none"
    >
      <div
        className={`w-[168px] shrink-0 border-r border-[var(--border-subtle)] px-3 flex items-center transition-colors ${
          d.isActiveLane
            ? 'bg-[var(--yc-orange-soft)] text-[var(--yc-orange)]'
            : 'bg-[var(--bg-panel)]/70 text-[var(--text-secondary)]'
        }`}
      >
        <span className="text-[12px] font-semibold leading-snug">{d.label}</span>
      </div>
      <div className="flex-1" />
    </div>
  );
}

export const SwimlaneBandNode = memo(SwimlaneBandComponent);

function BpmnNodeComponent({ data }: NodeProps) {
  const d = data as BpmnNodeData;
  const { inspection, isActiveStep, isSelected, highlightDimmed, orientation = 'RIGHT' } = d;
  const { kind, title, stepNumber, stateTransition, verificationStatus } = inspection;

  const isDown = orientation === 'DOWN';
  const entryPos = isDown ? Position.Top : Position.Left;
  const exitPos = isDown ? Position.Bottom : Position.Right;

  const activeRing = isActiveStep
    ? 'border-[var(--yc-orange)] ring-2 ring-[var(--yc-orange)]/25'
    : isSelected
      ? 'border-[var(--yc-blue)] ring-2 ring-[var(--yc-blue)]/25'
      : 'border-[var(--border-strong)] hover:border-[var(--yc-blue)]';

  const opacity = highlightDimmed ? 'opacity-40' : 'opacity-100';

  if (kind === 'start' || kind === 'end-success') {
    const isStart = kind === 'start';
    return (
      <div
        data-testid={`bpmn-node-${inspection.id}`}
        className={`relative px-3.5 py-2 rounded-full border bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)] flex items-center gap-2 transition-colors ${
          isStart ? 'border-[var(--yc-teal)]' : 'border-[var(--yc-success)] border-2'
        } ${isSelected ? 'ring-2 ring-[var(--yc-blue)]/30' : ''} ${opacity}`}
        style={{ maxWidth: 184 }}
      >
        <Handle id="top" type="target" position={entryPos} className="!w-2 !h-2 !bg-[var(--border-strong)]" />
        {isStart ? (
          <PlayCircle className="w-4 h-4 text-[var(--yc-teal)] shrink-0" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-[var(--yc-success)] shrink-0" />
        )}
        <span className="text-[12px] font-medium leading-tight">{title}</span>
        <Handle id="bottom" type="source" position={exitPos} className="!w-2 !h-2 !bg-[var(--border-strong)]" />
      </div>
    );
  }

  if (kind === 'decision') {
    return (
      <div
        data-testid={`bpmn-node-${inspection.id}`}
        className={`relative px-3 py-2 rounded-lg border border-dashed bg-[var(--bg-surface)] shadow-[var(--shadow-sm)] flex items-start gap-2 transition-colors ${activeRing} ${opacity}`}
        style={{ width: 190 }}
      >
        <Handle id="top" type="target" position={entryPos} className="!w-2 !h-2 !bg-[var(--border-strong)]" />
        <span className="mt-0.5 inline-flex items-center justify-center w-5 h-5 rounded bg-[var(--yc-warning-soft)] text-[var(--yc-warning)] shrink-0">
          <GitBranch className="w-3.5 h-3.5" />
        </span>
        <div className="min-w-0">
          <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--yc-warning)]">
            Decision
          </div>
          <div className="text-[12px] font-medium text-[var(--text-primary)] leading-snug">
            {title}
          </div>
        </div>
        <Handle type="source" position={Position.Right} className="!w-2 !h-2 !bg-[var(--border-strong)]" />
        <Handle id="bottom" type="source" position={Position.Bottom} className="!w-2 !h-2 !bg-[var(--yc-warning)]" />
      </div>
    );
  }

  if (kind === 'exception') {
    return (
      <div
        data-testid={`bpmn-node-${inspection.id}`}
        className={`relative px-3 py-2 rounded-lg border border-dashed border-[var(--yc-warning)]/60 bg-[var(--yc-warning-soft)] text-[var(--text-primary)] shadow-[var(--shadow-sm)] flex items-start gap-2 transition-colors ${opacity}`}
        style={{ width: 224 }}
      >
        <Handle id="top" type="target" position={Position.Top} className="!w-2 !h-2 !bg-[var(--yc-warning)]" />
        <Handle id="left" type="target" position={Position.Left} className="!w-2 !h-2 !bg-[var(--yc-warning)]" />
        <AlertTriangle className="w-3.5 h-3.5 text-[var(--yc-warning)] shrink-0 mt-0.5" />
        <div className="min-w-0">
          <div className="text-[11.5px] font-medium leading-snug text-[var(--text-primary)]">
            {title}
          </div>
          {verificationStatus !== 'Verified' && (
            <div className="text-[10px] text-[var(--text-muted)] mt-0.5">{verificationStatus}</div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid={`bpmn-node-${inspection.id}`}
      className={`relative rounded-lg border bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-colors ${activeRing} ${opacity}`}
      style={{ width: 232 }}
    >
      <Handle id="top" type="target" position={entryPos} className="!w-2 !h-2 !bg-[var(--border-strong)]" />
      <div
        className="absolute left-0 top-0 bottom-0 w-1 rounded-l-lg"
        style={{
          backgroundColor: isActiveStep ? 'var(--yc-orange)' : 'var(--yc-blue)',
        }}
      />
      <div className="pl-3.5 pr-3 py-2.5">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-[11px] font-semibold text-[var(--yc-blue)]">
            Stage {stepNumber}
          </span>
          {verificationStatus !== 'Verified' && (
            <span className="text-[10px] font-medium text-[var(--text-muted)]">
              {verificationStatus}
            </span>
          )}
        </div>
        <div className="text-[13px] font-semibold leading-snug text-[var(--text-primary)]">
          {title}
        </div>
        {stateTransition && (
          <div className="mt-1.5 text-[11px] font-medium text-[var(--yc-teal)] leading-tight">
            {stateTransition}
          </div>
        )}
      </div>
      <Handle type="source" position={Position.Right} className="!w-2 !h-2 !bg-[var(--border-strong)]" />
      <Handle id="bottom" type="source" position={Position.Bottom} className="!w-2 !h-2 !bg-[var(--border-strong)]" />
    </div>
  );
}

export const BpmnNode = memo(BpmnNodeComponent);
