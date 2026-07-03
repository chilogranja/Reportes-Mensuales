/* ============================================================
   data.js — Configuración, colores GCal, almacenamiento y utilidades
   ============================================================ */

// Client ID de OAuth (Google Identity Services)
const GOOGLE_CLIENT_ID = '188086254907-um4ib620jlqspbkbirl70goaf16o6a9v.apps.googleusercontent.com';
const GOOGLE_SCOPES = 'https://www.googleapis.com/auth/calendar.readonly openid email profile';

// Los 11 colores oficiales de eventos de Google Calendar
const GCAL_COLORS = [
  { id: '1',  name: 'Lavanda',        hex: '#7986CB' },
  { id: '2',  name: 'Salvia',         hex: '#33B679' },
  { id: '3',  name: 'Uva',            hex: '#8E24AA' },
  { id: '4',  name: 'Flamenco',       hex: '#E67C73' },
  { id: '5',  name: 'Plátano',        hex: '#F6BF26' },
  { id: '6',  name: 'Mandarina',      hex: '#F4511E' },
  { id: '7',  name: 'Pavo real',      hex: '#039BE5' },
  { id: '8',  name: 'Grafito',        hex: '#616161' },
  { id: '9',  name: 'Arándano',       hex: '#3F51B5' },
  { id: '10', name: 'Albahaca',       hex: '#0B8043' },
  { id: '11', name: 'Tomate',         hex: '#D50000' },
];
function colorById(id) { return GCAL_COLORS.find(c => c.id === String(id)) || null; }
function colorHex(id) { const c = colorById(id); return c ? c.hex : '#4F46E5'; }

const MONTHS_ES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

/* ---------- Almacenamiento (localStorage) ---------- */
const STORE_KEYS = {
  clients: 'gim_clients',
  token: 'gim_token',
  user: 'gim_user',
};

function loadClients() {
  try { return JSON.parse(localStorage.getItem(STORE_KEYS.clients)) || []; }
  catch { return []; }
}
function saveClients(clients) {
  localStorage.setItem(STORE_KEYS.clients, JSON.stringify(clients));
}

function loadToken() {
  try { return JSON.parse(localStorage.getItem(STORE_KEYS.token)); }
  catch { return null; }
}
function saveToken(tok) {
  if (tok) localStorage.setItem(STORE_KEYS.token, JSON.stringify(tok));
  else localStorage.removeItem(STORE_KEYS.token);
}
function tokenValid() {
  const t = loadToken();
  return !!(t && t.access_token && t.expires_at && Date.now() < t.expires_at - 30000);
}

function loadUser() {
  try { return JSON.parse(localStorage.getItem(STORE_KEYS.user)); }
  catch { return null; }
}
function saveUser(u) {
  if (u) localStorage.setItem(STORE_KEYS.user, JSON.stringify(u));
  else localStorage.removeItem(STORE_KEYS.user);
}

/* ---------- Utilidades ---------- */
function uid() { return 'id_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }

function toast(msg, type) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast ' + (type || '');
  el.classList.remove('hidden');
  clearTimeout(window.__toastT);
  window.__toastT = setTimeout(() => el.classList.add('hidden'), 3200);
}

function escapeHtml(s) {
  return (s == null ? '' : String(s))
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Semilla de ejemplo la primera vez (opcional, ayuda a probar)
function seedIfEmpty() {
  if (loadClients().length) return;
  const clients = [{
    id: uid(), name: 'Veris', active: true,
    projects: [
      { id: uid(), name: 'Virtuales', code: '2024-040', colorId: '10', active: true, provider: 'Boldding', leader: '', sponsor: '', pm: '', po: '' },
      { id: uid(), name: 'Omnicanalidad', code: '2025-010', colorId: '3', active: true, provider: 'Boldding', leader: '', sponsor: '', pm: '', po: '' },
      { id: uid(), name: 'Veris Connect', code: '2026-001', colorId: '4', active: true, provider: 'Boldding', leader: '', sponsor: '', pm: '', po: '' },
    ],
  }];
  saveClients(clients);
}
