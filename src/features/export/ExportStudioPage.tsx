import React, { useMemo, useState } from 'react';
import { Download, FileCode, FileJson, FileText, Image, Printer } from 'lucide-react';
import { atlasSnapshot, getAtlasEdition } from '../../data/snapshotLoader';
import {
  buildMarkdownDocumentation,
  buildStandaloneOfflineHtml,
  buildVectorDiagramSvg,
  type ExportScope,
} from '../../lib/exporters';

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
  const [scope, setScope] = useState<ExportScope>('ecosystem');
  const [selectedLayer, setSelectedLayer] = useState<string>('backend');
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>(
    atlasSnapshot.workflows[0]?.id || ''
  );
  const [transparentBg, setTransparentBg] = useState(false);
  const [lastExportMsg, setLastExportMsg] = useState<string | null>(null);

  const scopedData = useMemo(() => {
    if (scope === 'subsystem') {
      const nodes = atlasSnapshot.nodes.filter((n) => n.layer === selectedLayer);
      const ids = new Set(nodes.map((n) => n.id));
      const edges = atlasSnapshot.edges.filter((e) => ids.has(e.source) && ids.has(e.target));
      return { title: `Subsystem (${selectedLayer})`, nodes, edges };
    }
    if (scope === 'workflow') {
      const wf =
        atlasSnapshot.workflows.find((w) => w.id === selectedWorkflowId) ||
        atlasSnapshot.workflows[0];
      const ids = new Set(wf.steps.flatMap((s) => [s.fromNodeId, s.toNodeId]));
      const nodes = atlasSnapshot.nodes.filter((n) => ids.has(n.id));
      const edges = atlasSnapshot.edges.filter((e) => ids.has(e.source) && ids.has(e.target));
      return { title: wf.title, nodes, edges };
    }
    return {
      title: 'Complete Yantra Care Ecosystem',
      nodes: atlasSnapshot.nodes,
      edges: atlasSnapshot.edges,
    };
  }, [scope, selectedLayer, selectedWorkflowId]);

  const svgMarkup = useMemo(
    () => buildVectorDiagramSvg(scopedData.nodes, scopedData.edges, { title: scopedData.title, transparentBg }),
    [scopedData, transparentBg]
  );

  const handleExportSvg = () => {
    triggerDownload(`yantra-atlas-${scope}.svg`, svgMarkup, 'image/svg+xml;charset=utf-8');
    setLastExportMsg(`Exported ${scopedData.title} as vector SVG.`);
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
            setLastExportMsg(`Exported high-resolution 2x PNG (${canvas.width}x${canvas.height}px).`);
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
    triggerDownload(`yantra-atlas-${scope}.json`, JSON.stringify(payload, null, 2), 'application/json');
    setLastExportMsg(`Exported sanitized ${edition} JSON snapshot.`);
  };

  const handleExportMarkdown = () => {
    const md = buildMarkdownDocumentation(atlasSnapshot, scopedData.title, scopedData.nodes, scopedData.edges);
    triggerDownload(`yantra-atlas-${scope}.md`, md, 'text/markdown;charset=utf-8');
    setLastExportMsg(`Exported Markdown documentation (${md.length} chars).`);
  };

  const handleExportOfflineHtml = () => {
    const html = buildStandaloneOfflineHtml(atlasSnapshot, scopedData.title, svgMarkup);
    triggerDownload(`yantra-atlas-${scope}-offline.html`, html, 'text/html;charset=utf-8');
    setLastExportMsg('Exported standalone offline HTML bundle (works with zero server).');
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
      <div>
        <h1 className="text-lg font-bold font-display text-[var(--text-primary)] flex items-center gap-2">
          <Download className="w-4 h-4 text-[var(--yc-blue)]" /> Export Studio
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Generate clean vector, raster, structured data, Markdown, print PDF, and standalone offline HTML exports.
          All exports strictly obey {edition === 'public' ? 'Public Edition sanitization' : 'Local Developer Edition'} rules.
        </p>
      </div>

      {/* Scope Configuration */}
      <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-wrap items-center gap-4 text-xs">
        <div className="space-y-1">
          <label className="block text-[10px] uppercase text-[var(--text-muted)] font-semibold">Export Scope</label>
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value as ExportScope)}
            className="px-2.5 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
          >
            <option value="ecosystem">Entire Ecosystem Graph</option>
            <option value="subsystem">Selected Subsystem Layer</option>
            <option value="workflow">Individual Business Workflow</option>
          </select>
        </div>

        {scope === 'subsystem' && (
          <div className="space-y-1">
            <label className="block text-[10px] uppercase text-[var(--text-muted)] font-semibold">Layer</label>
            <select
              value={selectedLayer}
              onChange={(e) => setSelectedLayer(e.target.value)}
              className="px-2.5 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
            >
              {['customer', 'technician', 'admin', 'erp', 'backend', 'data', 'infra', 'external'].map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>
        )}

        {scope === 'workflow' && (
          <div className="space-y-1">
            <label className="block text-[10px] uppercase text-[var(--text-muted)] font-semibold">Workflow</label>
            <select
              value={selectedWorkflowId}
              onChange={(e) => setSelectedWorkflowId(e.target.value)}
              className="px-2.5 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] max-w-xs"
            >
              {atlasSnapshot.workflows.map((w) => (
                <option key={w.id} value={w.id}>{w.title}</option>
              ))}
            </select>
          </div>
        )}

        <label className="inline-flex items-center gap-2 cursor-pointer mt-4">
          <input
            type="checkbox"
            checked={transparentBg}
            onChange={(e) => setTransparentBg(e.target.checked)}
          />
          <span>Transparent SVG/PNG background</span>
        </label>
      </div>

      {/* Export Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
        <button
          type="button"
          onClick={handleExportSvg}
          data-testid="export-svg-btn"
          className="text-left p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--yc-blue)] space-y-1"
        >
          <div className="font-semibold flex items-center gap-2"><FileCode className="w-4 h-4 text-[var(--yc-blue)]" /> Vector SVG</div>
          <p className="text-[var(--text-secondary)]">Scalable diagram of {scopedData.nodes.length} nodes &amp; {scopedData.edges.length} edges.</p>
        </button>

        <button
          type="button"
          onClick={handleExportPng}
          data-testid="export-png-btn"
          className="text-left p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--yc-blue)] space-y-1"
        >
          <div className="font-semibold flex items-center gap-2"><Image className="w-4 h-4 text-[#F97316]" /> High-Res 2x PNG</div>
          <p className="text-[var(--text-secondary)]">Crisp rasterized PNG suitable for slides and reports.</p>
        </button>

        <button
          type="button"
          onClick={handleExportJson}
          data-testid="export-json-btn"
          className="text-left p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--yc-blue)] space-y-1"
        >
          <div className="font-semibold flex items-center gap-2"><FileJson className="w-4 h-4 text-emerald-400" /> Architecture JSON</div>
          <p className="text-[var(--text-secondary)]">Validated schema-compliant snapshot JSON.</p>
        </button>

        <button
          type="button"
          onClick={handleExportMarkdown}
          data-testid="export-md-btn"
          className="text-left p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--yc-blue)] space-y-1"
        >
          <div className="font-semibold flex items-center gap-2"><FileText className="w-4 h-4 text-indigo-400" /> Markdown Documentation</div>
          <p className="text-[var(--text-secondary)]">Structured engineering spec for Git repos and wikis.</p>
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="text-left p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--yc-blue)] space-y-1"
        >
          <div className="font-semibold flex items-center gap-2"><Printer className="w-4 h-4 text-purple-400" /> Print-Friendly PDF</div>
          <p className="text-[var(--text-secondary)]">Uses dedicated @media print CSS to output clean PDF.</p>
        </button>

        <button
          type="button"
          onClick={handleExportOfflineHtml}
          data-testid="export-html-btn"
          className="text-left p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--yc-blue)] space-y-1"
        >
          <div className="font-semibold flex items-center gap-2"><Download className="w-4 h-4 text-teal-400" /> Standalone Offline HTML</div>
          <p className="text-[var(--text-secondary)]">Single-file HTML with embedded SVG &amp; searchable inventory (static diagram only).</p>
        </button>
      </div>

      {lastExportMsg && (
        <div className="p-3 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-xs text-emerald-400" data-testid="export-status">
          {lastExportMsg}
        </div>
      )}

      {/* Live Preview */}
      <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2">
        <div className="text-xs font-semibold">Vector Preview ({scopedData.title})</div>
        <div className="overflow-auto max-h-[360px] rounded border border-[var(--border-subtle)] bg-[#0b0f14] p-2">
          <div dangerouslySetInnerHTML={{ __html: svgMarkup }} />
        </div>
      </div>
    </div>
  );
}
