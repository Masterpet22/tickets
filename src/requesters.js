export const requesters = Object.freeze({
  'cesar-rodriguez': 'Cesar Rodriguez',
  'yusergia-ledesma': 'Yusergia Ledesma',
  'ruben-alexander': 'Ruben Alexander',
  'xiomara-mateo': 'Xiomara Mateo',
  'yeurama-sanchez': 'Yeurama Sánchez',
  recepcion: 'Recepcion',
  'santiago-apostol': 'Santiago Apostol',
});

export function requesterEmail(id) {
  return `${id}@solicitantes.tickets.invalid`;
}
