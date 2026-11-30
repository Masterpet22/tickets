import { saveInventoryItem, watchInventory } from './firebase.js';

const locations = {
  administrative: 'Oficinas administrativas',
  p2: 'Almacén P2',
  p3: 'Almacén P3',
  rooftop: 'Almacén azotea',
  office: 'Oficina',
  assigned: 'Entregado a',
};

const options = Object.entries(locations).map(([value, label]) => `<option value="${value}">${label}</option>`).join('');

export const inventoryMarkup = `
  <section id="inventory-panel" aria-label="Inventario" hidden>
    <div class="request-layout">
      <form class="card quote-form" id="inventory-form">
        <h2 id="inventory-form-title">Registrar equipo</h2>
        <fieldset id="inventory-fields" aria-label="Datos del equipo">
          <div class="field"><label for="inventory-equipment">Equipo</label><input id="inventory-equipment" name="equipment" required minlength="2" maxlength="120" placeholder="Ej. Computadora"></div>
          <div class="inventory-fields-row">
            <div class="field"><label for="inventory-quantity">Cantidad</label><input id="inventory-quantity" name="quantity" type="number" min="1" max="9999" value="1" required></div>
            <div class="field"><label for="inventory-location">Ubicación</label><select id="inventory-location" name="location" required><option value="">Selecciona una ubicación</option>${options}</select></div>
          </div>
          <div class="field" id="inventory-recipient-field" hidden><label for="inventory-recipient">Persona que recibió el equipo</label><input id="inventory-recipient" name="recipient" minlength="2" maxlength="120" disabled></div>
          <div class="form-end">
            <button class="secondary" id="inventory-cancel" type="button" hidden>Cancelar</button>
            <button class="primary" id="inventory-save">Guardar equipo</button>
          </div>
        </fieldset>
        <p class="message" id="inventory-message" role="status" hidden></p>
      </form>
      <section class="card quote-history" aria-labelledby="inventory-list-title">
        <h2 id="inventory-list-title">Equipos registrados</h2>
        <div class="field inventory-filter">
          <label for="inventory-filter">Filtrar por ubicación</label>
          <select id="inventory-filter"><option value="all">Todas las ubicaciones</option>${options}</select>
        </div>
        <p class="quote-empty" id="inventory-empty" role="status"></p>
        <div id="inventory-list"></div>
      </section>
    </div>
  </section>
`;

export function initializeInventory(panel) {
  const find = id => panel.querySelector(`#${id}`);
  const form = find('inventory-form');
  const fields = find('inventory-fields');
  const filter = find('inventory-filter');
  const list = find('inventory-list');
  const empty = find('inventory-empty');
  const locationField = form.elements.location;
  const recipient = form.elements.recipient;
  const save = find('inventory-save');
  let unsubscribe;
  let revision = 0;
  let uid;
  let activeItem;
  let inventory;

  function message(text = '', error = false) {
    const result = find('inventory-message');
    result.textContent = text;
    result.classList.toggle('error', error);
    result.hidden = !text;
  }

  function syncRecipient() {
    const assigned = locationField.value === 'assigned';
    find('inventory-recipient-field').hidden = !assigned;
    recipient.required = assigned;
    recipient.disabled = !assigned;
    recipient.setCustomValidity('');
  }

  function edit(item) {
    activeItem = item;
    form.reset();
    form.elements.equipment.setCustomValidity('');
    if (item) {
      form.elements.equipment.value = item.equipment;
      form.elements.quantity.value = item.quantity;
      locationField.value = item.location;
      recipient.value = item.recipient;
    }
    find('inventory-form-title').textContent = item ? 'Editar equipo' : 'Registrar equipo';
    find('inventory-cancel').hidden = !item;
    save.textContent = item ? 'Guardar cambios' : 'Guardar equipo';
    syncRecipient();
  }

  function renderInventory() {
    if (!inventory) return;
    list.replaceChildren();
    const show = Object.entries(locations).filter(([key]) => filter.value === 'all' || key === filter.value);
    for (const [key, label] of show) {
      const items = inventory.filter(item => item.location === key);
      if (!items.length) continue;
      const group = document.createElement('section');
      const title = document.createElement('h3');
      const rows = document.createElement('ul');
      title.textContent = label;
      group.className = 'inventory-group';
      group.append(title, rows);
      for (const item of items) {
        const row = document.createElement('li');
        const name = document.createElement('strong');
        const info = document.createElement('p');
        const content = document.createElement('div');
        const button = document.createElement('button');
        name.textContent = item.equipment;
        info.textContent = `${item.quantity} ${item.quantity === 1 ? 'unidad' : 'unidades'}${item.recipient ? ` · ${item.recipient}` : ''}`;
        content.append(name, info);
        button.type = 'button';
        button.className = 'secondary inventory-edit';
        button.textContent = 'Editar';
        button.setAttribute('aria-label', `Editar ${item.equipment}`);
        button.addEventListener('click', () => {
          if (fields.disabled) return;
          message();
          edit(item);
          form.elements.equipment.focus();
        });
        row.append(content, button);
        rows.append(row);
      }
      list.append(group);
    }
    empty.textContent = list.children.length ? '' : 'No hay equipos registrados en esta vista.';
  }

  locationField.addEventListener('change', syncRecipient);
  filter.addEventListener('change', renderInventory);
  for (const input of [form.elements.equipment, recipient]) input.addEventListener('input', () => input.setCustomValidity(''));
  find('inventory-cancel').addEventListener('click', () => {
    message();
    edit();
    form.elements.equipment.focus();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!uid || fields.disabled) return;
    const inputs = recipient.disabled ? [form.elements.equipment] : [form.elements.equipment, recipient];
    for (const input of inputs) {
      if (input.value.trim().length >= 2) continue;
      input.setCustomValidity('Escribe al menos dos caracteres.');
      input.reportValidity();
      return;
    }
    const details = {
      equipment: form.elements.equipment.value.trim(),
      quantity: form.elements.quantity.valueAsNumber,
      location: locationField.value,
      recipient: recipient.disabled ? '' : recipient.value.trim(),
    };
    const request = revision;
    const id = activeItem?.id;
    fields.disabled = true;
    save.textContent = 'Guardando…';
    message();
    try {
      await saveInventoryItem(details, uid, id);
      if (request !== revision) return;
      if (filter.value !== 'all') {
        filter.value = details.location;
        renderInventory();
      }
      edit();
      message(id ? 'Cambios guardados.' : 'Equipo registrado.');
    } catch {
      if (request === revision) message('No pudimos guardar el equipo. Vuelve a intentar.', true);
    } finally {
      if (request === revision) {
        fields.disabled = false;
        save.textContent = activeItem ? 'Guardar cambios' : 'Guardar equipo';
      }
    }
  });

  return {
    start(userId) {
      uid = userId;
      panel.hidden = false;
      empty.textContent = 'Cargando equipos…';
      filter.value = 'all';
      const request = revision;
      unsubscribe = watchInventory(items => {
        if (request !== revision) return;
        inventory = items;
        renderInventory();
      }, () => {
        if (request !== revision) return;
        inventory = undefined;
        list.replaceChildren();
        empty.textContent = 'No se pudo cargar el inventario. Vuelve a abrir esta sección.';
      });
    },
    stop() {
      revision++;
      uid = undefined;
      unsubscribe?.();
      unsubscribe = undefined;
      inventory = undefined;
      list.replaceChildren();
      fields.disabled = false;
      edit();
      message();
      panel.hidden = true;
    },
  };
}
