/* ============================================================
   reports.js — Vista principal, Google Calendar y redacción
   ============================================================ */

let _draft = null; // borrador actual en memoria

/* ---------- Selectores de período ---------- */
function initPeriodSelectors() {
  const selM = document.getElementById('selMonth');
  const selY = document.getElementById('selYear');
  const now = new Date();
  selM.innerHTML = MONTHS_ES.map((m, i) => `<option value="${i}" ${i === now.getMonth() ? 'selected' : ''}>${m}</option>`).join('');
  const y = now.getFullYear();
  let years = '';
  for (let yy = y + 1; yy >= y - 4; yy--) years += `<option value="${yy}" ${yy === y ? 'selected' : ''}>${yy}</option>`;
  selY.innerHTML = years;
}

/* ---------- Render de proyectos activos ---------- */
function refreshInformesView() {
  const grid = document.getElementById('projectsGrid');
  const empty = document.getElementById('informesEmpty');
  const notConn = document.getElementById('notConnected');
  grid.innerHTML = '';

  notConn.classList.toggle('hidden', tokenValid());

  const clients = loadClients().filter(c => c.active);
  const rows = [];
  clients.forEach(cli => (cli.projects || []).filter(p => p.active).forEach(p => rows.push({ cli, p })));

  if (!rows.length) { empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');

  rows.forEach(({ cli, p }) => {
    const c = colorById(p.colorId);
    const card = document.createElement('div');
    card.className = 'proj-card';
    card.style.borderTopColor = c ? c.hex : '#4F46E5';
    card.innerHTML = `
      <div class="pc-code">${escapeHtml(p.code || '')}</div>
      <h3>${escapeHtml(p.name)}</h3>
      <div class="pc-client">${escapeHtml(cli.name)}</div>
      <div class="pc-color-tag"><span class="sw" style="background:${c ? c.hex : '#ccc'}"></span>${c ? escapeHtml(c.name) : 'Sin color'}</div>
      <button class="btn btn-primary" style="width:100%" data-gen="${cli.id}|${p.id}">Generar borrador</button>`;
    grid.appendChild(card);
  });
  grid.querySelectorAll('[data-gen]').forEach(b => b.onclick = () => {
    const [c, p] = b.dataset.gen.split('|');
    generateDraft(c, p, b);
  });
}

/* ---------- Google Calendar ---------- */
async function fetchCalendarEvents(year, month) {
  const token = requireToken();
  const timeMin = new Date(year, month, 1, 0, 0, 0).toISOString();
  const timeMax = new Date(year, month + 1, 1, 0, 0, 0).toISOString();
  let events = [];
  let pageToken = '';
  do {
    const url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
    url.searchParams.set('timeMin', timeMin);
    url.searchParams.set('timeMax', timeMax);
    url.searchParams.set('singleEvents', 'true');
    url.searchParams.set('orderBy', 'startTime');
    url.searchParams.set('maxResults', '2500');
    if (pageToken) url.searchParams.set('pageToken', pageToken);
    const r = await fetch(url.toString(), { headers: { Authorization: 'Bearer ' + token } });
    if (r.status === 401 || r.status === 403) throw new Error('SESSION_EXPIRED');
    if (!r.ok) throw new Error('CALENDAR_ERROR');
    const j = await r.json();
    events = events.concat(j.items || []);
    pageToken = j.nextPageToken || '';
  } while (pageToken);
  return events;
}

/* ---------- Extracción de enlaces ---------- */
function classifyLink(url) {
  const u = url.toLowerCase();
  if (u.includes('figma.com') && u.includes('figjam')) return 'FigJam';
  if (u.includes('figma.com')) return 'Figma';
  if (u.includes('meet.google.com')) return 'Google Meet';
  if (u.includes('zoom.us')) return 'Zoom';
  if (u.includes('teams.microsoft') || u.includes('teams.live')) return 'Microsoft Teams';
  if (u.includes('docs.google.com/document')) return 'Google Docs';
  if (u.includes('docs.google.com/spreadsheets')) return 'Google Sheets';
  if (u.includes('docs.google.com/presentation')) return 'Google Slides';
  if (u.includes('drive.google.com')) return 'Google Drive';
  if (u.includes('notion.so')) return 'Notion';
  if (u.includes('github.com')) return 'GitHub';
  if (u.includes('jira') || u.includes('atlassian')) return 'Jira';
  if (u.includes('trello.com')) return 'Trello';
  if (u.includes('miro.com')) return 'Miro';
  return 'Enlace';
}
function extractLinks(ev) {
  const found = new Map();
  const add = (url) => {
    if (!url) return;
    url = url.trim().replace(/[)\]]+$/, '');
    if (!/^https?:\/\//i.test(url)) return;
    if (!found.has(url)) found.set(url, { url, type: classifyLink(url), label: classifyLink(url) });
  };
  if (ev.hangoutLink) add(ev.hangoutLink);
  if (ev.conferenceData && ev.conferenceData.entryPoints) ev.conferenceData.entryPoints.forEach(e => add(e.uri));
  if (ev.location) { const m = ev.location.match(/https?:\/\/[^\s]+/g); if (m) m.forEach(add); }
  if (ev.description) {
    const hrefs = ev.description.match(/href="(https?:\/\/[^"]+)"/gi);
    if (hrefs) hrefs.forEach(h => add(h.replace(/^href="/i, '').replace(/"$/, '')));
    const plain = ev.description.replace(/<[^>]+>/g, ' ').match(/https?:\/\/[^\s<]+/g);
    if (plain) plain.forEach(add);
  }
  return Array.from(found.values());
}
function stripHtml(html) {
  return (html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
}

/* ---------- Redacción automática (redactor inteligente local) ---------- */
function composeActivity(title, descText, linkTypes) {
  const t = (title || 'Actividad').trim();
  const low = t.toLowerCase();
  let verb;
  if (/(reuni|meeting|sync|seguimiento|daily|standup|c[oa]mit[eé])/.test(low)) verb = 'Sesión de trabajo y coordinación sobre';
  else if (/(diseñ|design|prototip|wireframe|mockup|ux|ui)/.test(low)) verb = 'Diseño y elaboración de';
  else if (/(desarroll|implement|build|códig|program|deploy|release)/.test(low)) verb = 'Desarrollo e implementación de';
  else if (/(revis|review|qa|prueba|test|validaci)/.test(low)) verb = 'Revisión y validación de';
  else if (/(plan|roadmap|backlog|refin|estimaci|sprint)/.test(low)) verb = 'Planificación y refinamiento de';
  else if (/(present|demo|entrega|deliver)/.test(low)) verb = 'Presentación y entrega de';
  else if (/(análisis|analisis|relevami|requerim|research|investig)/.test(low)) verb = 'Análisis y relevamiento de';
  else if (/(capacit|training|onboarding|taller|workshop)/.test(low)) verb = 'Capacitación y transferencia sobre';
  else verb = 'Ejecución de actividades relacionadas con';

  let phrase = `${verb} “${t}”.`;
  if (descText) {
    const extra = descText.slice(0, 180);
    phrase += ' ' + extra.charAt(0).toUpperCase() + extra.slice(1) + (extra.length >= 180 ? '…' : '');
  }
  if (linkTypes && linkTypes.length) {
    const uniq = Array.from(new Set(linkTypes));
    phrase += ` Evidencia disponible en ${uniq.join(', ')}.`;
  }
  return phrase;
}

/* ---------- Generación del borrador ---------- */
async function generateDraft(clientId, projectId, btn) {
  const clients = loadClients();
  const cli = clients.find(c => c.id === clientId);
  const p = cli && cli.projects.find(x => x.id === projectId);
  if (!cli || !p) return;

  const year = Number(document.getElementById('selYear').value);
  const month = Number(document.getElementById('selMonth').value);

  const original = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = 'Generando…'; }

  try {
    const events = await fetchCalendarEvents(year, month);
    const matched = events.filter(ev => String(ev.colorId || '') === String(p.colorId));

    const weeksMap = {};
    let counter = 0;
    matched.forEach(ev => {
      const startStr = ev.start?.dateTime || ev.start?.date;
      if (!startStr) return;
      const d = new Date(startStr);
      const day = d.getDate();
      const weekNum = Math.min(5, Math.ceil(day / 7));
      const links = extractLinks(ev);
      const descText = stripHtml(ev.description);
      counter++;
      const activity = {
        id: 'A' + String(counter).padStart(2, '0'),
        weekNum,
        title: ev.summary || '(Sin título)',
        desc: composeActivity(ev.summary, descText, links.map(l => l.type)),
        date: d,
        links,
      };
      (weeksMap[weekNum] = weeksMap[weekNum] || []).push(activity);
    });

    const weeks = Object.keys(weeksMap).map(Number).sort((a, b) => a - b)
      .map(num => ({ num, label: 'Semana ' + num, activities: weeksMap[num] }));
    const flat = weeks.flatMap(w => w.activities);

    _draft = {
      meta: {
        clientName: cli.name,
        projectName: p.name,
        projectCode: p.code || '',
        colorId: p.colorId,
        colorHex: colorHex(p.colorId),
        colorName: (colorById(p.colorId) || {}).name || '',
        year, month,
        period: `${MONTHS_ES[month]} ${year}`,
        provider: p.provider || '',
        leader: p.leader || '',
        sponsor: p.sponsor || '',
        pm: p.pm || '',
        po: p.po || '',
      },
      weeks, activities: flat,
    };
    renderDraft();
    showModal('draftModal');
    if (!flat.length) toast('No se encontraron eventos con ese color en el período.', '');
    else toast(`${flat.length} actividad(es) encontradas.`, 'ok');
  } catch (e) {
    if (e.message === 'SESSION_EXPIRED') {
      toast('Tu sesión de Google expiró. Reconecta en la pestaña Conexión.', 'err');
      renderConnState();
      refreshInformesView();
    } else {
      toast('No se pudieron obtener los eventos del calendario.', 'err');
    }
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = original; }
  }
}

/* ---------- Render del borrador editable ---------- */
function renderDraft() {
  const m = _draft.meta;
  document.getElementById('draftTitle').textContent = `Borrador — ${m.projectName} (${m.period})`;
  const rows = _draft.activities.map(a => {
    const links = a.links.map(l => `<a class="evidence-link" href="${escapeHtml(l.url)}" target="_blank" rel="noopener">${escapeHtml(l.type)}</a>`).join('') || '<span class="muted">—</span>';
    return `<tr>
      <td>${a.id}</td>
      <td><span class="week-badge">S${a.weekNum}</span></td>
      <td contenteditable="true" data-act-id="${a.id}">${escapeHtml(a.desc)}</td>
      <td>${links}</td>
    </tr>`;
  }).join('');

  const body = document.getElementById('draftBody');
  body.innerHTML = `
    <div class="draft-section">
      <h4>Información del proveedor</h4>
      <div class="info-grid">
        <div><span>Cliente:</span> <strong>${escapeHtml(m.clientName)}</strong></div>
        <div><span>Proveedor:</span> <strong>${escapeHtml(m.provider || '—')}</strong></div>
        <div><span>Código de proyecto:</span> <strong>${escapeHtml(m.projectCode || '—')}</strong></div>
        <div><span>Período:</span> <strong>${escapeHtml(m.period)}</strong></div>
        <div><span>Rol:</span> <strong contenteditable="true" id="dfRol">Consultoría</strong></div>
        <div><span>Tipo de servicio:</span> <strong contenteditable="true" id="dfServicio">Desarrollo y acompañamiento</strong></div>
      </div>
    </div>

    <div class="draft-section">
      <h4>Hitos del período</h4>
      <textarea class="editable-area" id="dfHitos" placeholder="Sprints y semanas trabajadas, hitos alcanzados…">${escapeHtml(defaultHitos())}</textarea>
    </div>

    <div class="draft-section">
      <h4>Actividades del período</h4>
      ${_draft.activities.length ? `
      <table class="draft-table">
        <thead><tr><th style="width:56px">ID</th><th style="width:70px">Semana</th><th>Actividad / Entregable / Producto</th><th style="width:180px">Evidencia</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p class="muted" style="margin-top:8px">Puedes editar cualquier descripción haciendo clic sobre ella.</p>` :
      '<p class="muted">No hay actividades para este período. Puedes cerrar y elegir otro mes o revisar el color asignado.</p>'}
    </div>

    <div class="draft-section">
      <h4>Anexo — Plan de trabajo próximo mes</h4>
      <textarea class="editable-area" id="dfPlan" placeholder="Actividades planificadas para el próximo período…"></textarea>
    </div>

    <div class="draft-section">
      <h4>Firmas</h4>
      <div class="info-grid">
        <div><span>Proveedor:</span> <strong>${escapeHtml(m.provider || '—')}</strong></div>
        <div><span>Líder de Proyecto:</span> <strong>${escapeHtml(m.leader || '—')}</strong></div>
        <div><span>Product Owner:</span> <strong>${escapeHtml(m.po || '—')}</strong></div>
        <div><span>Project Manager:</span> <strong>${escapeHtml(m.pm || '—')}</strong></div>
        <div><span>Sponsor:</span> <strong>${escapeHtml(m.sponsor || '—')}</strong></div>
      </div>
    </div>`;
}

function defaultHitos() {
  if (!_draft.weeks.length) return '';
  return _draft.weeks.map(w => `${w.label}: ${w.activities.length} actividad(es).`).join('\n');
}

// Lee el estado editado desde el DOM antes de exportar
function collectDraft() {
  if (!_draft) return null;
  document.querySelectorAll('#draftBody [data-act-id]').forEach(td => {
    const a = _draft.activities.find(x => x.id === td.dataset.actId);
    if (a) a.desc = td.textContent.trim();
  });
  const val = (id) => { const el = document.getElementById(id); return el ? (el.value != null ? el.value : el.textContent).trim() : ''; };
  _draft.extra = {
    rol: val('dfRol'),
    servicio: val('dfServicio'),
    hitos: val('dfHitos'),
    plan: val('dfPlan'),
  };
  return _draft;
}
