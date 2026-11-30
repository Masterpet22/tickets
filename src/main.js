import ticketIcon from 'lucide/icons/ticket.svg?raw';
import lockIcon from 'lucide/icons/lock-keyhole.svg?raw';
import arrowIcon from 'lucide/icons/arrow-right.svg?raw';
import fileIcon from 'lucide/icons/file-text.svg?raw';
import checkIcon from 'lucide/icons/check.svg?raw';
import searchIcon from 'lucide/icons/search.svg?raw';
import closeIcon from 'lucide/icons/x.svg?raw';
import inboxIcon from 'lucide/icons/inbox.svg?raw';
import { available, localMode, observeUser, loadRequester, submitTicket, login, loginRequester, logout, hasAdminAccess, watchTickets, watchSeenTickets, markTicketSeen, saveStatus, editTicket, saveFeedback } from './firebase.js';
import { requesters } from './requesters.js';
import { initializeQuotes, quotesMarkup } from './quotes.js';
import { initializeInventory, inventoryMarkup } from './inventory.js';
import './style.css';

const statuses = { new: 'Nuevo', in_progress: 'En curso', resolved: 'Resuelto' };
const statusOptions = Object.entries(statuses).map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
const app = document.querySelector('#app');

function passwordField(id) {
  return `
    <div class="field wide">
      <label for="${id}">Contraseña</label>
      <div class="password-field">
        <input id="${id}" name="password" type="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" required>
        <button type="button" class="secondary password-toggle" aria-controls="${id}" aria-label="Mostrar contraseña">Mostrar</button>
      </div>
    </div>
  `;
}

const panelSections = {
  '#panel': { title: 'Panel de solicitudes', label: 'Solicitudes', description: 'Revisa los tickets y actualiza su estado.' },
  '#cotizaciones': { title: 'Cotizaciones de equipos', label: 'Cotizaciones', description: 'Registra los equipos que hacen falta y da seguimiento a cada solicitud.' },
  '#inventario': { title: 'Inventario', label: 'Inventario', description: 'Registra equipos y consulta dónde están o a quién se entregaron.' },
};

app.innerHTML = `
  <header class="topbar">
    <div class="shell header-content">
      <a class="brand" href="#solicitud"><span class="brand-icon">${ticketIcon}</span>Mesa de ayuda</a>
      <nav aria-label="Navegación principal">
        <a class="nav-link" id="request-link" href="#solicitud">Mis solicitudes</a>
        <a class="nav-link" id="panel-link" href="#panel">${lockIcon} <span>Panel<span class="nav-extra"> privado</span></span></a>
      </nav>
    </div>
  </header>
  <main class="shell">
    <section id="request-view" aria-labelledby="request-title">
      <div class="intro panel-intro">
        <div><h1 id="request-title" tabindex="-1">Mis solicitudes</h1><p id="request-intro">Selecciona tu nombre e ingresa tu contraseña.</p></div>
        <button class="secondary" type="button" id="request-sign-out" hidden>Cerrar sesión</button>
      </div>
      <p class="message" id="request-access-message" role="status" hidden></p>
      <div class="request-layout">
        <div class="card" id="request-card" hidden>
          <form id="request-login-form" hidden>
            <div class="card-heading">
              <span class="icon-tile">${lockIcon}</span>
              <h2>Inicia sesión</h2>
            </div>
            <div class="fields">
              <div class="field wide">
                <label for="request-account">Tu nombre</label>
                <select id="request-account" name="account" required>
                  <option value="">Selecciona tu nombre</option>
                  ${Object.entries(requesters).map(([id, name]) => `<option value="${id}">${name}</option>`).join('')}
                </select>
              </div>
              ${passwordField('request-password')}
            </div>
            <div class="form-end"><button class="primary" id="request-sign-in">Ingresar ${arrowIcon}</button></div>
          </form>
          <form id="request-form" hidden>
            <div class="card-heading">
              <span class="icon-tile">${fileIcon}</span>
              <h2>Nueva solicitud</h2>
            </div>
            <p class="requester"><span>Solicitante</span><strong id="requester-name"></strong></p>
            <div class="fields">
              <div class="field wide">
                <label for="subject">Asunto</label>
                <input id="subject" name="subject" placeholder="Ej. Necesito acceso a una carpeta" required minlength="4" maxlength="120">
              </div>
              <div class="field wide">
                <label for="description">Descripción</label>
                <textarea id="description" name="description" rows="4" placeholder="Describe qué necesitas y comparte los detalles que nos ayuden a entender tu solicitud." aria-describedby="description-count" required minlength="4" maxlength="3000"></textarea>
                <div class="field-note" id="description-count">0 / 3000</div>
              </div>
            </div>
            <p class="message" id="request-message" role="status" hidden></p>
            <div class="form-end"><button class="primary" id="submit-ticket">Enviar solicitud ${arrowIcon}</button></div>
          </form>
          <section id="confirmation" hidden>
            <span class="icon-tile success-icon">${checkIcon}</span>
            <h2 tabindex="-1" id="confirmation-title">Solicitud enviada</h2>
            <p>Puedes consultar el estado en Mis tickets.</p>
            <button class="primary" type="button" id="another-ticket">Enviar otra solicitud ${arrowIcon}</button>
          </section>
        </div>
        <aside class="guide" id="request-guide" aria-labelledby="guide-title">
          <div class="guide-art" aria-hidden="true">
            <div class="orbit orbit-outer"></div><div class="orbit orbit-inner"></div>
            <div class="stub stub-back"></div>
            <div class="stub stub-front"><span>${ticketIcon}</span><i></i></div>
          </div>
          <div class="guide-content">
            <h2 id="guide-title">Consulta tus tickets</h2>
            <div class="guide-row">
              <span class="guide-icon">${checkIcon}</span>
              <div><h3>Envía y da seguimiento</h3><p>Entra para enviar una solicitud y revisar su estado.</p></div>
            </div>
          </div>
        </aside>
        <section class="card my-tickets" id="request-history" aria-labelledby="history-title" hidden>
          <div class="card-heading"><span class="icon-tile">${inboxIcon}</span><h2 id="history-title" tabindex="-1">Mis tickets</h2></div>
          <div class="filters history-filters" role="group" aria-label="Filtrar mis tickets">
            <button type="button" data-history-filter="pending" aria-pressed="true">Pendientes<span class="update-count" hidden></span></button>
            <button type="button" data-history-filter="resolved" aria-pressed="false">Resueltos<span class="update-count" hidden></span></button>
          </div>
          <p id="history-notice" class="message" role="status" hidden></p>
          <p id="history-message" role="status"></p>
          <ul id="history-list"></ul>
        </section>
      </div>
    </section>
    <section id="panel-view" aria-labelledby="panel-title" hidden>
      <div class="intro panel-intro">
        <div><h1 id="panel-title" tabindex="-1">Panel de solicitudes</h1><p id="panel-description">Revisa los tickets y actualiza su estado.</p></div>
        <button class="secondary" type="button" id="sign-out" hidden>Cerrar sesión</button>
      </div>
      <p id="panel-message" class="message" role="status" hidden></p>
      <form class="card login-card" id="login-form" hidden>
        <div class="card-heading"><span class="icon-tile">${lockIcon}</span><h2>Acceso privado</h2></div>
        <div class="fields">
          <div class="field wide"><label for="admin-email">Correo</label><input id="admin-email" name="email" type="email" autocomplete="username" required></div>
          ${passwordField('admin-password')}
        </div>
        <div class="form-end"><button class="primary" id="sign-in">Ingresar ${arrowIcon}</button></div>
      </form>
      <nav class="panel-sections" id="panel-sections" aria-label="Secciones del panel técnico" hidden>
        ${Object.entries(panelSections).map(([hash, section]) => `<a class="nav-link" href="${hash}">${section.label}</a>`).join('')}
      </nav>
      <div id="inbox" hidden>
        <section class="card analytics" aria-labelledby="analytics-title">
          <h2 id="analytics-title">Análisis de solicitudes</h2>
          <dl>
            <div><dt>Quién más solicita</dt><dd id="analytics-requester">—</dd><dd class="analytics-context" id="analytics-count"></dd></div>
            <div><dt>Tiempo promedio de solución</dt><dd id="analytics-time">—</dd><dd class="analytics-context" id="analytics-sample"></dd></div>
          </dl>
        </section>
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
            <thead><tr><th scope="col">Solicitud</th><th scope="col">Solicitante</th><th scope="col">Recibida</th><th scope="col">Resolución</th><th scope="col">Estado</th></tr></thead>
            <tbody id="ticket-list"></tbody>
          </table>
        </div>
      </div>
      ${quotesMarkup}
      ${inventoryMarkup}
    </section>
    <footer><span>Mesa de ayuda</span><span id="mode-indicator" hidden></span></footer>
  </main>
  <dialog id="ticket-detail" aria-labelledby="detail-subject">
    <div class="detail-head"><h2 id="detail-subject"></h2><button class="icon-button" type="button" id="close-detail" aria-label="Cerrar detalle">${closeIcon}</button></div>
    <div id="detail-summary">
      <p class="detail-meta"><code id="detail-code" hidden></code><span id="detail-name"></span> <span id="detail-email"></span></p>
      <dl class="detail-timeline" id="detail-timeline" hidden>
        <div><dt>Recibida</dt><dd id="detail-received"></dd></div>
        <div><dt>Última resolución</dt><dd id="detail-resolved"></dd></div>
        <div id="detail-duration-field" hidden><dt>Tiempo de solución</dt><dd id="detail-duration"></dd></div>
      </dl>
      <p id="detail-read-status"></p>
      <p class="detail-description" id="detail-description"></p>
      <section class="detail-feedback" id="detail-resolution-note" hidden><h3>Nota del técnico</h3><p id="detail-resolution-note-text"></p></section>
      <section class="detail-feedback" id="detail-feedback" hidden><h3>Retroalimentación</h3><p id="detail-feedback-text"></p></section>
    </div>
    <form id="status-form">
      <div class="field"><label for="detail-status">Estado</label><select id="detail-status">${statusOptions}</select></div>
      <div class="field resolution-note-field" id="resolution-note-field" hidden>
        <label for="resolution-note">Nota del técnico <span>(opcional)</span></label>
        <textarea id="resolution-note" rows="3" maxlength="1000" placeholder="Explica qué se hizo para resolver la solicitud." disabled></textarea>
      </div>
      <p id="detail-message" class="message" role="status" hidden></p>
      <div class="form-end"><button class="primary" id="save-status">Guardar estado ${checkIcon}</button></div>
    </form>
    <form id="ticket-edit-form" hidden>
      <div class="fields">
        <div class="field wide"><label for="edit-subject">Asunto</label><input id="edit-subject" name="subject" required minlength="4" maxlength="120"></div>
        <div class="field wide"><label for="edit-description">Descripción</label><textarea id="edit-description" name="description" rows="4" required minlength="4" maxlength="3000"></textarea></div>
      </div>
      <p id="edit-message" class="message" role="status" hidden></p>
      <div class="form-end"><button class="primary" id="save-edit">Guardar cambios ${checkIcon}</button></div>
    </form>
    <form id="feedback-form" hidden>
      <p class="feedback-subject" id="feedback-subject"></p>
      <div class="field"><label for="feedback-text">¿Cómo fue la atención?</label><textarea id="feedback-text" name="feedback" rows="4" required minlength="2" maxlength="1000"></textarea></div>
      <p id="feedback-message" class="message" role="status" hidden></p>
      <div class="form-end"><button class="primary" id="save-feedback">Guardar comentario ${checkIcon}</button></div>
    </form>
    <section id="opinion-view" hidden>
      <p class="feedback-subject" id="opinion-subject"></p>
      <div class="detail-feedback"><p id="opinion-text"></p></div>
      <button type="button" class="secondary" id="edit-opinion">Editar opinión</button>
    </section>
  </dialog>
`;

const find = id => document.getElementById(id);
const requestForm = find('request-form');
const requestLoginForm = find('request-login-form');
const loginForm = find('login-form');
const detail = find('ticket-detail');
const description = find('description');
const search = find('ticket-search');
const filterButtons = [...document.querySelectorAll('[data-filter]')];
const historyFilters = [...document.querySelectorAll('[data-history-filter]')];
const passwordToggles = [...document.querySelectorAll('.password-toggle')];
const quotes = initializeQuotes(find('quotes-panel'));
const inventory = initializeInventory(find('inventory-panel'));
const timeZone = 'America/Santo_Domingo';
const dateFormat = new Intl.DateTimeFormat('es-DO', { dateStyle: 'medium', timeZone });
const technicianTime = new Intl.DateTimeFormat('es-DO', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone });
const ticketCode = id => `TK-${id}`;
let panel = false;
let panelRoute;
let currentUser;
let stopWatching;
let panelRevision = 0;
let tickets = [];
let filter = 'all';
let activeTicket;
let detailMode;
let initialDetailStatus;
let requestRevision = 0;
let requester;
let stopWatchingOwn;
let stopWatchingSeen;
let ownTickets;
let seenUpdates;
let historyFilter = 'pending';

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

function setPasswordVisible(button, visible) {
  const input = find(button.getAttribute('aria-controls'));
  const label = visible ? 'Ocultar' : 'Mostrar';
  input.type = visible ? 'text' : 'password';
  button.textContent = label;
  button.setAttribute('aria-label', `${label} contraseña`);
}

for (const button of passwordToggles) {
  button.addEventListener('click', event => {
    const input = find(button.getAttribute('aria-controls'));
    const { selectionStart, selectionEnd } = input;
    setPasswordVisible(button, input.type === 'password');
    if (event.detail > 0) {
      input.focus({ preventScroll: true });
      input.setSelectionRange(selectionStart, selectionEnd);
    }
  });
  button.form.addEventListener('submit', () => setPasswordVisible(button, false));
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

function historyGroup(ticket) {
  return ticket.status === 'resolved' ? 'resolved' : 'pending';
}

function hasNewUpdate(ticket) {
  if (!seenUpdates || !ticket.technicianUpdatedAt) return false;
  const seen = seenUpdates.get(ticket.id);
  return !seen || !ticket.technicianUpdatedAt.isEqual(seen);
}

function renderOwnTickets() {
  if (!ownTickets) return;
  const counts = { pending: 0, resolved: 0 };
  for (const ticket of ownTickets) {
    if (hasNewUpdate(ticket)) counts[historyGroup(ticket)]++;
  }
  for (const button of historyFilters) {
    const group = button.dataset.historyFilter;
    const count = counts[group];
    const badge = button.querySelector('.update-count');
    badge.hidden = count === 0;
    badge.textContent = count;
    badge.setAttribute('aria-label', count === 1 ? '1 actualización' : `${count} actualizaciones`);
    button.setAttribute('aria-pressed', group === historyFilter);
  }
  const items = ownTickets.filter(ticket => historyGroup(ticket) === historyFilter);
  const list = find('history-list');
  list.replaceChildren();
  find('history-message').textContent = items.length ? ''
    : historyFilter === 'resolved' ? 'Todavía no tienes tickets resueltos.' : 'No tienes tickets pendientes.';
  for (const ticket of items) {
    const row = document.createElement('li');
    const heading = document.createElement('div');
    const open = document.createElement('button');
    const summary = document.createElement('div');
    const date = document.createElement('span');
    open.className = 'ticket-button';
    open.type = 'button';
    open.textContent = ticket.subject;
    open.addEventListener('click', () => openTicket(ticket, 'view'));
    heading.className = 'history-ticket-title';
    heading.append(open);
    if (hasNewUpdate(ticket)) {
      const mark = document.createElement('span');
      mark.className = 'update-mark';
      mark.textContent = 'Actualizado';
      heading.append(mark);
    }
    date.textContent = ticket.createdAt ? dateFormat.format(ticket.createdAt.toDate()) : 'Enviando…';
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'secondary ticket-action';
    const resolved = ticket.status === 'resolved';
    const mode = !resolved ? 'edit' : ticket.feedback ? 'opinion' : 'feedback';
    action.textContent = mode === 'opinion' ? 'Ver opinión' : resolved ? 'Opinar' : 'Editar';
    action.setAttribute('aria-label', `${action.textContent}: ${ticket.subject}`);
    action.addEventListener('click', () => openTicket(ticket, mode));
    summary.append(date, statusBadge(ticket.status), action);
    row.append(heading, summary);
    list.append(row);
  }
}

for (const button of historyFilters) {
  button.addEventListener('click', () => {
    historyFilter = button.dataset.historyFilter;
    renderOwnTickets();
  });
}

async function renderRequest() {
  const revision = ++requestRevision;
  stopWatchingOwn?.();
  stopWatchingOwn = undefined;
  stopWatchingSeen?.();
  stopWatchingSeen = undefined;
  ownTickets = undefined;
  seenUpdates = undefined;
  historyFilter = 'pending';
  for (const button of historyFilters) {
    button.setAttribute('aria-pressed', button.dataset.historyFilter === historyFilter);
    button.querySelector('.update-count').hidden = true;
  }
  requester = undefined;
  find('request-card').hidden = true;
  requestLoginForm.hidden = true;
  find('request-sign-out').hidden = true;
  find('request-history').hidden = true;
  find('request-guide').hidden = false;
  find('history-list').replaceChildren();
  showMessage('history-notice', '');
  find('confirmation').hidden = true;
  find('requester-name').textContent = '';
  find('request-intro').textContent = 'Selecciona tu nombre e ingresa tu contraseña.';
  requestForm.reset();
  for (const input of [find('subject'), description]) input.setCustomValidity('');
  updateCount();
  requestForm.hidden = true;
  setBusy(find('submit-ticket'), false, 'Enviar solicitud', arrowIcon);
  showMessage('request-message', '');
  showMessage('request-access-message', '');
  if (panel) return;
  if (detail.open) detail.close();

  if (!available) {
    showMessage('request-access-message', 'El formulario aún no está conectado a Firebase.', true);
    return;
  }
  if (currentUser === undefined) {
    showMessage('request-access-message', 'Verificando sesión…');
    return;
  }
  if (!currentUser || currentUser.isAnonymous) {
    find('request-card').hidden = false;
    requestLoginForm.hidden = false;
    return;
  }
  const user = currentUser;
  find('request-sign-out').hidden = false;
  showMessage('request-access-message', 'Verificando acceso…');
  try {
    const profile = await loadRequester(user);
    if (revision !== requestRevision) return;
    if (!profile?.name) {
      showMessage('request-access-message', 'Para enviar una solicitud, cierra esta sesión e ingresa con tu nombre.');
      return;
    }
    requester = { uid: user.uid, name: profile.name };
    find('requester-name').textContent = profile.name;
    find('request-intro').textContent = 'Envía solicitudes y consulta su estado.';
    showMessage('request-access-message', '');
    find('request-card').hidden = false;
    requestForm.hidden = false;
    find('request-guide').hidden = true;
    find('request-history').hidden = false;
    find('history-message').textContent = 'Cargando tus tickets…';
    stopWatchingOwn = watchTickets(items => {
      if (revision !== requestRevision) return;
      ownTickets = items;
      renderOwnTickets();
    }, () => {
      if (revision === requestRevision) {
        ownTickets = undefined;
        find('history-list').replaceChildren();
        find('history-message').textContent = 'No pudimos cargar tus tickets. Vuelve a abrir la página.';
      }
    }, user.uid);
    stopWatchingSeen = watchSeenTickets(user.uid, seen => {
      if (revision !== requestRevision) return;
      seenUpdates = seen;
      renderOwnTickets();
    }, () => {
      if (revision !== requestRevision) return;
      seenUpdates = undefined;
      renderOwnTickets();
    });
  } catch (error) {
    if (revision !== requestRevision) return;
    showMessage('request-access-message', errorText(error, 'No pudimos verificar tu acceso.'), true);
  }
}

requestLoginForm.addEventListener('submit', async event => {
  event.preventDefault();
  const { account, password } = Object.fromEntries(new FormData(requestLoginForm));
  if (!Object.hasOwn(requesters, account)) return;
  const button = find('request-sign-in');
  setBusy(button, true, 'Ingresando…', arrowIcon);
  showMessage('request-access-message', '');
  try {
    await loginRequester(account, password);
    requestLoginForm.reset();
  } catch (error) {
    const message = ['auth/invalid-credential', 'auth/invalid-login-credentials', 'auth/wrong-password', 'auth/user-not-found'].includes(error.code)
      ? 'Revisa el nombre y la contraseña.' : errorText(error, 'No pudimos iniciar sesión.');
    showMessage('request-access-message', message, true);
  } finally {
    find('request-password').value = '';
    setBusy(button, false, 'Ingresar', arrowIcon);
  }
});

find('request-sign-out').addEventListener('click', async () => {
  try {
    await logout();
  } catch (error) {
    showMessage('request-access-message', errorText(error, 'No se pudo cerrar sesión.'), true);
  }
});
description.addEventListener('input', updateCount);
for (const form of [requestForm, find('ticket-edit-form'), find('feedback-form')]) {
  form.addEventListener('input', event => event.target.setCustomValidity(''));
}

function readText(field, minimum) {
  const value = field.value.trim();
  if (value.length >= minimum) return value;
  field.setCustomValidity(`Escribe al menos ${minimum} caracteres.`);
  field.reportValidity();
}

function readDetails(form) {
  const subject = readText(form.elements.subject, 4);
  if (subject === undefined) return;
  const description = readText(form.elements.description, 4);
  if (description !== undefined) return { subject, description };
}

requestForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = find('submit-ticket');
  if (!requester || button.disabled) return;
  const revision = requestRevision;
  const details = readDetails(requestForm);
  if (!details) return;

  setBusy(button, true, 'Enviando…', arrowIcon);
  showMessage('request-message', '');
  const waiting = setTimeout(() => {
    if (revision === requestRevision) showMessage('request-message', 'Esperando confirmación de Firebase…');
  }, 5000);
  try {
    await submitTicket(details, requester);
    if (revision !== requestRevision) return;
    historyFilter = 'pending';
    renderOwnTickets();
    requestForm.reset();
    updateCount();
    requestForm.hidden = true;
    find('confirmation').hidden = false;
    if (!panel) find('confirmation-title').focus();
  } catch (error) {
    if (revision !== requestRevision) return;
    const message = errorText(error, 'No se pudo guardar tu solicitud. Vuelve a intentar.');
    showMessage('request-message', message, true);
  } finally {
    clearTimeout(waiting);
    if (revision === requestRevision) setBusy(button, false, 'Enviar solicitud', arrowIcon);
  }
});

find('another-ticket').addEventListener('click', () => {
  find('confirmation').hidden = true;
  showMessage('request-message', '');
  requestForm.hidden = false;
  find('subject').focus();
});

function statusBadge(status) {
  const badge = document.createElement('span');
  badge.className = `badge badge-${status}`;
  badge.textContent = statuses[status];
  return badge;
}

function dateAndTime(timestamp, fallback = '—') {
  if (!timestamp) return document.createTextNode(fallback);
  const date = timestamp.toDate();
  const element = document.createElement('time');
  const clock = document.createElement('span');
  element.dateTime = date.toISOString();
  element.className = 'ticket-timestamp';
  clock.textContent = technicianTime.format(date);
  element.append(`${dateFormat.format(date)} `, clock);
  return element;
}

function resolutionTime(ticket) {
  return dateAndTime(ticket.resolvedAt, ticket.status === 'resolved' ? 'Sin registro' : '—');
}

function solutionDuration(ticket) {
  if (!ticket.createdAt || !ticket.resolvedAt) return null;
  const elapsed = ticket.resolvedAt.toMillis() - ticket.createdAt.toMillis();
  return elapsed >= 0 ? elapsed : null;
}

function formatDuration(milliseconds) {
  const minutes = Math.floor(milliseconds / 60000);
  if (minutes < 1) return 'Menos de 1 min';
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days) return hours ? `${days} d ${hours} h` : `${days} d`;
  const remainder = minutes % 60;
  if (hours && remainder) return `${hours} h ${remainder} min`;
  return hours ? `${hours} h` : `${minutes} min`;
}

function renderAnalytics() {
  const totals = new Map();
  let totalElapsed = 0;
  let sample = 0;
  for (const ticket of tickets) {
    if (ticket.name) totals.set(ticket.name, (totals.get(ticket.name) ?? 0) + 1);
    if (ticket.status !== 'resolved') continue;
    const elapsed = solutionDuration(ticket);
    if (elapsed === null) continue;
    totalElapsed += elapsed;
    sample++;
  }
  const highest = Math.max(0, ...totals.values());
  const leaders = [...totals].filter(([, count]) => count === highest).map(([name]) => name).sort((a, b) => a.localeCompare(b, 'es-DO'));
  find('analytics-requester').textContent = leaders.join(', ') || '—';
  find('analytics-count').textContent = highest
    ? `${highest} ${highest === 1 ? 'solicitud' : 'solicitudes'}${leaders.length > 1 ? ' por persona' : ''}`
    : 'Sin solicitudes';
  find('analytics-time').textContent = sample ? formatDuration(totalElapsed / sample) : '—';
  find('analytics-sample').textContent = sample === 1 ? '1 ticket con hora registrada'
    : sample > 1 ? `${sample} tickets con hora registrada` : 'Sin resoluciones con hora registrada';
}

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
    row.insertCell().append(dateAndTime(ticket.createdAt));
    row.insertCell().append(resolutionTime(ticket));
    row.insertCell().append(statusBadge(ticket.status));
  }
  find('ticket-table').hidden = visible.length === 0;
  find('empty-inbox').hidden = visible.length > 0;
  find('empty-inbox').querySelector('p').textContent = tickets.length
    ? 'No hay solicitudes que coincidan con la búsqueda o el filtro.'
    : 'Las solicitudes aparecerán aquí cuando alguien envíe un ticket.';
}

function openTicket(ticket, mode = 'admin') {
  activeTicket = ticket.id;
  detailMode = mode;
  initialDetailStatus = ticket.status;
  const admin = mode === 'admin';
  const editing = mode === 'edit';
  const givingFeedback = mode === 'feedback';
  const viewingOpinion = mode === 'opinion';
  find('detail-code').hidden = !admin;
  find('detail-code').textContent = admin ? ticketCode(ticket.id) : '';
  find('detail-subject').textContent = editing ? 'Editar solicitud'
    : givingFeedback ? 'Retroalimentación' : viewingOpinion ? 'Tu opinión' : ticket.subject;
  find('detail-name').textContent = ticket.name;
  find('detail-email').textContent = ticket.email ?? '';
  find('detail-description').textContent = ticket.description;
  find('detail-summary').hidden = editing || givingFeedback || viewingOpinion;
  find('detail-timeline').hidden = !admin;
  find('detail-received').replaceChildren(admin ? dateAndTime(ticket.createdAt) : '');
  find('detail-resolved').replaceChildren(admin ? resolutionTime(ticket) : '');
  const duration = admin && ticket.status === 'resolved' ? solutionDuration(ticket) : null;
  find('detail-duration-field').hidden = duration === null;
  find('detail-duration').textContent = duration === null ? '' : formatDuration(duration);
  find('detail-resolution-note').hidden = !ticket.resolutionNote;
  find('detail-resolution-note-text').textContent = ticket.resolutionNote ?? '';
  find('status-form').hidden = !admin;
  find('detail-read-status').hidden = admin;
  find('detail-read-status').replaceChildren(statusBadge(ticket.status));
  find('detail-feedback').hidden = !ticket.feedback;
  find('detail-feedback-text').textContent = ticket.feedback ?? '';
  find('detail-status').value = ticket.status;
  find('resolution-note').value = '';
  syncResolutionNote();
  find('ticket-edit-form').hidden = !editing;
  find('feedback-form').hidden = !givingFeedback;
  find('opinion-view').hidden = !viewingOpinion;
  find('edit-subject').value = ticket.subject;
  find('edit-description').value = ticket.description;
  find('feedback-subject').textContent = ticket.subject;
  find('feedback-text').value = ticket.feedback ?? '';
  find('opinion-subject').textContent = viewingOpinion ? ticket.subject : '';
  find('opinion-text').textContent = viewingOpinion ? ticket.feedback : '';
  find('edit-opinion').onclick = viewingOpinion ? () => openTicket(ticket, 'feedback') : null;
  for (const field of [find('edit-subject'), find('edit-description'), find('feedback-text')]) field.setCustomValidity('');
  showMessage('detail-message', '');
  showMessage('edit-message', '');
  showMessage('feedback-message', '');
  if (!admin) showMessage('history-notice', '');
  if (!detail.open) detail.showModal();
  if (editing) find('edit-subject').focus();
  if (givingFeedback) find('feedback-text').focus();
  if (mode === 'view' && requester && ticket.technicianUpdatedAt && (!seenUpdates || hasNewUpdate(ticket))) {
    // A newer update may arrive before the write. In that case it stays unread.
    markTicketSeen(requester.uid, ticket.id, ticket.technicianUpdatedAt).catch(() => {});
  }
}

function syncResolutionNote() {
  const show = find('detail-status').value === 'resolved' && initialDetailStatus !== 'resolved';
  find('resolution-note-field').hidden = !show;
  find('resolution-note').disabled = !show;
}

find('detail-status').addEventListener('change', syncResolutionNote);
find('close-detail').addEventListener('click', () => detail.close());
for (const [mode, formId, buttonId, label, notice] of [
  ['edit', 'ticket-edit-form', 'save-edit', 'Guardar cambios', 'Cambios guardados.'],
  ['feedback', 'feedback-form', 'save-feedback', 'Guardar comentario', 'Retroalimentación guardada.'],
]) {
  find(formId).addEventListener('submit', async event => {
    event.preventDefault();
    const button = find(buttonId);
    if (!requester || panel || detailMode !== mode || button.disabled) return;
    const feedback = mode === 'feedback';
    const form = event.currentTarget;
    const value = feedback ? readText(form.elements.feedback, 2) : readDetails(form);
    if (!value) return;
    const id = activeTicket;
    const revision = requestRevision;
    const messageId = `${mode}-message`;
    setBusy(button, true, 'Guardando…', checkIcon);
    showMessage(messageId, '');
    try {
      if (feedback) await saveFeedback(id, value);
      else await editTicket(id, value);
      if (revision !== requestRevision) return;
      if (detail.open && activeTicket === id && detailMode === mode) {
        detail.close();
        find('history-title').focus();
      }
      showMessage('history-notice', notice);
    } catch (error) {
      if (revision !== requestRevision || !detail.open || activeTicket !== id || detailMode !== mode) return;
      const message = error.code === 'permission-denied'
        ? 'El ticket cambió de estado o de permisos. Ciérralo y vuelve a abrirlo.'
        : errorText(error, 'No pudimos guardar el cambio. Vuelve a intentar.');
      showMessage(messageId, message, true);
    } finally {
      setBusy(button, false, label, checkIcon);
    }
  });
}

find('status-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (!panel) return;
  const id = activeTicket;
  const button = find('save-status');
  setBusy(button, true, 'Guardando…', checkIcon);
  showMessage('detail-message', '');
  try {
    await saveStatus(id, find('detail-status').value, find('resolution-note').value.trim());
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
  quotes.stop();
  inventory.stop();
  tickets = [];
  renderAnalytics();
  find('ticket-list').replaceChildren();
  if (detail.open) detail.close();
  loginForm.hidden = true;
  find('inbox').hidden = true;
  find('panel-sections').hidden = true;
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
    find('panel-sections').hidden = false;
    if (panelRoute === '#cotizaciones') {
      quotes.start(currentUser.uid);
      return;
    }
    if (panelRoute === '#inventario') {
      inventory.start(currentUser.uid);
      return;
    }
    find('empty-inbox').hidden = false;
    find('empty-inbox').querySelector('p').textContent = 'Cargando solicitudes…';
    find('ticket-table').hidden = true;
    find('inbox').hidden = false;
    stopWatching = watchTickets(items => {
      tickets = items;
      renderAnalytics();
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
  for (const button of passwordToggles) setPasswordVisible(button, false);
  if (location.hash.startsWith('#solicitud=')) history.replaceState(null, '', '#solicitud');
  panelRoute = location.hash;
  const section = panelSections[panelRoute];
  panel = Boolean(section);
  find('request-view').hidden = panel;
  find('panel-view').hidden = !panel;
  find('request-link').toggleAttribute('aria-current', !panel);
  find('panel-link').toggleAttribute('aria-current', panel);
  find(panel ? 'panel-link' : 'request-link').setAttribute('aria-current', 'page');
  if (section) {
    find('panel-title').textContent = section.title;
    find('panel-description').textContent = section.description;
    for (const link of find('panel-sections').querySelectorAll('a')) {
      if (link.hash === panelRoute) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }
  document.title = section ? `${section.title} | Mesa de ayuda` : 'Mesa de ayuda';
  renderRequest();
  renderPanel();
  if (focus) find(panel ? 'panel-title' : 'request-title').focus();
}

if (localMode) showMessage('mode-indicator', 'Modo local · Firebase Emulator');
window.addEventListener('hashchange', () => route(true));
observeUser(user => {
  currentUser = user;
  if (panel) renderPanel();
  else renderRequest();
});
route();
