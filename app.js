/* ============================================================
   app.js — Orquestación: pestañas, modales y wiring de botones
   ============================================================ */

/* ---------- Modales ---------- */
function showModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('hidden');
}
function hideModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
}

/* ---------- Pestañas ---------- */
function switchTab(tab) {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + tab));
  if (tab === 'admin') renderAdmin();
  if (tab === 'informes') refreshInformesView();
  if (tab === 'conexion') renderConnState();
}

/* ---------- Inicialización ---------- */
document.addEventListener('DOMContentLoaded', () => {
  seedIfEmpty();
  initPeriodSelectors();
  renderConnState();
  renderAdmin();
  refreshInformesView();

  // Pestañas
  document.querySelectorAll('.tab').forEach(t => t.onclick = () => switchTab(t.dataset.tab));

  // Conexión
  document.getElementById('btnConnect').onclick = connectGoogle;
  document.getElementById('btnDisconnect').onclick = disconnectGoogle;

  // Administración
  document.getElementById('btnNewClient').onclick = () => openClientModal(null);
  document.getElementById('btnSaveClient').onclick = saveClient;
  document.getElementById('btnSaveProject').onclick = saveProject;

  // Exportación
  document.getElementById('btnExportWord').onclick = exportWord;
  document.getElementById('btnExportPdf').onclick = exportPdf;

  // Cierre de modales (botones con data-close)
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => hideModal(b.dataset.close));

  // Cerrar al hacer clic fuera del contenido
  document.querySelectorAll('.modal-overlay').forEach(ov => ov.addEventListener('click', (e) => {
    if (e.target === ov) ov.classList.add('hidden');
  }));

  // Cerrar con tecla Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => m.classList.add('hidden'));
  });

  // Recarga de período
  const selM = document.getElementById('selMonth');
  const selY = document.getElementById('selYear');
  if (selM) selM.onchange = () => {};
  if (selY) selY.onchange = () => {};
});
