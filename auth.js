/* ============================================================
   auth.js — Autenticación con Google Identity Services (navegador)
   ============================================================ */

let _tokenClient = null;

function initTokenClient() {
  if (_tokenClient) return _tokenClient;
  if (!window.google || !google.accounts || !google.accounts.oauth2) return null;
  _tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: GOOGLE_CLIENT_ID,
    scope: GOOGLE_SCOPES,
    callback: () => {}, // se reemplaza en cada solicitud
  });
  return _tokenClient;
}

// Solicita el token de acceso mostrando el popup de Google
function connectGoogle() {
  const client = initTokenClient();
  if (!client) {
    toast('No se pudo cargar Google. Revisa tu conexión e intenta de nuevo.', 'err');
    return;
  }
  const hint = document.getElementById('connHint');
  hint.textContent = 'Abriendo ventana de Google…';

  client.callback = async (resp) => {
    if (resp && resp.error) {
      hint.textContent = '';
      toast('Autorización cancelada o rechazada.', 'err');
      return;
    }
    const expiresIn = (resp.expires_in ? Number(resp.expires_in) : 3600) * 1000;
    saveToken({ access_token: resp.access_token, expires_at: Date.now() + expiresIn });
    hint.textContent = 'Obteniendo tu perfil…';
    await fetchUserProfile();
    renderConnState();
    refreshInformesView();
    toast('Google Calendar conectado correctamente.', 'ok');
    hint.textContent = '';
  };

  // prompt: '' reutiliza consentimiento previo cuando existe
  client.requestAccessToken({ prompt: tokenValid() ? '' : 'consent' });
}

async function fetchUserProfile() {
  const t = loadToken();
  if (!t) return;
  try {
    const r = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: 'Bearer ' + t.access_token },
    });
    if (r.ok) {
      const u = await r.json();
      saveUser({ name: u.name || u.email, email: u.email || '', picture: u.picture || '' });
    }
  } catch { /* perfil no crítico */ }
}

function disconnectGoogle() {
  const t = loadToken();
  if (t && window.google && google.accounts && google.accounts.oauth2) {
    try { google.accounts.oauth2.revoke(t.access_token, () => {}); } catch {}
  }
  saveToken(null);
  saveUser(null);
  renderConnState();
  refreshInformesView();
  toast('Se cerró la conexión con Google Calendar.');
}

// Devuelve un token válido o lanza error pidiendo reconectar
function requireToken() {
  if (tokenValid()) return loadToken().access_token;
  throw new Error('SESSION_EXPIRED');
}

function renderConnState() {
  const connected = tokenValid();
  const user = loadUser();
  const box = document.getElementById('connectedBox');
  const btnConnect = document.getElementById('btnConnect');
  const btnDisc = document.getElementById('btnDisconnect');

  if (connected) {
    box.classList.remove('hidden');
    btnDisc.classList.remove('hidden');
    btnConnect.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg> Volver a conectar';
    document.getElementById('userName').textContent = user?.name || 'Cuenta de Google';
    document.getElementById('userEmail').textContent = user?.email || '';
    const pic = document.getElementById('userPic');
    if (user?.picture) { pic.src = user.picture; pic.style.display = 'block'; }
    else { pic.style.display = 'none'; }
  } else {
    box.classList.add('hidden');
    btnDisc.classList.add('hidden');
    btnConnect.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg> Conectar Google Calendar';
  }
}
