import { requesterEmail, requesters } from '../src/requesters.js';

const project = 'demo-mesa-ayuda';
const email = 'admin@mesa.test';
const password = 'MesaLocal-2026';
const documents = `http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents`;

function authRequest(action, email) {
  return fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:${action}?key=${project}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  }).then(response => response.json());
}

async function ensureDemoAccount(email) {
  let account = await authRequest('signUp', email);
  if (account.error?.message === 'EMAIL_EXISTS') account = await authRequest('signInWithPassword', email);
  if (!account.localId) throw new Error(account.error?.message || 'No se pudo crear el usuario de prueba.');
  return account.localId;
}

async function putDemoDocument(path, fields) {
  const response = await fetch(`${documents}/${path}`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  });
  if (!response.ok) throw new Error(`Firestore respondió ${response.status}.`);
}

try {
  const adminUid = await ensureDemoAccount(email);
  await putDemoDocument(`admins/${adminUid}`, { role: { stringValue: 'admin' } });
  for (const [id, name] of Object.entries(requesters)) {
    const uid = await ensureDemoAccount(requesterEmail(id));
    await putDemoDocument(`requesters/${uid}`, { name: { stringValue: name }, accountId: { stringValue: id } });
  }
  console.log(`Administrador local — ${email} / ${password}`);
  console.log(`Solicitantes locales — cualquier nombre de la lista / ${password}`);
} catch (error) {
  console.error(`Verifica que los emuladores estén en ejecución. ${error.message}`);
  process.exitCode = 1;
}
