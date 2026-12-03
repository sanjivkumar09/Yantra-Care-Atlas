import React, { useEffect, useId, useState } from 'react';
import mermaid from 'mermaid';
import { Download, ZoomIn, ZoomOut } from 'lucide-react';
import { useAtlasStore } from '../stores/useAtlasStore';

interface MermaidDiagramProps {
  chart: string;
  title?: string;
}

export function MermaidDiagram({ chart, title }: MermaidDiagramProps) {
  const { theme } = useAtlasStore();
  const uid = useId().replace(/[:]/g, '_');
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let active = true;
    mermaid.initialize({
      startOnLoad: false,
      theme: theme === 'dark' ? 'dark' : 'default',
      securityLevel: 'strict',
      fontFamily: 'Inter, sans-serif',
    });

    mermaid
      .render(`mmd_${uid}_${Date.now()}`, chart)
      .then((res) => {
        if (active) {
          setSvg(res.svg);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err?.message || 'Unable to render diagram');
        }
      });

    return () => {
      active = false;
    };
  }, [chart, theme, uid]);

  const handleExportSvg = () => {
    if (!svg) return;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title || 'diagram').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
      <div className="px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] flex items-center justify-between text-xs">
        <span className="font-mono text-[11px] text-[var(--text-secondary)]">{title || 'Diagram'}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out diagram"
            className="p-1 rounded hover:bg-[var(--bg-hover)]"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[11px] w-10 text-center">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in diagram"
            className="p-1 rounded hover:bg-[var(--bg-hover)]"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleExportSvg}
            disabled={!svg}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--yc-blue)] text-[11px]"
          >
            <Download className="w-3 h-3" /> SVG
          </button>
        </div>
      </div>

      <div className="p-4 overflow-auto min-h-[260px] flex items-center justify-center">
        {error ? (
          <pre className="text-xs text-rose-400 font-mono whitespace-pre-wrap">{error}</pre>
        ) : (
          <div
            style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
            className="transition-transform"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        )}
      </div>
    </div>
  );
}
