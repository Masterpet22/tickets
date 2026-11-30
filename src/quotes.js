import { submitQuote, updateQuote, watchQuotes } from './firebase.js';
import closeIcon from 'lucide/icons/x.svg?raw';
import { downloadQuotePdf, quoteSummary } from './quote-document.js';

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
      <div class="quote-export-actions">
        <button class="secondary" id="quote-copy" type="button">Copiar solicitud</button>
        <button class="secondary" id="quote-download" type="button">Descargar PDF</button>
      </div>
      <textarea id="quote-copy-text" aria-label="Texto de la solicitud" readonly hidden></textarea>
      <p class="message" id="quote-detail-message" role="status" hidden></p>
      <form id="quote-status-form">
        <div class="field"><label for="quote-status">Estado</label><select id="quote-status">${statusOptions}</select></div>
        <fieldset class="quote-pricing" id="quote-pricing" disabled hidden>
          <legend>Datos de la cotización</legend>
          <div class="field">
            <label for="quote-supplier">Proveedor</label>
            <input id="quote-supplier" maxlength="120" placeholder="Ej. Nombre del proveedor">
          </div>
          <h3>Precios unitarios en RD$ <span>(opcionales)</span></h3>
          <div id="quote-unit-prices"></div>
          <div class="quote-total"><label id="quote-total-label" for="quote-total">Total</label><output id="quote-total">—</output></div>
        </fieldset>
        <div class="form-end"><button class="primary" id="quote-save-status">Guardar cotización</button></div>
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
  const pricingFields = find('quote-pricing');
  const prices = find('quote-unit-prices');
  const supplier = find('quote-supplier');
  const statusField = find('quote-status');
  const saveButton = find('quote-save-status');
  const downloadButton = find('quote-download');
  let stopWatching;
  let revision = 0;
  let uid;
  let activeQuote;
  let itemSequence = 0;
  let priceInputs = [];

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

  function readUnitPrices() {
    if (priceInputs.some(input => !input.validity.valid)) return null;
    return priceInputs.map(input => input.value === '' ? null : Math.round(input.valueAsNumber * 100));
  }

  function updateTotal() {
    const unitPrices = readUnitPrices();
    const summary = unitPrices && quoteSummary(activeQuote.items, unitPrices);
    find('quote-total-label').textContent = summary?.label ?? 'Total';
    find('quote-total').textContent = summary?.amount ?? '—';
  }

  function updatePricingVisibility() {
    const visible = statusField.value !== 'pending';
    pricingFields.hidden = !visible;
    pricingFields.disabled = !visible;
    saveButton.textContent = visible ? 'Guardar cotización' : 'Guardar estado';
    if (!visible) {
      supplier.setCustomValidity('');
      for (const input of priceInputs) input.setCustomValidity('');
    }
    updateTotal();
  }

  function showPriceInputs(quote) {
    supplier.value = quote.supplier ?? '';
    supplier.setCustomValidity('');
    prices.replaceChildren();
    priceInputs = quote.items.map((item, index) => {
      const row = document.createElement('div');
      const label = document.createElement('label');
      const input = document.createElement('input');
      row.className = 'quote-price-row';
      input.id = `quote-unit-price-${index}`;
      input.type = 'number';
      input.inputMode = 'decimal';
      input.min = '0';
      input.max = '999999999.99';
      input.step = '0.01';
      input.placeholder = '0.00';
      input.setAttribute('aria-label', `Precio unitario de ${item.equipment}`);
      const saved = quote.unitPrices?.[index];
      if (Number.isInteger(saved)) input.value = (saved / 100).toFixed(2);
      label.htmlFor = input.id;
      label.textContent = `${item.quantity} × ${item.equipment}`;
      row.append(label, input);
      prices.append(row);
      return input;
    });
    updatePricingVisibility();
  }

  function readPricing() {
    if (pricingFields.hidden) return null;
    const unitPrices = readUnitPrices();
    if (unitPrices) return { supplier: supplier.value.trim(), unitPrices };
    priceInputs.find(input => !input.validity.valid).reportValidity();
  }

  statusField.addEventListener('change', updatePricingVisibility);
  pricingFields.addEventListener('input', event => {
    event.target.setCustomValidity('');
    updateTotal();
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
    statusField.value = quote.status;
    showPriceInputs(quote);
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
      const summary = quoteSummary(quote.items, quote.unitPrices);
      if (quote.supplier || summary) {
        const price = document.createElement('p');
        price.className = 'quote-saved-total';
        price.textContent = [quote.supplier, summary && `${summary.label} ${summary.amount}`].filter(Boolean).join(' · ');
        row.append(price);
      }
      list.append(row);
    }
  }

  find('quote-close').addEventListener('click', () => detail.close());
  downloadButton.addEventListener('click', async () => {
    const quote = activeQuote;
    if (!uid || !quote || downloadButton.disabled) return;
    downloadButton.disabled = true;
    message('quote-detail-message');
    try {
      await downloadQuotePdf(quote);
    } catch {
      if (detail.open && activeQuote === quote) message('quote-detail-message', 'No pudimos descargar el PDF. Vuelve a intentar.', true);
    } finally {
      downloadButton.disabled = false;
    }
  });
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
    if (!uid || !quote || saveButton.disabled) return;
    const pricing = readPricing();
    if (pricing === undefined) return;
    const request = revision;
    const status = statusField.value;
    statusField.disabled = true;
    pricingFields.disabled = true;
    saveButton.disabled = true;
    saveButton.textContent = 'Guardando…';
    message('quote-detail-message');
    try {
      await updateQuote(quote.id, status, pricing);
      if (request !== revision) return;
      if (detail.open && activeQuote === quote) detail.close();
      message('quote-message', pricing ? 'Cotización guardada.' : 'Estado guardado.');
    } catch {
      if (request === revision && detail.open && activeQuote === quote) {
        message('quote-detail-message', 'No pudimos guardar la cotización. Vuelve a intentar.', true);
      }
    } finally {
      if (request === revision) {
        statusField.disabled = false;
        saveButton.disabled = false;
        updatePricingVisibility();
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
      supplier.value = '';
      prices.replaceChildren();
      priceInputs = [];
      find('quote-total').textContent = '—';
      pricingFields.hidden = true;
      pricingFields.disabled = true;
      statusField.disabled = false;
      message('quote-message');
      message('quote-detail-message');
      saveButton.disabled = false;
    },
  };
}
