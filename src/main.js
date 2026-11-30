import ticketIcon from 'lucide/icons/ticket.svg?raw';
import lockIcon from 'lucide/icons/lock-keyhole.svg?raw';
import arrowIcon from 'lucide/icons/arrow-right.svg?raw';
import fileIcon from 'lucide/icons/file-text.svg?raw';
import checkIcon from 'lucide/icons/check.svg?raw';
import searchIcon from 'lucide/icons/search.svg?raw';
import closeIcon from 'lucide/icons/x.svg?raw';
import copyIcon from 'lucide/icons/copy.svg?raw';
import inboxIcon from 'lucide/icons/inbox.svg?raw';
import { available, localMode, observeUser, loadRequester, submitTicket, login, logout, hasAdminAccess, getRequesterLinks, watchTickets, saveStatus } from './firebase.js';
import './style.css';

const statuses = { new: 'Nuevo', in_progress: 'En curso', resolved: 'Resuelto' };
const statusOptions = Object.entries(statuses).map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
const app = document.querySelector('#app');

app.innerHTML = `
  <header class="topbar">
    <div class="shell header-content">
      <a class="brand" id="brand-link" href="#solicitud"><span class="brand-icon">${ticketIcon}</span>Mesa de ayuda</a>
      <nav aria-label="Navegación principal">
        <a class="nav-link" id="request-link" href="#solicitud">Nueva solicitud</a>
        <a class="nav-link" id="panel-link" href="#panel">${lockIcon} <span>Panel<span class="nav-extra"> privado</span></span></a>
      </nav>
    </div>
  </header>
  <main class="shell">
    <section id="request-view" aria-labelledby="request-title">
      <div class="intro">
        <h1 id="request-title" tabindex="-1">Nueva solicitud</h1>
        <p>Envía una solicitud a la mesa de ayuda.</p>
      </div>
      <div class="request-layout">
        <div class="card">
          <section id="invite-info">
            <div class="card-heading invite-heading">
              <span class="icon-tile">${lockIcon}</span>
              <h2>Acceso por invitación</h2>
            </div>
            <p id="invite-message" role="status">Abre tu enlace personal para enviar una solicitud.</p>
            <button type="button" class="secondary invite-retry" id="invite-retry" hidden>Volver a intentar</button>
          </section>
          <form id="request-form" hidden>
            <div class="card-heading">
              <span class="icon-tile">${fileIcon}</span>
              <h2>Datos de tu solicitud</h2>
            </div>
            <p class="requester"><span>Solicitante</span><strong id="requester-name"></strong></p>
            <div class="fields">
              <div class="field wide">
                <label for="subject">Asunto</label>
                <input id="subject" name="subject" placeholder="Ej. Necesito acceso a una carpeta" required minlength="3" maxlength="120">
              </div>
              <div class="field wide">
                <label for="description">Descripción</label>
                <textarea id="description" name="description" rows="4" placeholder="Describe qué necesitas y comparte los detalles que nos ayuden a entender tu solicitud." aria-describedby="description-count" required minlength="10" maxlength="3000"></textarea>
                <div class="field-note" id="description-count">0 / 3000</div>
              </div>
            </div>
            <p class="message" id="request-message" role="status" hidden></p>
            <div class="form-end"><button class="primary" id="submit-ticket">Enviar solicitud ${arrowIcon}</button></div>
          </form>
          <section id="confirmation" hidden>
            <span class="icon-tile success-icon">${checkIcon}</span>
            <h2 tabindex="-1" id="confirmation-title">Solicitud enviada</h2>
            <p>Guarda este código para identificar tu solicitud.</p>
            <div class="reference">
              <code id="ticket-code"></code>
              <button class="secondary" type="button" id="copy-code">${copyIcon} Copiar</button>
            </div>
            <p id="copy-message" role="status"></p>
            <button class="primary" type="button" id="another-ticket">Enviar otra solicitud ${arrowIcon}</button>
          </section>
        </div>
        <aside class="guide" aria-labelledby="guide-title">
          <div class="guide-art" aria-hidden="true">
            <div class="orbit orbit-outer"></div><div class="orbit orbit-inner"></div>
            <div class="stub stub-back"></div>
            <div class="stub stub-front"><span>${ticketIcon}</span><i></i></div>
          </div>
          <div class="guide-content">
            <h2 id="guide-title">¿Qué pasa después?</h2>
            <div class="guide-row">
              <span class="guide-icon">${checkIcon}</span>
              <div><h3>Recibes un código</h3><p>Guárdalo para hacer referencia a tu solicitud.</p></div>
            </div>
          </div>
        </aside>
      </div>
    </section>
    <section id="panel-view" aria-labelledby="panel-title" hidden>
      <div class="intro panel-intro">
        <div><h1 id="panel-title" tabindex="-1">Panel de solicitudes</h1><p>Revisa los tickets y actualiza su estado.</p></div>
        <button class="secondary" type="button" id="sign-out" hidden>Cerrar sesión</button>
      </div>
      <p id="panel-message" class="message" role="status" hidden></p>
      <form class="card login-card" id="login-form" hidden>
        <div class="card-heading"><span class="icon-tile">${lockIcon}</span><h2>Acceso privado</h2></div>
        <div class="fields">
          <div class="field wide"><label for="admin-email">Correo</label><input id="admin-email" name="email" type="email" autocomplete="username" required></div>
          <div class="field wide"><label for="admin-password">Contraseña</label><input id="admin-password" name="password" type="password" autocomplete="current-password" required></div>
        </div>
        <div class="form-end"><button class="primary" id="sign-in">Ingresar ${arrowIcon}</button></div>
      </form>
      <div id="inbox" hidden>
        <details class="card access-links" id="access-links">
          <summary>Enlaces de acceso</summary>
          <p>Comparte cada enlace solo con la persona asignada.</p>
          <p id="links-message" role="status"></p>
          <ul id="links-list"></ul>
        </details>
        <div class="inbox-tools">
          <div class="filters" aria-label="Filtrar por estado" role="group">
            <button type="button" data-filter="all" aria-pressed="true">Todos <span>0</span></button>
            ${Object.entries(statuses).map(([value, label]) => `<button type="button" data-filter="${value}" aria-pressed="false">${label} <span>0</span></button>`).join('')}
          </div>
          <label class="search">${searchIcon}<input id="ticket-search" type="search" aria-label="Buscar tickets" placeholder="Buscar tickets"></label>
        </div>
        <div class="card inbox-card">
          <div id="empty-inbox" class="empty" role="status">${inboxIcon}<p>Cargando solicitudes…</p></div>
          <table id="ticket-table" hidden>
            <thead><tr><th scope="col">Solicitud</th><th scope="col">Solicitante</th><th scope="col">Recibida</th><th scope="col">Estado</th></tr></thead>
            <tbody id="ticket-list"></tbody>
          </table>
        </div>
      </div>
    </section>
    <footer><span>Mesa de ayuda</span><span id="mode-indicator" hidden></span></footer>
  </main>
  <dialog id="ticket-detail" aria-labelledby="detail-subject">
    <div class="detail-head"><code id="detail-code"></code><button class="icon-button" type="button" id="close-detail" aria-label="Cerrar detalle">${closeIcon}</button></div>
    <h2 id="detail-subject"></h2>
    <p class="detail-meta"><span id="detail-name"></span> <span id="detail-email"></span></p>
    <p class="detail-description" id="detail-description"></p>
    <form id="status-form">
      <div class="field"><label for="detail-status">Estado</label><select id="detail-status">${statusOptions}</select></div>
      <p id="detail-message" class="message" role="status" hidden></p>
      <div class="form-end"><button class="primary" id="save-status">Guardar estado ${checkIcon}</button></div>
    </form>
  </dialog>
`;

const find = id => document.getElementById(id);
const requestForm = find('request-form');
const loginForm = find('login-form');
const detail = find('ticket-detail');
const description = find('description');
const search = find('ticket-search');
const filterButtons = [...document.querySelectorAll('[data-filter]')];
const dateFormat = new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium' });
const ticketCode = id => `TK-${id}`;
let panel = false;
let currentUser;
let stopWatching;
let panelRevision = 0;
let tickets = [];
let filter = 'all';
let activeTicket;
let requestToken;
let requestRevision = 0;
let requester;

function showMessage(id, text, error = false) {
  const message = find(id);
  message.textContent = text;
  message.hidden = !text;
  message.classList.toggle('error', error);
}

function setBusy(button, busy, label, icon) {
  button.disabled = busy;
  button.innerHTML = busy ? label : `${label} ${icon}`;
}

function errorText(error, fallback) {
  const messages = {
    'auth/invalid-credential': 'Revisa el correo y la contraseña e inténtalo de nuevo.',
    'auth/invalid-login-credentials': 'Revisa el correo y la contraseña e inténtalo de nuevo.',
    'auth/too-many-requests': 'Hay demasiados intentos. Espera un momento y vuelve a intentar.',
    'auth/network-request-failed': 'Revisa tu conexión y vuelve a intentar.',
    'auth/operation-not-allowed': 'Este método de acceso debe habilitarse en Firebase Authentication.',
    'permission-denied': 'Firebase rechazó esta acción. Revisa los permisos de acceso.',
    unavailable: 'Firebase no está disponible. Revisa tu conexión y vuelve a intentar.',
  };
  return messages[error.code] || fallback;
}

function updateCount() {
  find('description-count').textContent = `${description.value.length} / 3000`;
}

async function renderRequest(token, retry = false) {
  if (!retry && token === requestToken) return;
  requestToken = token;
  const revision = ++requestRevision;
  requester = undefined;
  const requestHref = token ? `#solicitud=${token}` : '#solicitud';
  find('request-link').href = requestHref;
  find('brand-link').href = requestHref;
  find('invite-retry').hidden = true;
  find('invite-info').hidden = false;
  find('confirmation').hidden = true;
  find('copy-message').textContent = '';
  requestForm.reset();
  for (const input of [find('subject'), description]) input.setCustomValidity('');
  updateCount();
  requestForm.hidden = true;
  setBusy(find('submit-ticket'), false, 'Enviar solicitud', arrowIcon);
  showMessage('request-message', '');

  const message = find('invite-message');
  if (!token) {
    message.textContent = 'Abre tu enlace personal para enviar una solicitud.';
    return;
  }
  if (!available) {
    message.textContent = 'El formulario aún no está conectado a Firebase.';
    return;
  }
  message.textContent = 'Comprobando tu enlace…';
  try {
    const name = await loadRequester(token);
    if (revision !== requestRevision) return;
    if (!name) {
      message.textContent = 'El enlace no está activo. Pide uno nuevo a la mesa de ayuda.';
      return;
    }
    requester = { token, name };
    find('requester-name').textContent = name;
    find('invite-info').hidden = true;
    requestForm.hidden = false;
  } catch (error) {
    if (revision !== requestRevision) return;
    if (error.code === 'permission-denied') {
      message.textContent = 'El enlace no está activo. Pide uno nuevo a la mesa de ayuda.';
    } else {
      message.textContent = 'No pudimos comprobar el enlace. Revisa tu conexión y vuelve a intentar.';
      find('invite-retry').hidden = false;
    }
  }
}

find('invite-retry').addEventListener('click', () => renderRequest(requestToken, true));
description.addEventListener('input', updateCount);
requestForm.addEventListener('input', event => event.target.setCustomValidity(''));
requestForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = find('submit-ticket');
  if (!requester || button.disabled) return;
  const revision = requestRevision;
  const details = Object.fromEntries(new FormData(requestForm));
  const minimums = { subject: 3, description: 10 };
  for (const key of Object.keys(details)) {
    details[key] = details[key].trim();
    if (details[key].length < minimums[key]) {
      requestForm.elements[key].setCustomValidity(`Escribe al menos ${minimums[key]} caracteres.`);
      requestForm.elements[key].reportValidity();
      return;
    }
  }

  setBusy(button, true, 'Enviando…', arrowIcon);
  showMessage('request-message', '');
  const waiting = setTimeout(() => {
    if (revision === requestRevision) showMessage('request-message', 'Esperando confirmación de Firebase…');
  }, 5000);
  try {
    const id = await submitTicket(details, requester);
    if (revision !== requestRevision) return;
    find('ticket-code').textContent = ticketCode(id);
    requestForm.reset();
    updateCount();
    requestForm.hidden = true;
    find('confirmation').hidden = false;
    if (!panel) find('confirmation-title').focus();
  } catch (error) {
    if (revision !== requestRevision) return;
    const message = error.code === 'permission-denied'
      ? 'No pudimos enviar la solicitud con este enlace. Comprueba que siga activo.'
      : errorText(error, 'No se pudo guardar tu solicitud. Vuelve a intentar.');
    showMessage('request-message', message, true);
  } finally {
    clearTimeout(waiting);
    if (revision === requestRevision) setBusy(button, false, 'Enviar solicitud', arrowIcon);
  }
});

find('copy-code').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(find('ticket-code').textContent);
    find('copy-message').textContent = 'Código copiado.';
  } catch {
    find('copy-message').textContent = 'Selecciona el código para copiarlo.';
  }
});

find('another-ticket').addEventListener('click', () => {
  find('confirmation').hidden = true;
  find('copy-message').textContent = '';
  showMessage('request-message', '');
  requestForm.hidden = false;
  find('subject').focus();
});

function renderTickets() {
  const term = search.value.trim().toLocaleLowerCase('es');
  const counts = { all: tickets.length, new: 0, in_progress: 0, resolved: 0 };
  for (const ticket of tickets) counts[ticket.status]++;
  for (const button of filterButtons) {
    button.setAttribute('aria-pressed', button.dataset.filter === filter);
    button.querySelector('span').textContent = counts[button.dataset.filter];
  }
  const visible = tickets.filter(ticket => (filter === 'all' || ticket.status === filter)
    && [ticketCode(ticket.id), ticket.subject, ticket.name, ticket.email ?? ''].some(value => value.toLocaleLowerCase('es').includes(term)));
  const list = find('ticket-list');
  list.replaceChildren();
  for (const ticket of visible) {
    const row = list.insertRow();
    const open = document.createElement('button');
    open.className = 'ticket-button';
    open.type = 'button';
    open.textContent = ticket.subject;
    open.addEventListener('click', () => openTicket(ticket));
    row.insertCell().append(open);
    row.insertCell().textContent = ticket.name;
    row.insertCell().textContent = ticket.createdAt ? dateFormat.format(ticket.createdAt.toDate()) : '—';
    const badge = document.createElement('span');
    badge.className = `badge badge-${ticket.status}`;
    badge.textContent = statuses[ticket.status];
    row.insertCell().append(badge);
  }
  find('ticket-table').hidden = visible.length === 0;
  find('empty-inbox').hidden = visible.length > 0;
  find('empty-inbox').querySelector('p').textContent = tickets.length
    ? 'No hay solicitudes que coincidan con la búsqueda o el filtro.'
    : 'Las solicitudes aparecerán aquí cuando alguien envíe un ticket.';
}

function openTicket(ticket) {
  activeTicket = ticket.id;
  find('detail-code').textContent = ticketCode(ticket.id);
  find('detail-subject').textContent = ticket.subject;
  find('detail-name').textContent = ticket.name;
  find('detail-email').textContent = ticket.email ?? '';
  find('detail-description').textContent = ticket.description;
  find('detail-status').value = ticket.status;
  showMessage('detail-message', '');
  detail.showModal();
}

find('close-detail').addEventListener('click', () => detail.close());
find('status-form').addEventListener('submit', async event => {
  event.preventDefault();
  const id = activeTicket;
  const button = find('save-status');
  setBusy(button, true, 'Guardando…', checkIcon);
  showMessage('detail-message', '');
  try {
    await saveStatus(id, find('detail-status').value);
    if (detail.open && activeTicket === id) {
      detail.close();
      showMessage('panel-message', 'Estado guardado.');
    }
  } catch (error) {
    if (activeTicket === id) showMessage('detail-message', errorText(error, 'No se pudo actualizar el estado.'), true);
  } finally {
    setBusy(button, false, 'Guardar estado', checkIcon);
  }
});

for (const button of filterButtons) {
  button.addEventListener('click', () => {
    filter = button.dataset.filter;
    renderTickets();
  });
}
search.addEventListener('input', renderTickets);

const accessLinks = find('access-links');
accessLinks.addEventListener('toggle', async () => {
  if (!accessLinks.open) return;
  const revision = panelRevision;
  const list = find('links-list');
  list.replaceChildren();
  const message = find('links-message');
  message.textContent = 'Cargando enlaces…';
  try {
    const links = await getRequesterLinks();
    if (revision !== panelRevision || !accessLinks.open) return;
    const active = links.filter(link => link.active).sort((a, b) => a.name.localeCompare(b.name, 'es'));
    message.textContent = active.length ? '' : 'No hay enlaces activos.';
    for (const link of active) {
      const row = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = link.name;
      const copy = document.createElement('button');
      const url = new URL(location.href);
      url.hash = `solicitud=${link.token}`;
      copy.type = 'button';
      copy.className = 'secondary';
      copy.textContent = 'Copiar enlace';
      copy.setAttribute('aria-label', `Copiar enlace de ${link.name}`);
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(url.href);
          message.textContent = `Enlace de ${link.name} copiado.`;
        } catch {
          message.textContent = url.href;
        }
      });
      row.append(name, copy);
      list.append(row);
    }
  } catch {
    if (revision === panelRevision && accessLinks.open) {
      message.textContent = 'No pudimos cargar los enlaces. Cierra y vuelve a abrir esta sección.';
    }
  }
});

async function renderPanel() {
  const revision = ++panelRevision;
  stopWatching?.();
  stopWatching = undefined;
  tickets = [];
  find('ticket-list').replaceChildren();
  accessLinks.open = false;
  find('links-list').replaceChildren();
  find('links-message').textContent = '';
  if (detail.open) detail.close();
  loginForm.hidden = true;
  find('inbox').hidden = true;
  find('sign-out').hidden = true;
  showMessage('panel-message', '');
  if (!panel) return;
  if (!available) {
    showMessage('panel-message', 'Configura Firebase para habilitar el panel.', true);
    return;
  }
  if (currentUser === undefined) {
    showMessage('panel-message', 'Verificando sesión…');
    return;
  }
  if (!currentUser || currentUser.isAnonymous) {
    loginForm.hidden = false;
    return;
  }

  find('sign-out').hidden = false;
  showMessage('panel-message', 'Verificando permisos…');
  try {
    const allowed = await hasAdminAccess(currentUser);
    if (revision !== panelRevision) return;
    if (!allowed) {
      showMessage('panel-message', 'Tu cuenta necesita autorización para ver el panel.', true);
      return;
    }
    showMessage('panel-message', '');
    find('empty-inbox').hidden = false;
    find('empty-inbox').querySelector('p').textContent = 'Cargando solicitudes…';
    find('ticket-table').hidden = true;
    find('inbox').hidden = false;
    stopWatching = watchTickets(items => {
      tickets = items;
      renderTickets();
    }, error => {
      find('inbox').hidden = true;
      tickets = [];
      find('ticket-list').replaceChildren();
      showMessage('panel-message', errorText(error, 'No se pudieron cargar las solicitudes. Recarga el panel para reintentar.'), true);
    });
  } catch (error) {
    if (revision === panelRevision) showMessage('panel-message', errorText(error, 'No se pudo verificar el acceso.'), true);
  }
}

loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  const { email, password } = Object.fromEntries(new FormData(loginForm));
  const button = find('sign-in');
  setBusy(button, true, 'Ingresando…', arrowIcon);
  showMessage('panel-message', '');
  try {
    await login(email.trim(), password);
    loginForm.reset();
  } catch (error) {
    showMessage('panel-message', errorText(error, 'No se pudo iniciar sesión.'), true);
  } finally {
    setBusy(button, false, 'Ingresar', arrowIcon);
  }
});

find('sign-out').addEventListener('click', async () => {
  try {
    await logout();
  } catch (error) {
    showMessage('panel-message', errorText(error, 'No se pudo cerrar sesión.'), true);
  }
});

function route(focus = false) {
  panel = location.hash === '#panel';
  find('request-view').hidden = panel;
  find('panel-view').hidden = !panel;
  find('request-link').toggleAttribute('aria-current', !panel);
  find('panel-link').toggleAttribute('aria-current', panel);
  find(panel ? 'panel-link' : 'request-link').setAttribute('aria-current', 'page');
  document.title = panel ? 'Panel de solicitudes | Mesa de ayuda' : 'Mesa de ayuda';
  if (!panel) renderRequest(location.hash.match(/^#solicitud=([a-f0-9]{48})$/)?.[1] ?? null);
  renderPanel();
  if (focus) find(panel ? 'panel-title' : 'request-title').focus();
}

if (localMode) showMessage('mode-indicator', 'Modo local · Firebase Emulator');
window.addEventListener('hashchange', () => route(true));
observeUser(user => {
  currentUser = user;
  if (panel) renderPanel();
});
route();
