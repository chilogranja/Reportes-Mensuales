/* ============================================================
   exporters.js — Exportación a Word (.docx) y PDF
   Usa docx.js (window.docx) + FileSaver (saveAs) y html2pdf.
   ============================================================ */

function safeName(s) {
  return (s || '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 _-]/g, '').replace(/\s+/g, '_').slice(0, 60);
}

function buildFileName(ext) {
  const m = _draft.meta;
  const mes = MONTHS_ES[m.month] || '';
  const parts = [safeName(mes + m.year), safeName(m.projectCode), safeName(m.provider || 'informe')].filter(Boolean);
  return `Informe_${parts.join('-')}.${ext}`;
}

/* ---------------------- WORD ---------------------- */
async function exportWord() {
  if (!collectDraft()) { toast('Genera un borrador primero.', 'err'); return; }
  if (typeof docx === 'undefined') { toast('No se pudo cargar el generador de Word.', 'err'); return; }
  const m = _draft.meta;
  const ex = _draft.extra || {};
  const accent = (m.colorHex || '#4F46E5').replace('#', '');
  const {
    Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
    HeadingLevel, AlignmentType, WidthType, BorderStyle, ExternalHyperlink, ShadingType
  } = docx;

  const H = (text, size = 24, color = accent) => new Paragraph({
    spacing: { before: 240, after: 120 },
    children: [new TextRun({ text, bold: true, size, color })],
  });
  const P = (text) => new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: text || '', size: 20 })] });
  const KV = (k, v) => new Paragraph({
    spacing: { after: 60 },
    children: [new TextRun({ text: k + ': ', bold: true, size: 20 }), new TextRun({ text: v || '—', size: 20 })],
  });

  const cell = (children, opts = {}) => new TableCell({
    width: opts.width ? { size: opts.width, type: WidthType.PERCENTAGE } : undefined,
    shading: opts.header ? { type: ShadingType.CLEAR, fill: accent, color: 'auto' } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children,
  });
  const headCell = (t, width) => cell([new Paragraph({ children: [new TextRun({ text: t, bold: true, color: 'FFFFFF', size: 18 })] })], { header: true, width });
  const txtCell = (t, width) => cell([new Paragraph({ children: [new TextRun({ text: t || '', size: 18 })] })], { width });

  // Tabla de actividades
  const actRows = [new TableRow({ tableHeader: true, children: [
    headCell('ID', 8), headCell('Semana', 12), headCell('Actividad / Entregable / Producto', 55), headCell('Evidencia', 25),
  ] })];
  _draft.activities.forEach(a => {
    const evChildren = a.links.length
      ? a.links.flatMap((l, i) => {
          const hl = new ExternalHyperlink({ link: l.url, children: [new TextRun({ text: l.type, style: 'Hyperlink', size: 16, color: '1155CC', underline: {} })] });
          return i < a.links.length - 1 ? [hl, new TextRun({ text: '  ', size: 16 })] : [hl];
        })
      : [new TextRun({ text: '—', size: 18 })];
    actRows.push(new TableRow({ children: [
      txtCell(String(a.id), 8),
      txtCell('S' + a.weekNum, 12),
      txtCell(a.desc, 55),
      cell([new Paragraph({ children: evChildren })], { width: 25 }),
    ] }));
  });
  const actTable = _draft.activities.length ? new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: 'D0D0D0' },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: 'D0D0D0' },
      left: { style: BorderStyle.SINGLE, size: 4, color: 'D0D0D0' },
      right: { style: BorderStyle.SINGLE, size: 4, color: 'D0D0D0' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: 'E5E5E5' },
      insideVertical: { style: BorderStyle.SINGLE, size: 2, color: 'E5E5E5' },
    },
    rows: actRows,
  }) : P('No se registraron actividades para este período.');

  // Firmas (tabla 2 columnas con línea)
  const firmaCell = (rol, nombre) => cell([
    new Paragraph({ spacing: { before: 360 }, children: [new TextRun({ text: '_______________________________', color: '999999' })] }),
    new Paragraph({ children: [new TextRun({ text: nombre || '—', bold: true, size: 20 })] }),
    new Paragraph({ children: [new TextRun({ text: rol, size: 18, color: '666666' })] }),
  ], { width: 50 });
  const firmasTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE }, insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE } },
    rows: [
      new TableRow({ children: [firmaCell('Proveedor', m.provider), firmaCell('Líder de Proyecto', m.leader)] }),
      new TableRow({ children: [firmaCell('Product Owner', m.po), firmaCell('Project Manager', m.pm)] }),
      new TableRow({ children: [firmaCell('Sponsor', m.sponsor), cell([new Paragraph('')], { width: 50 })] }),
    ],
  });

  const children = [
    // Encabezado
    new Paragraph({ children: [new TextRun({ text: '[ LOGO ]', bold: true, size: 20, color: 'BBBBBB' })] }),
    new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: 'Informe Mensual de Actividades', bold: true, size: 32, color: accent })] }),
    new Paragraph({ children: [new TextRun({ text: m.clientName, size: 24, color: '444444' })] }),
    new Paragraph({ spacing: { after: 120 }, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: accent, space: 6 } }, children: [new TextRun({ text: `${m.projectName} · ${m.period}`, size: 20, color: '666666' })] }),

    H('Información del proveedor'),
    KV('Cliente', m.clientName),
    KV('Proveedor', m.provider),
    KV('Código de proyecto', m.projectCode),
    KV('Período', m.period),
    KV('Rol', ex.rol),
    KV('Tipo de servicio', ex.servicio),

    H('Hitos del período'),
    ...(ex.hitos || '').split('\n').filter(Boolean).map(l => P('• ' + l)),

    H('Actividades del período'),
    actTable,

    H('Anexo — Plan de trabajo próximo mes'),
    ...((ex.plan || '').split('\n').filter(Boolean).map(l => P('• ' + l)).length
        ? (ex.plan || '').split('\n').filter(Boolean).map(l => P('• ' + l))
        : [P('—')]),

    H('Firmas'),
    firmasTable,
  ];

  const doc = new Document({ sections: [{ properties: {}, children }] });
  try {
    const blob = await Packer.toBlob(doc);
    saveAs(blob, buildFileName('docx'));
    toast('Documento Word generado.', 'ok');
  } catch (e) {
    console.error(e);
    toast('Error al generar el documento Word.', 'err');
  }
}

/* ---------------------- PDF ---------------------- */
function exportPdf() {
  if (!collectDraft()) { toast('Genera un borrador primero.', 'err'); return; }
  if (typeof html2pdf === 'undefined') { toast('No se pudo cargar el generador de PDF.', 'err'); return; }
  const m = _draft.meta;
  const ex = _draft.extra || {};
  const accent = m.colorHex || '#4F46E5';

  const actRows = _draft.activities.map(a => {
    const ev = a.links.length
      ? a.links.map(l => `<a href="${escapeHtml(l.url)}" style="color:#1155CC;">${escapeHtml(l.type)}</a>`).join(' · ')
      : '—';
    return `<tr>
      <td style="text-align:center;">${a.id}</td>
      <td style="text-align:center;">S${a.weekNum}</td>
      <td>${escapeHtml(a.desc)}</td>
      <td style="font-size:10px;">${ev}</td>
    </tr>`;
  }).join('');

  const hitos = (ex.hitos || '').split('\n').filter(Boolean).map(l => `<li>${escapeHtml(l)}</li>`).join('') || '<li>—</li>';
  const plan = (ex.plan || '').split('\n').filter(Boolean).map(l => `<li>${escapeHtml(l)}</li>`).join('') || '<li>—</li>';

  const firma = (rol, nombre) => `<div style="width:48%;margin-top:34px;">
      <div style="border-top:1px solid #999;padding-top:6px;"><strong>${escapeHtml(nombre || '—')}</strong><br><span style="color:#666;font-size:11px;">${rol}</span></div>
    </div>`;

  const el = document.createElement('div');
  el.style.cssText = 'font-family:Arial,Helvetica,sans-serif;color:#222;padding:8px 10px;font-size:12px;';
  el.innerHTML = `
    <div style="color:#bbb;font-weight:700;font-size:12px;">[ LOGO ]</div>
    <h1 style="color:${accent};margin:2px 0 2px;font-size:22px;">Informe Mensual de Actividades</h1>
    <div style="font-size:15px;color:#444;">${escapeHtml(m.clientName)}</div>
    <div style="color:#666;border-bottom:3px solid ${accent};padding-bottom:8px;margin-bottom:12px;">${escapeHtml(m.projectName)} &middot; ${escapeHtml(m.period)}</div>

    <h3 style="color:${accent};margin:14px 0 6px;">Información del proveedor</h3>
    <table style="width:100%;border-collapse:collapse;font-size:12px;">
      <tr><td style="padding:2px 0;width:190px;"><strong>Cliente</strong></td><td>${escapeHtml(m.clientName)}</td></tr>
      <tr><td style="padding:2px 0;"><strong>Proveedor</strong></td><td>${escapeHtml(m.provider || '—')}</td></tr>
      <tr><td style="padding:2px 0;"><strong>Código de proyecto</strong></td><td>${escapeHtml(m.projectCode || '—')}</td></tr>
      <tr><td style="padding:2px 0;"><strong>Período</strong></td><td>${escapeHtml(m.period)}</td></tr>
      <tr><td style="padding:2px 0;"><strong>Rol</strong></td><td>${escapeHtml(ex.rol || '—')}</td></tr>
      <tr><td style="padding:2px 0;"><strong>Tipo de servicio</strong></td><td>${escapeHtml(ex.servicio || '—')}</td></tr>
    </table>

    <h3 style="color:${accent};margin:14px 0 6px;">Hitos del período</h3>
    <ul style="margin:0 0 4px 18px;padding:0;">${hitos}</ul>

    <h3 style="color:${accent};margin:14px 0 6px;">Actividades del período</h3>
    ${_draft.activities.length ? `<table style="width:100%;border-collapse:collapse;font-size:11px;">
      <thead><tr style="background:${accent};color:#fff;">
        <th style="padding:6px;width:32px;">ID</th><th style="padding:6px;width:48px;">Semana</th>
        <th style="padding:6px;text-align:left;">Actividad / Entregable / Producto</th><th style="padding:6px;width:150px;text-align:left;">Evidencia</th>
      </tr></thead>
      <tbody>${actRows}</tbody>
    </table>` : '<p style="color:#666;">No se registraron actividades para este período.</p>'}

    <h3 style="color:${accent};margin:14px 0 6px;">Anexo — Plan de trabajo próximo mes</h3>
    <ul style="margin:0 0 4px 18px;padding:0;">${plan}</ul>

    <h3 style="color:${accent};margin:18px 0 6px;">Firmas</h3>
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;">
      ${firma('Proveedor', m.provider)}${firma('Líder de Proyecto', m.leader)}
      ${firma('Product Owner', m.po)}${firma('Project Manager', m.pm)}
      ${firma('Sponsor', m.sponsor)}
    </div>

    <style>
      table td, table th { border:1px solid #e0e0e0; }
      thead th { border-color:${accent}; }
    </style>`;

  const opt = {
    margin: [10, 10, 12, 10],
    filename: buildFileName('pdf'),
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    pagebreak: { mode: ['css', 'legacy'] },
  };
  try {
    html2pdf().set(opt).from(el).save();
    toast('Documento PDF generado.', 'ok');
  } catch (e) {
    console.error(e);
    toast('Error al generar el PDF.', 'err');
  }
}
