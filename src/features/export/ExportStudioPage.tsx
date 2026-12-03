import React, { useMemo, useState } from 'react';
import { Download, FileCode, FileJson, FileText, Image, Printer } from 'lucide-react';
import { atlasSnapshot, getAtlasEdition } from '../../data/snapshotLoader';
import {
  buildMarkdownDocumentation,
  buildStandaloneOfflineHtml,
  buildVectorDiagramSvg,
  type ExportScope,
} from '../../lib/exporters';
import { useAtlasStore } from '../../stores/useAtlasStore';

function triggerDownload(filename: string, content: string | Blob, mimeType: string) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ExportStudioPage() {
  const edition = getAtlasEdition();
  const { theme } = useAtlasStore();

  const [scope, setScope] = useState<ExportScope>('ecosystem');
  const [selectedLayer, setSelectedLayer] = useState<string>('backend');
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>(
    atlasSnapshot.workflows[0]?.id || ''
  );
  const [exportTheme, setExportTheme] = useState<'light' | 'dark'>(theme);
  const [transparentBg, setTransparentBg] = useState(false);
  const [includeTitle, setIncludeTitle] = useState(true);
  const [includeLegend, setIncludeLegend] = useState(true);
  const [labelMode, setLabelMode] = useState<'business' | 'technical'>('business');
  const [lastExportMsg, setLastExportMsg] = useState<string | null>(null);

  const scopedData = useMemo(() => {
    if (scope === 'subsystem') {
      const nodes = atlasSnapshot.nodes.filter((n) => n.layer === selectedLayer);
      const ids = new Set(nodes.map((n) => n.id));
      const edges = atlasSnapshot.edges.filter((e) => ids.has(e.source) && ids.has(e.target));
      return { title: `Subsystem Architecture (${selectedLayer})`, nodes, edges };
    }
    if (scope === 'workflow' || scope === 'sequence') {
      const wf =
        atlasSnapshot.workflows.find((w) => w.id === selectedWorkflowId) ||
        atlasSnapshot.workflows[0];
      const ids = new Set(wf.steps.flatMap((s) => [s.fromNodeId, s.toNodeId]));
      const nodes = atlasSnapshot.nodes.filter((n) => ids.has(n.id));
      const edges = atlasSnapshot.edges.filter((e) => ids.has(e.source) && ids.has(e.target));
      return { title: wf.title.replace(/^\d+\.\s*/, ''), nodes, edges, workflow: wf };
    }
    if (scope === 'database') {
      const nodes = atlasSnapshot.nodes.filter(
        (n) => n.layer === 'data' || n.category === 'database' || n.id === 'erp-mysql'
      );
      const ids = new Set(nodes.map((n) => n.id));
      const edges = atlasSnapshot.edges.filter((e) => ids.has(e.source) && ids.has(e.target));
      return { title: 'Yantra Care Database & Persistence Architecture', nodes, edges };
    }
    if (scope === 'infrastructure') {
      const nodes = atlasSnapshot.nodes.filter(
        (n) => n.layer === 'infra' || n.layer === 'backend' || n.layer === 'data'
      );
      const ids = new Set(nodes.map((n) => n.id));
      const edges = atlasSnapshot.edges.filter((e) => ids.has(e.source) && ids.has(e.target));
      return { title: 'Yantra Care Infrastructure Topology', nodes, edges };
    }
    return {
      title: 'Complete Yantra Care Ecosystem',
      nodes: atlasSnapshot.nodes.filter((n) => n.zoomLevel === 1),
      edges: atlasSnapshot.edges,
    };
  }, [scope, selectedLayer, selectedWorkflowId]);

  const svgMarkup = useMemo(
    () =>
      buildVectorDiagramSvg(scopedData.nodes, scopedData.edges, {
        title: scopedData.title,
        transparentBg,
        theme: exportTheme,
        includeTitle,
        includeLegend,
        labelMode,
      }),
    [scopedData, transparentBg, exportTheme, includeTitle, includeLegend, labelMode]
  );

  const handleExportSvg = () => {
    triggerDownload(`yantra-atlas-${scope}.svg`, svgMarkup, 'image/svg+xml;charset=utf-8');
    setLastExportMsg(`Exported "${scopedData.title}" as vector SVG.`);
  };

  const handleExportPng = async () => {
    const img = new window.Image();
    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((pngBlob) => {
          if (pngBlob) {
            triggerDownload(`yantra-atlas-${scope}@2x.png`, pngBlob, 'image/png');
            setLastExportMsg(`Exported high-resolution 2x PNG (${canvas.width}×${canvas.height}px).`);
          }
        }, 'image/png');
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handleExportJson = () => {
    const payload =
      scope === 'ecosystem'
        ? atlasSnapshot
        : {
            edition,
            scope: scopedData.title,
            generatedAt: atlasSnapshot.generatedAt,
            nodes: scopedData.nodes,
            edges: scopedData.edges,
          };
    triggerDownload(
      `yantra-atlas-${scope}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    setLastExportMsg(`Exported ${edition} snapshot JSON.`);
  };

  const handleExportMarkdown = () => {
    if (scope === 'sequence' && scopedData.workflow) {
      const md = `# ${scopedData.workflow.title}\n\n${scopedData.workflow.summary}\n\n\`\`\`mermaid\n${scopedData.workflow.sequenceMermaid}\n\`\`\`\n`;
      triggerDownload(`yantra-atlas-${scope}.md`, md, 'text/markdown;charset=utf-8');
      setLastExportMsg(`Exported sequence documentation (${md.length} chars).`);
      return;
    }
    const md = buildMarkdownDocumentation(
      atlasSnapshot,
      scopedData.title,
      scopedData.nodes,
      scopedData.edges
    );
    triggerDownload(`yantra-atlas-${scope}.md`, md, 'text/markdown;charset=utf-8');
    setLastExportMsg(`Exported Markdown documentation (${md.length} chars).`);
  };

  const handleExportOfflineHtml = () => {
    const html = buildStandaloneOfflineHtml(atlasSnapshot, scopedData.title, svgMarkup);
    triggerDownload(`yantra-atlas-${scope}-offline.html`, html, 'text/html;charset=utf-8');
    setLastExportMsg('Exported standalone offline HTML report.');
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
      <div>
        <h1 className="text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
          <Download className="w-4 h-4 text-[var(--yc-blue)]" /> Export Studio
        </h1>
        <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">
          Generate clean vector, raster, structured JSON, Markdown, print PDF, and standalone offline HTML deliverables respecting {edition === 'public' ? 'Public Edition allowlists' : 'Local Edition'} boundaries.
        </p>
      </div>

      {/* Scope & Style Options */}
      <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-wrap items-end gap-4 text-xs">
        <div className="space-y-1">
          <label className="block text-[10.5px] uppercase text-[var(--text-muted)] font-semibold">
            Export Scope
          </label>
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value as ExportScope)}
            className="px-2.5 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)]"
          >
            <option value="ecosystem">Complete Ecosystem Map</option>
            <option value="subsystem">Selected Application / Layer</option>
            <option value="workflow">Business Process Flow</option>
            <option value="sequence">Workflow Sequence Diagram</option>
            <option value="database">Database &amp; Persistence</option>
            <option value="infrastructure">Infrastructure Topology</option>
          </select>
        </div>

        {scope === 'subsystem' && (
          <div className="space-y-1">
            <label className="block text-[10.5px] uppercase text-[var(--text-muted)] font-semibold">
              Layer
            </label>
            <select
              value={selectedLayer}
              onChange={(e) => setSelectedLayer(e.target.value)}
              className="px-2.5 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
            >
              {['customer', 'technician', 'admin', 'erp', 'backend', 'data', 'infra', 'external'].map(
                (l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                )
              )}
            </select>
          </div>
        )}

        {(scope === 'workflow' || scope === 'sequence') && (
          <div className="space-y-1">
            <label className="block text-[10.5px] uppercase text-[var(--text-muted)] font-semibold">
              Workflow
            </label>
            <select
              value={selectedWorkflowId}
              onChange={(e) => setSelectedWorkflowId(e.target.value)}
              className="px-2.5 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] max-w-xs"
            >
              {atlasSnapshot.workflows.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-1">
          <label className="block text-[10.5px] uppercase text-[var(--text-muted)] font-semibold">
            Appearance
          </label>
          <select
            value={exportTheme}
            onChange={(e) => setExportTheme(e.target.value as 'light' | 'dark')}
            className="px-2.5 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
          >
            <option value="light">Light Report Theme</option>
            <option value="dark">Charcoal Dark Theme</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-[10.5px] uppercase text-[var(--text-muted)] font-semibold">
            Connector Labels
          </label>
          <select
            value={labelMode}
            onChange={(e) => setLabelMode(e.target.value as 'business' | 'technical')}
            className="px-2.5 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
          >
            <option value="business">Business Labels</option>
            <option value="technical">Technical Protocols</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3 pb-1">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeTitle}
              onChange={(e) => setIncludeTitle(e.target.checked)}
              className="accent-[var(--yc-brand)]"
            />
            <span>Title</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeLegend}
              onChange={(e) => setIncludeLegend(e.target.checked)}
              className="accent-[var(--yc-brand)]"
            />
            <span>Legend</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={transparentBg}
              onChange={(e) => setTransparentBg(e.target.checked)}
              className="accent-[var(--yc-brand)]"
            />
            <span>Transparent BG</span>
          </label>
        </div>
      </div>

      {/* Export Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
        <button
          type="button"
          onClick={handleExportSvg}
          data-testid="export-svg-btn"
          className="text-left p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--yc-blue)] space-y-1"
        >
          <div className="font-semibold flex items-center gap-2 text-[var(--text-primary)]">
            <FileCode className="w-4 h-4 text-[var(--yc-blue)]" /> Vector SVG
          </div>
          <p className="text-[var(--text-secondary)]">
            Scalable diagram of {scopedData.nodes.length} nodes &amp; {scopedData.edges.length} connections.
          </p>
        </button>

        <button
          type="button"
          onClick={handleExportPng}
          data-testid="export-png-btn"
          className="text-left p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--yc-blue)] space-y-1"
        >
          <div className="font-semibold flex items-center gap-2 text-[var(--text-primary)]">
            <Image className="w-4 h-4 text-[var(--yc-orange)]" /> High-Res 2x PNG
          </div>
          <p className="text-[var(--text-secondary)]">
            Crisp rasterized image suitable for slides and reports.
          </p>
        </button>

        <button
          type="button"
          onClick={handleExportJson}
          data-testid="export-json-btn"
          className="text-left p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--yc-blue)] space-y-1"
        >
          <div className="font-semibold flex items-center gap-2 text-[var(--text-primary)]">
            <FileJson className="w-4 h-4 text-[var(--yc-teal)]" /> Architecture JSON
          </div>
          <p className="text-[var(--text-secondary)]">Validated schema-compliant snapshot JSON.</p>
        </button>

        <button
          type="button"
          onClick={handleExportMarkdown}
          data-testid="export-md-btn"
          className="text-left p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--yc-blue)] space-y-1"
        >
          <div className="font-semibold flex items-center gap-2 text-[var(--text-primary)]">
            <FileText className="w-4 h-4 text-[var(--yc-blue)]" /> Markdown Specification
          </div>
          <p className="text-[var(--text-secondary)]">Structured documentation for repos and wikis.</p>
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="text-left p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--yc-blue)] space-y-1"
        >
          <div className="font-semibold flex items-center gap-2 text-[var(--text-primary)]">
            <Printer className="w-4 h-4 text-[var(--text-secondary)]" /> Print-Friendly PDF
          </div>
          <p className="text-[var(--text-secondary)]">Uses dedicated @media print styles for clean output.</p>
        </button>

        <button
          type="button"
          onClick={handleExportOfflineHtml}
          data-testid="export-html-btn"
          className="text-left p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--yc-blue)] space-y-1"
        >
          <div className="font-semibold flex items-center gap-2 text-[var(--text-primary)]">
            <Download className="w-4 h-4 text-[var(--yc-teal)]" /> Standalone Offline HTML
          </div>
          <p className="text-[var(--text-secondary)]">
            Single-file offline report with embedded SVG &amp; searchable inventory.
          </p>
        </button>
      </div>

      {lastExportMsg && (
        <div
          className="p-3 rounded-lg border border-[var(--yc-success)]/35 bg-[var(--yc-success-soft)] text-xs text-[var(--yc-success)] font-medium"
          data-testid="export-status"
        >
          {lastExportMsg}
        </div>
      )}

      {/* Live Preview */}
      <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2">
        <div className="text-xs font-semibold text-[var(--text-primary)]">
          Vector Preview — {scopedData.title}
        </div>
        <div
          className={`overflow-auto max-h-[380px] rounded-lg border border-[var(--border-subtle)] p-2 ${
            exportTheme === 'dark' ? 'bg-[#121417]' : 'bg-[#F8FAFC]'
          }`}
        >
          <div dangerouslySetInnerHTML={{ __html: svgMarkup }} />
        </div>
      </div>
    </div>
  );
}
