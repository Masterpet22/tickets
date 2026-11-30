const currency = new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' });
const date = new Intl.DateTimeFormat('es-DO', { dateStyle: 'long', timeZone: 'America/Santo_Domingo' });
const fileDate = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone: 'America/Santo_Domingo' });

export function quoteSummary(items, unitPrices = []) {
  let count = 0;
  let cents = 0;
  items.forEach((item, index) => {
    if (!Number.isInteger(unitPrices[index])) return;
    count++;
    cents += item.quantity * unitPrices[index];
  });
  if (!count) return null;
  return { label: count === items.length ? 'Total' : 'Subtotal con precio', amount: currency.format(cents / 100) };
}

export async function downloadQuotePdf(quote) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const createdAt = quote.createdAt.toDate();
  const isRequest = quote.status === 'pending';
  const heading = isRequest ? 'Solicitud de cotización de equipos' : 'Cotización de equipos';
  const unitPrices = quote.unitPrices ?? [];
  const summary = quoteSummary(quote.items, unitPrices);
  const left = 18;
  const right = 192;
  const ink = '#172b24';
  const muted = '#50645a';
  const green = '#17634c';
  let y;

  function addPage(first = false) {
    if (!first) pdf.addPage();
    pdf.setTextColor(green);
    pdf.setFont('helvetica', 'bold').setFontSize(11);
    pdf.text('Mesa de ayuda', left, 21);
    pdf.setTextColor(ink);
    pdf.setFontSize(19);
    pdf.text(heading, left, 32);
    pdf.setDrawColor(green).setLineWidth(0.5).line(left, 37, right, 37);
    y = 46;
  }

  function textBlock(label, content) {
    pdf.setTextColor(muted).setFont('helvetica', 'bold').setFontSize(10);
    pdf.text(label, left, y);
    y += 5.5;
    pdf.setFont('helvetica', 'normal').setFontSize(11).setTextColor(ink);
    for (const line of pdf.splitTextToSize(content, right - left)) {
      if (y > 271) {
        addPage();
        pdf.setFont('helvetica', 'normal').setFontSize(11).setTextColor(ink);
      }
      pdf.text(line, left, y);
      y += 5.4;
    }
    y += 4;
  }

  function tableHeading() {
    pdf.setFillColor('#e6f1e9').rect(left, y, right - left, 9, 'F');
    pdf.setFont('helvetica', 'bold').setFontSize(10).setTextColor(ink);
    pdf.text('Equipo', left + 3, y + 5.8);
    pdf.text('Cantidad', summary ? 91 : right - 3, y + 5.8, { align: 'right' });
    if (summary) {
      pdf.text('Precio unitario', 140, y + 5.8, { align: 'right' });
      pdf.text('Importe', right - 3, y + 5.8, { align: 'right' });
    }
    y += 10;
  }

  addPage(true);
  textBlock('Área o destino', quote.area);
  textBlock('Fecha de solicitud', date.format(createdAt));
  if (quote.supplier) textBlock('Proveedor', quote.supplier);
  y += 2;
  tableHeading();
  quote.items.forEach((item, index) => {
    pdf.setFont('helvetica', 'normal').setFontSize(10).setTextColor(ink);
    const lines = pdf.splitTextToSize(item.equipment, summary ? 60 : 139);
    const height = Math.max(9, 5.2 * lines.length + 4);
    if (y + height > 270) {
      addPage();
      tableHeading();
      pdf.setFont('helvetica', 'normal').setFontSize(10).setTextColor(ink);
    }
    pdf.text(lines, left + 3, y + 5.5, { lineHeightFactor: 1.45 });
    pdf.text(String(item.quantity), summary ? 91 : right - 3, y + 5.5, { align: 'right' });
    if (summary) {
      const price = unitPrices[index];
      const hasPrice = Number.isInteger(price);
      pdf.text(hasPrice ? currency.format(price / 100) : '—', 140, y + 5.5, { align: 'right' });
      pdf.text(hasPrice ? currency.format(price * item.quantity / 100) : '—', right - 3, y + 5.5, { align: 'right' });
    }
    y += height;
    pdf.setDrawColor('#d8e1da').setLineWidth(0.25).line(left, y, right, y);
  });

  if (summary) {
    if (y > 260) addPage();
    pdf.setFont('helvetica', 'bold').setFontSize(11).setTextColor(green);
    pdf.text(summary.label, 132, y + 8, { align: 'right' });
    pdf.text(summary.amount, right - 3, y + 8, { align: 'right' });
    y += 13;
  }
  if (quote.reason) {
    if (y > 253) addPage();
    y += 6;
    textBlock('Motivo', quote.reason);
  }

  pdf.setProperties({ title: heading, subject: quote.area });
  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page).setFont('helvetica', 'normal').setFontSize(9).setTextColor(muted);
    pdf.text(`${page} / ${pages}`, right, 280, { align: 'right' });
  }
  const type = isRequest ? 'solicitud-de-cotizacion' : 'cotizacion-de-equipos';
  pdf.save(`${type}-${fileDate.format(createdAt)}-${quote.id.slice(0, 8)}.pdf`);
}
