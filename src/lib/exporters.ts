import type { AtlasSnapshot, ArchitectureEdge, ArchitectureNode } from '../types/architecture';

export type ExportScope = 'ecosystem' | 'subsystem' | 'workflow' | 'database' | 'presentation';

export function buildVectorDiagramSvg(
  nodes: ArchitectureNode[],
  edges: ArchitectureEdge[],
  options: { title: string; transparentBg?: boolean }
): string {
  const cols = 4;
  const boxW = 240;
  const boxH = 88;
  const gapX = 56;
  const gapY = 52;
  const pad = 40;

  const pos = new Map<string, { x: number; y: number }>();
  nodes.forEach((n, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    pos.set(n.id, {
      x: pad + col * (boxW + gapX),
      y: pad + 36 + row * (boxH + gapY),
    });
  });

  const rows = Math.max(1, Math.ceil(nodes.length / cols));
  const width = pad * 2 + Math.min(cols, Math.max(1, nodes.length)) * boxW + (Math.min(cols, Math.max(1, nodes.length)) - 1) * gapX;
  const height = pad * 2 + 36 + rows * boxH + (rows - 1) * gapY;

  const layerColor: Record<string, string> = {
    customer: '#0EA5E9',
    technician: '#F97316',
    admin: '#6366F1',
    erp: '#14B8A6',
    backend: '#1D6FA5',
    data: '#10B981',
    infra: '#64748B',
    external: '#A855F7',
  };

  const escapeXml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const nodeIdSet = new Set(nodes.map((n) => n.id));
  const edgePaths = edges
    .filter((e) => nodeIdSet.has(e.source) && nodeIdSet.has(e.target))
    .map((e) => {
      const a = pos.get(e.source)!;
      const b = pos.get(e.target)!;
      const x1 = a.x + boxW;
      const y1 = a.y + boxH / 2;
      const x2 = b.x;
      const y2 = b.y + boxH / 2;
      const cx = (x1 + x2) / 2;
      return `<path d="M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}" fill="none" stroke="#64748B" stroke-width="1.4" stroke-opacity="0.6" marker-end="url(#arrow)" />`;
    })
    .join('\n');

  const nodeBoxes = nodes
    .map((n) => {
      const p = pos.get(n.id)!;
      const accent = layerColor[n.layer] || '#0EA5E9';
      return `<g transform="translate(${p.x}, ${p.y})">
        <rect width="${boxW}" height="${boxH}" rx="8" fill="#11161D" stroke="#242F3D" stroke-width="1.2" />
        <rect width="${boxW}" height="4" rx="2" fill="${accent}" />
        <text x="12" y="26" fill="#E6EDF3" font-family="Inter, sans-serif" font-size="12" font-weight="600">${escapeXml(n.name.slice(0, 30))}</text>
        <text x="12" y="44" fill="${accent}" font-family="monospace" font-size="10">${escapeXml(n.layer.toUpperCase())} · ${escapeXml(n.sourceRepo)}</text>
        <text x="12" y="64" fill="#9FB0C3" font-family="Inter, sans-serif" font-size="10">${escapeXml(n.shortDescription.slice(0, 36))}...</text>
      </g>`;
    })
    .join('\n');

  const bgRect = options.transparentBg
    ? ''
    : `<rect width="100%" height="100%" fill="#0B0F14" />`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748B" />
    </marker>
  </defs>
  ${bgRect}
  <text x="${pad}" y="28" fill="#E6EDF3" font-family="Inter, sans-serif" font-size="15" font-weight="700">${escapeXml(options.title)}</text>
  ${edgePaths}
  ${nodeBoxes}
</svg>`;
}

export function buildMarkdownDocumentation(
  snapshot: AtlasSnapshot,
  scopeTitle: string,
  nodes: ArchitectureNode[],
  edges: ArchitectureEdge[]
): string {
  const lines: string[] = [
    `# Yantra Care Atlas — ${scopeTitle}`,
    '',
    `- **Edition:** ${snapshot.edition}`,
    `- **Generated:** ${snapshot.generatedAt}`,
    `- **Components:** ${nodes.length}`,
    `- **Relationships:** ${edges.length}`,
    '',
    '## Repositories',
    ...snapshot.repositories.map(
      (r) => `- **${r.name}** (\`${r.commitHash}\` on \`${r.branch}\`, ${r.fileCount} files)`
    ),
    '',
    '## Architecture Components',
    ...nodes.flatMap((n) => [
      `### ${n.name} (\`${n.id}\`)`,
      `- **Layer:** ${n.layer} | **Status:** ${n.status} | **Repo:** ${n.sourceRepo}`,
      `- **Summary:** ${n.detailedDescription}`,
      `- **Responsibilities:** ${n.responsibilities.join('; ')}`,
      '',
    ]),
    '## Verified Connections',
    ...edges.map(
      (e) => `- \`${e.source}\` → \`${e.target}\` (${e.protocol}): ${e.dataExchanged}`
    ),
  ];
  return lines.join('\n');
}

export function buildStandaloneOfflineHtml(
  snapshot: AtlasSnapshot,
  scopeTitle: string,
  svgContent: string
): string {
  const escapeHtml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const nodeRows = snapshot.nodes
    .map(
      (n) => `<tr>
        <td><strong>${escapeHtml(n.name)}</strong><br/><code>${escapeHtml(n.id)}</code></td>
        <td>${escapeHtml(n.layer)}</td>
        <td>${escapeHtml(n.sourceRepo)}</td>
        <td>${escapeHtml(n.shortDescription)}</td>
      </tr>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Yantra Care Atlas — ${escapeHtml(scopeTitle)} (Offline Export)</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #0b0f14; color: #e6edf3; margin: 0; padding: 24px; line-height: 1.5; }
    .container { max-width: 1200px; margin: 0 auto; }
    .card { background: #11161d; border: 1px solid #242f3d; border-radius: 10px; padding: 16px; margin-bottom: 18px; }
    h1, h2 { margin-top: 0; }
    .note { font-size: 12px; color: #9fb0c3; }
    .svg-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { border-bottom: 1px solid #242f3d; padding: 8px 10px; text-align: left; vertical-align: top; }
    th { background: #151c25; }
    input { padding: 8px 12px; width: 100%; max-width: 360px; background: #0b0f14; color: #e6edf3; border: 1px solid #324154; border-radius: 6px; margin-bottom: 12px; }
    code { color: #38bdf8; font-size: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="card">
      <h1>Yantra Care Atlas — ${escapeHtml(scopeTitle)}</h1>
      <p class="note">Standalone Offline HTML Export (${escapeHtml(snapshot.edition)} edition · generated ${escapeHtml(snapshot.generatedAt)}). Note: Interactive pan/zoom canvas and ELK re-layout require the web application; this offline bundle provides a static vector diagram and filterable architecture inventory.</p>
    </div>
    <div class="card svg-wrap">
      <h2>Architecture Diagram</h2>
      ${svgContent}
    </div>
    <div class="card">
      <h2>Component Inventory (${snapshot.nodes.length})</h2>
      <input id="filter" type="text" placeholder="Filter components..." oninput="filterRows(this.value)" />
      <table>
        <thead><tr><th>Component</th><th>Layer</th><th>Repo</th><th>Description</th></tr></thead>
        <tbody id="tbody">${nodeRows}</tbody>
      </table>
    </div>
  </div>
  <script>
    function filterRows(q) {
      var term = q.toLowerCase();
      var rows = document.querySelectorAll('#tbody tr');
      rows.forEach(function(r) {
        r.style.display = r.textContent.toLowerCase().includes(term) ? '' : 'none';
      });
    }
  </script>
</body>
</html>`;
}
