import ticketIcon from 'lucide/icons/ticket.svg?raw';
import lockIcon from 'lucide/icons/lock-keyhole.svg?raw';
import arrowIcon from 'lucide/icons/arrow-right.svg?raw';
import fileIcon from 'lucide/icons/file-text.svg?raw';
import checkIcon from 'lucide/icons/check.svg?raw';
import mailIcon from 'lucide/icons/mail.svg?raw';
import searchIcon from 'lucide/icons/search.svg?raw';
import closeIcon from 'lucide/icons/x.svg?raw';
import copyIcon from 'lucide/icons/copy.svg?raw';
import inboxIcon from 'lucide/icons/inbox.svg?raw';
import { available, localMode, observeUser, submitTicket, login, logout, hasAdminAccess, watchTickets, saveStatus } from './firebase.js';
import './style.css';

const statuses = { new: 'Nuevo', in_progress: 'En curso', resolved: 'Resuelto' };
const statusOptions = Object.entries(statuses).map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
const app = document.querySelector('#app');

app.innerHTML = `
  <header class="topbar">
    <div class="shell header-content">
      <a class="brand" href="#solicitud"><span class="brand-icon">${ticketIcon}</span>Mesa de ayuda</a>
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
        <p>Cuéntanos qué necesitas y te contactaremos por correo.</p>
      </div>
      <div class="request-layout">
        <div class="card">
          <form id="request-form">
            <div class="card-heading">
              <span class="icon-tile">${fileIcon}</span>
              <h2>Datos de tu solicitud</h2>
            </div>
            <div class="fields">
              <div class="field">
                <label for="name">Nombre completo</label>
                <input id="name" name="name" autocomplete="name" placeholder="Ej. Ana Pérez" required minlength="2" maxlength="100">
              </div>
              <div class="field">
                <label for="email">Correo de contacto</label>
                <input id="email" type="email" name="email" autocomplete="email" placeholder="nombre@empresa.com" required pattern="[^@]+@[^@]+[.][^@]+" maxlength="254">
              </div>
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
            <div class="guide-row">
              <span class="guide-icon">${mailIcon}</span>
              <div><h3>Revisamos tu solicitud</h3><p>Te contactaremos por el correo que indiques.</p></div>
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

description.addEventListener('input', updateCount);
requestForm.addEventListener('input', event => event.target.setCustomValidity(''));
requestForm.addEventListener('submit', async event => {
  event.preventDefault();
  const details = Object.fromEntries(new FormData(requestForm));
  const minimums = { name: 2, email: 3, subject: 3, description: 10 };
  for (const key of Object.keys(details)) {
    details[key] = details[key].trim();
    if (details[key].length < minimums[key]) {
      requestForm.elements[key].setCustomValidity(`Escribe al menos ${minimums[key]} caracteres.`);
      requestForm.elements[key].reportValidity();
      return;
    }
  }

  const button = find('submit-ticket');
  setBusy(button, true, 'Enviando…', arrowIcon);
  showMessage('request-message', '');
  const waiting = setTimeout(() => showMessage('request-message', 'Esperando confirmación de Firebase…'), 5000);
  try {
    const id = await submitTicket(details);
    find('ticket-code').textContent = ticketCode(id);
    requestForm.reset();
    updateCount();
    requestForm.hidden = true;
    find('confirmation').hidden = false;
    find('confirmation-title').focus();
  } catch (error) {
    showMessage('request-message', errorText(error, 'No se pudo guardar tu solicitud. Vuelve a intentar.'), true);
  } finally {
    clearTimeout(waiting);
    setBusy(button, false, 'Enviar solicitud', arrowIcon);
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
  find('name').focus();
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
    && [ticketCode(ticket.id), ticket.subject, ticket.name, ticket.email].some(value => value.toLocaleLowerCase('es').includes(term)));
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
  find('detail-email').textContent = ticket.email;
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

async function renderPanel() {
  const revision = ++panelRevision;
  stopWatching?.();
  stopWatching = undefined;
  tickets = [];
  find('ticket-list').replaceChildren();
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
  renderPanel();
  if (focus) find(panel ? 'panel-title' : 'request-title').focus();
}

if (localMode) showMessage('mode-indicator', 'Modo local · Firebase Emulator');
if (!available) {
  find('submit-ticket').disabled = true;
  showMessage('request-message', 'Configura Firebase para habilitar el envío de solicitudes.', true);
}
window.addEventListener('hashchange', () => route(true));
observeUser(user => {
  currentUser = user;
  if (panel) renderPanel();
});
route();
