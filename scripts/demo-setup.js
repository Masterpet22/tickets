const project = 'demo-mesa-ayuda';
const email = 'admin@mesa.test';
const password = 'MesaLocal-2026';
const requesterToken = '0123456789abcdef'.repeat(3);
const documents = `http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents`;

function authRequest(action) {
  return fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:${action}?key=${project}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  }).then(response => response.json());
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
  let account = await authRequest('signUp');
  if (account.error?.message === 'EMAIL_EXISTS') account = await authRequest('signInWithPassword');
  if (!account.localId) throw new Error(account.error?.message || 'No se pudo crear el usuario de prueba.');

  await putDemoDocument(`admins/${account.localId}`, { role: { stringValue: 'admin' } });
  await putDemoDocument(`requesterLinks/${requesterToken}`, {
    name: { stringValue: 'Solicitante de prueba' },
    active: { booleanValue: true },
  });
  console.log(`Acceso de prueba: ${email} / ${password}`);
  console.log(`Enlace de prueba: http://localhost:5173/#solicitud=${requesterToken}`);
} catch (error) {
  console.error(`Verifica que los emuladores estén en ejecución. ${error.message}`);
  process.exitCode = 1;
}
