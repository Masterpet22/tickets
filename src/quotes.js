import { saveQuoteStatus, submitQuote, watchQuotes } from './firebase.js';
import closeIcon from 'lucide/icons/x.svg?raw';

const statuses = { pending: 'Pendiente', quoted: 'Cotizada', purchased: 'Comprada' };
const statusOptions = Object.entries(statuses).map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
const dateFormat = new Intl.DateTimeFormat('es-DO', { dateStyle: 'medium', timeZone: 'America/Santo_Domingo' });
const maxItems = 8;

export const quotesMarkup = `
  <section id="quotes-panel" aria-label="Cotizaciones" hidden>
    <div class="request-layout">
      <form class="card quote-form" id="quote-form">
        <h2>Nueva solicitud de cotización</h2>
        <fieldset id="quote-fields" aria-label="Datos de la cotización">
          <div class="field">
            <label for="quote-area">Área o destino</label>
            <input id="quote-area" name="area" required minlength="2" maxlength="120" placeholder="Ej. Recepción">
          </div>
          <div class="quote-equipment">
            <h3>Equipos y cantidades</h3>
            <div id="quote-items"></div>
            <button class="secondary" type="button" id="quote-add">Añadir equipo</button>
          </div>
          <div class="field">
            <label for="quote-reason">Motivo <span>(opcional)</span></label>
            <textarea id="quote-reason" name="reason" rows="3" maxlength="1000" placeholder="Ej. Reemplazar equipos dañados"></textarea>
          </div>
          <div class="form-end"><button class="primary" id="quote-submit">Guardar solicitud</button></div>
        </fieldset>
        <p class="message" id="quote-message" role="status" hidden></p>
      </form>
      <section class="card quote-history" aria-labelledby="quote-history-title">
        <h2 id="quote-history-title">Solicitudes de equipos</h2>
        <p class="quote-empty" id="quotes-empty" role="status"></p>
        <ul id="quote-list"></ul>
      </section>
    </div>
    <dialog id="quote-detail" aria-labelledby="quote-detail-title">
      <div class="detail-head">
        <h2 id="quote-detail-title"></h2>
        <button class="secondary" id="quote-close" type="button">Cerrar</button>
      </div>
      <p class="detail-meta" id="quote-detail-date"></p>
      <ul id="quote-detail-items"></ul>
      <p id="quote-detail-reason" hidden></p>
      <button class="secondary" id="quote-copy" type="button">Copiar solicitud</button>
      <textarea id="quote-copy-text" aria-label="Texto de la solicitud" readonly hidden></textarea>
      <p class="message" id="quote-detail-message" role="status" hidden></p>
      <form id="quote-status-form">
        <div class="field"><label for="quote-status">Estado</label><select id="quote-status">${statusOptions}</select></div>
        <div class="form-end"><button class="primary" id="quote-save-status">Guardar estado</button></div>
      </form>
    </dialog>
  </section>
`;

export function initializeQuotes(panel) {
  const find = id => panel.querySelector(`#${id}`);
  const form = find('quote-form');
  const fields = find('quote-fields');
  const items = find('quote-items');
  const add = find('quote-add');
  const list = find('quote-list');
  const detail = find('quote-detail');
  const copyText = find('quote-copy-text');
  let stopWatching;
  let revision = 0;
  let uid;
  let activeQuote;
  let itemSequence = 0;

  function message(id, text = '', error = false) {
    const element = find(id);
    element.textContent = text;
    element.classList.toggle('error', error);
    element.hidden = !text;
  }

  function updateItemControls() {
    add.disabled = items.children.length >= maxItems;
    add.textContent = add.disabled ? 'Máximo de 8 equipos' : 'Añadir equipo';
    for (const button of items.querySelectorAll('.quote-remove')) button.hidden = items.children.length === 1;
  }

  function addItem(focus = false) {
    const itemId = ++itemSequence;
    const row = document.createElement('div');
    row.className = 'quote-item';
    row.innerHTML = `
      <div class="field">
        <label for="equipment-${itemId}">Equipo</label>
        <input id="equipment-${itemId}" name="equipment" required minlength="2" maxlength="120" placeholder="Ej. Monitor">
      </div>
      <div class="field">
        <label for="quantity-${itemId}">Cantidad</label>
        <input id="quantity-${itemId}" name="quantity" type="number" min="1" max="999" value="1" required>
      </div>
      <button class="icon-button quote-remove" type="button" aria-label="Quitar equipo ${itemId}">${closeIcon}</button>
    `;
    const remove = row.querySelector('button');
    remove.addEventListener('click', () => {
      const next = row.nextElementSibling || row.previousElementSibling;
      row.remove();
      updateItemControls();
      next.querySelector('input').focus();
    });
    items.append(row);
    updateItemControls();
    if (focus) row.querySelector('input').focus();
  }

  function resetDraft() {
    form.reset();
    form.elements.area.setCustomValidity('');
    items.replaceChildren();
    itemSequence = 0;
    fields.disabled = false;
    find('quote-submit').textContent = 'Guardar solicitud';
    addItem();
  }

  add.addEventListener('click', () => addItem(true));
  form.addEventListener('input', event => event.target.setCustomValidity(''));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!uid || fields.disabled) return;
    const equipment = [...items.querySelectorAll('[name="equipment"]')];
    const area = form.elements.area;
    for (const input of [area, ...equipment]) {
      if (input.value.trim().length >= 2) continue;
      input.setCustomValidity('Escribe al menos dos caracteres.');
      input.reportValidity();
      return;
    }
    const details = {
      area: area.value.trim(),
      reason: form.elements.reason.value.trim(),
      items: equipment.map(input => ({
        equipment: input.value.trim(),
        quantity: input.closest('.quote-item').querySelector('[name="quantity"]').valueAsNumber,
      })),
    };
    const request = revision;
    fields.disabled = true;
    find('quote-submit').textContent = 'Guardando…';
    message('quote-message');
    try {
      await submitQuote(details, uid);
      if (request !== revision) return;
      resetDraft();
      message('quote-message', 'Solicitud guardada.');
    } catch {
      if (request === revision) message('quote-message', 'No pudimos guardar la solicitud. Vuelve a intentar.', true);
    } finally {
      if (request === revision) {
        fields.disabled = false;
        find('quote-submit').textContent = 'Guardar solicitud';
      }
    }
  });

  function openQuote(quote) {
    activeQuote = quote;
    find('quote-detail-title').textContent = quote.area;
    find('quote-detail-date').textContent = dateFormat.format(quote.createdAt.toDate());
    const equipment = find('quote-detail-items');
    equipment.replaceChildren();
    for (const item of quote.items) {
      const row = document.createElement('li');
      row.textContent = `${item.quantity} × ${item.equipment}`;
      equipment.append(row);
    }
    const reason = find('quote-detail-reason');
    reason.hidden = !quote.reason;
    reason.textContent = quote.reason;
    find('quote-status').value = quote.status;
    copyText.hidden = true;
    copyText.value = '';
    message('quote-detail-message');
    detail.showModal();
  }

  function renderQuotes(quotes) {
    find('quotes-empty').textContent = quotes.length ? '' : 'Aquí aparecerán tus solicitudes de cotización.';
    list.replaceChildren();
    for (const quote of quotes) {
      const row = document.createElement('li');
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'ticket-button';
      open.textContent = quote.area;
      open.addEventListener('click', () => openQuote(quote));
      const meta = document.createElement('div');
      meta.className = 'quote-row-meta';
      const state = document.createElement('span');
      state.className = `badge badge-${{ pending: 'in_progress', quoted: 'new', purchased: 'resolved' }[quote.status]}`;
      state.textContent = statuses[quote.status];
      const units = quote.items.reduce((sum, item) => sum + item.quantity, 0);
      meta.append(`${dateFormat.format(quote.createdAt.toDate())} · ${units} ${units === 1 ? 'unidad' : 'unidades'}`, state);
      row.append(open, meta);
      list.append(row);
    }
  }

  find('quote-close').addEventListener('click', () => detail.close());
  find('quote-copy').addEventListener('click', async () => {
    const quote = activeQuote;
    const text = [
      'Solicitud de cotización de equipos',
      `Área o destino: ${quote.area}`,
      '',
      ...quote.items.map(item => `- ${item.quantity} × ${item.equipment}`),
      ...(quote.reason ? ['', `Motivo: ${quote.reason}`] : []),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      if (detail.open && activeQuote === quote) message('quote-detail-message', 'Solicitud copiada.');
    } catch {
      if (!detail.open || activeQuote !== quote) return;
      copyText.value = text;
      copyText.hidden = false;
      copyText.select();
      message('quote-detail-message', 'Copia el texto seleccionado.');
    }
  });

  find('quote-status-form').addEventListener('submit', async event => {
    event.preventDefault();
    const quote = activeQuote;
    const button = find('quote-save-status');
    if (!uid || !quote || button.disabled) return;
    const request = revision;
    const status = find('quote-status').value;
    button.disabled = true;
    button.textContent = 'Guardando…';
    message('quote-detail-message');
    try {
      await saveQuoteStatus(quote.id, status);
      if (request !== revision) return;
      if (detail.open && activeQuote === quote) detail.close();
      message('quote-message', 'Estado guardado.');
    } catch {
      if (request === revision && detail.open && activeQuote === quote) {
        message('quote-detail-message', 'No pudimos guardar el estado. Vuelve a intentar.', true);
      }
    } finally {
      if (request === revision) {
        button.disabled = false;
        button.textContent = 'Guardar estado';
      }
    }
  });

  return {
    start(userId) {
      uid = userId;
      panel.hidden = false;
      resetDraft();
      find('quotes-empty').textContent = 'Cargando solicitudes…';
      const request = revision;
      stopWatching = watchQuotes(quotes => {
        if (request === revision) renderQuotes(quotes);
      }, () => {
        if (request !== revision) return;
        list.replaceChildren();
        find('quotes-empty').textContent = 'No se pudieron cargar las solicitudes. Vuelve a abrir Cotizaciones.';
      });
    },
    stop() {
      revision++;
      uid = undefined;
      stopWatching?.();
      stopWatching = undefined;
      activeQuote = undefined;
      if (detail.open) detail.close();
      panel.hidden = true;
      form.reset();
      items.replaceChildren();
      list.replaceChildren();
      for (const id of ['quote-detail-title', 'quote-detail-date', 'quote-detail-items', 'quote-detail-reason']) {
        find(id).replaceChildren();
      }
      copyText.value = '';
      message('quote-message');
      message('quote-detail-message');
      find('quote-save-status').disabled = false;
      find('quote-save-status').textContent = 'Guardar estado';
    },
  };
}
