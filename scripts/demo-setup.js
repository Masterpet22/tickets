const project = 'demo-mesa-ayuda';
const email = 'admin@mesa.test';
const password = 'MesaLocal-2026';

function authRequest(action) {
  return fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:${action}?key=${project}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  }).then(response => response.json());
}

try {
  let account = await authRequest('signUp');
  if (account.error?.message === 'EMAIL_EXISTS') account = await authRequest('signInWithPassword');
  if (!account.localId) throw new Error(account.error?.message || 'No se pudo crear el usuario de prueba.');

  const response = await fetch(`http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents/admins/${account.localId}`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { role: { stringValue: 'admin' } } }),
  });
  if (!response.ok) throw new Error(`Firestore respondió ${response.status}.`);
  console.log(`Acceso de prueba: ${email} / ${password}`);
} catch (error) {
  console.error(`Verifica que los emuladores estén en ejecución. ${error.message}`);
  process.exitCode = 1;
}
