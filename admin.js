/* ============================================================
   admin.js — Panel de Administración: clientes y proyectos
   ============================================================ */

let _editClientId = null;   // null = nuevo
let _editProjectCtx = null; // { clientId, projectId|null }
let _pickedColor = '1';

/* ---------- Render de la lista ---------- */
function renderAdmin() {
  const clients = loadClients();
  const list = document.getElementById('clientsList');
  const empty = document.getElementById('adminEmpty');
  list.innerHTML = '';
  if (!clients.length) { empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');

  clients.forEach(cli => {
    const card = document.createElement('div');
    card.className = 'client-card';
    const projectsHtml = (cli.projects || []).map(p => {
      const c = colorById(p.colorId);
      const roles = [p.provider && ('Proveedor: ' + p.provider), p.leader && ('Líder: ' + p.leader), p.po && ('PO: ' + p.po)]
        .filter(Boolean).join(' · ');
      return `
        <div class="project-row">
          <div class="pr-color" style="background:${c ? c.hex : '#ccc'}" title="${c ? escapeHtml(c.name) : ''}"></div>
          <div class="pr-main">
            <div class="pr-name">${escapeHtml(p.name)} ${p.active ? '' : '<span class="tag-inactive">inactivo</span>'}</div>
            <div class="pr-code">${escapeHtml(p.code || '')}</div>
            ${roles ? `<div class="pr-roles">${escapeHtml(roles)}</div>` : ''}
          </div>
          <button class="btn-icon" data-edit-project="${cli.id}|${p.id}" title="Editar">✎</button>
          <button class="btn-icon" data-del-project="${cli.id}|${p.id}" title="Eliminar">🗑</button>
        </div>`;
    }).join('');

    card.innerHTML = `
      <div class="client-head">
        <div class="client-title">
          <span class="dot ${cli.active ? 'on' : 'off'}"></span>
          <h3>${escapeHtml(cli.name)}</h3>
          ${cli.active ? '' : '<span class="tag-inactive">inactivo</span>'}
        </div>
        <div class="client-actions">
          <button class="btn btn-outline" data-add-project="${cli.id}">+ Proyecto</button>
          <button class="btn-icon" data-edit-client="${cli.id}" title="Editar">✎</button>
          <button class="btn-icon" data-del-client="${cli.id}" title="Eliminar">🗑</button>
        </div>
      </div>
      <div class="projects-inner">
        ${projectsHtml || '<p class="muted" style="padding:10px 0">Sin proyectos todavía.</p>'}
      </div>`;
    list.appendChild(card);
  });

  // Enlaces de eventos
  list.querySelectorAll('[data-add-project]').forEach(b => b.onclick = () => openProjectModal(b.dataset.addProject, null));
  list.querySelectorAll('[data-edit-project]').forEach(b => b.onclick = () => { const [c,p] = b.dataset.editProject.split('|'); openProjectModal(c, p); });
  list.querySelectorAll('[data-del-project]').forEach(b => b.onclick = () => { const [c,p] = b.dataset.delProject.split('|'); deleteProject(c, p); });
  list.querySelectorAll('[data-edit-client]').forEach(b => b.onclick = () => openClientModal(b.dataset.editClient));
  list.querySelectorAll('[data-del-client]').forEach(b => b.onclick = () => deleteClient(b.dataset.delClient));
}

/* ---------- Cliente ---------- */
function openClientModal(clientId) {
  _editClientId = clientId || null;
  const cli = clientId ? loadClients().find(c => c.id === clientId) : null;
  document.getElementById('clientModalTitle').textContent = cli ? 'Editar cliente' : 'Nuevo cliente';
  document.getElementById('cliName').value = cli ? cli.name : '';
  document.getElementById('cliActive').checked = cli ? !!cli.active : true;
  showModal('clientModal');
}
function saveClient() {
  const name = document.getElementById('cliName').value.trim();
  const active = document.getElementById('cliActive').checked;
  if (!name) { toast('Escribe el nombre del cliente.', 'err'); return; }
  const clients = loadClients();
  if (_editClientId) {
    const c = clients.find(x => x.id === _editClientId);
    if (c) { c.name = name; c.active = active; }
  } else {
    clients.push({ id: uid(), name, active, projects: [] });
  }
  saveClients(clients);
  hideModal('clientModal');
  renderAdmin();
  refreshInformesView();
  toast('Cliente guardado.', 'ok');
}
function deleteClient(clientId) {
  if (!confirm('¿Eliminar este cliente y todos sus proyectos?')) return;
  saveClients(loadClients().filter(c => c.id !== clientId));
  renderAdmin();
  refreshInformesView();
  toast('Cliente eliminado.');
}

/* ---------- Proyecto ---------- */
function buildColorPicker() {
  const wrap = document.getElementById('colorPicker');
  wrap.innerHTML = '';
  GCAL_COLORS.forEach(c => {
    const sw = document.createElement('div');
    sw.className = 'color-swatch' + (c.id === _pickedColor ? ' selected' : '');
    sw.style.background = c.hex;
    sw.title = c.name;
    sw.onclick = () => { _pickedColor = c.id; buildColorPicker(); };
    wrap.appendChild(sw);
  });
}
function openProjectModal(clientId, projectId) {
  _editProjectCtx = { clientId, projectId: projectId || null };
  const cli = loadClients().find(c => c.id === clientId);
  const p = projectId && cli ? cli.projects.find(x => x.id === projectId) : null;
  document.getElementById('projectModalTitle').textContent = p ? 'Editar proyecto' : 'Nuevo proyecto';
  document.getElementById('prjName').value = p ? p.name : '';
  document.getElementById('prjCode').value = p ? (p.code || '') : '';
  document.getElementById('prjActive').checked = p ? !!p.active : true;
  document.getElementById('prjProvider').value = p ? (p.provider || '') : '';
  document.getElementById('prjLeader').value = p ? (p.leader || '') : '';
  document.getElementById('prjSponsor').value = p ? (p.sponsor || '') : '';
  document.getElementById('prjPM').value = p ? (p.pm || '') : '';
  document.getElementById('prjPO').value = p ? (p.po || '') : '';
  _pickedColor = p ? String(p.colorId || '1') : '1';
  buildColorPicker();
  showModal('projectModal');
}
function saveProject() {
  const name = document.getElementById('prjName').value.trim();
  const code = document.getElementById('prjCode').value.trim();
  if (!name) { toast('Escribe el nombre del proyecto.', 'err'); return; }
  const data = {
    name, code, colorId: _pickedColor,
    active: document.getElementById('prjActive').checked,
    provider: document.getElementById('prjProvider').value.trim(),
    leader: document.getElementById('prjLeader').value.trim(),
    sponsor: document.getElementById('prjSponsor').value.trim(),
    pm: document.getElementById('prjPM').value.trim(),
    po: document.getElementById('prjPO').value.trim(),
  };
  const clients = loadClients();
  const cli = clients.find(c => c.id === _editProjectCtx.clientId);
  if (!cli) return;
  if (_editProjectCtx.projectId) {
    const p = cli.projects.find(x => x.id === _editProjectCtx.projectId);
    if (p) Object.assign(p, data);
  } else {
    cli.projects.push({ id: uid(), ...data });
  }
  saveClients(clients);
  hideModal('projectModal');
  renderAdmin();
  refreshInformesView();
  toast('Proyecto guardado.', 'ok');
}
function deleteProject(clientId, projectId) {
  if (!confirm('¿Eliminar este proyecto?')) return;
  const clients = loadClients();
  const cli = clients.find(c => c.id === clientId);
  if (cli) { cli.projects = cli.projects.filter(p => p.id !== projectId); saveClients(clients); }
  renderAdmin();
  refreshInformesView();
  toast('Proyecto eliminado.');
}
