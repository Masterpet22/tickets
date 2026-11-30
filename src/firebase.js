import { initializeApp } from 'firebase/app';
import {
  connectAuthEmulator, getAuth, onAuthStateChanged, signInAnonymously,
  signInWithEmailAndPassword, signOut,
} from 'firebase/auth';
import {
  collection, connectFirestoreEmulator, doc, getDocFromServer, getFirestore,
  onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc,
} from 'firebase/firestore';

const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};
const configured = Object.values(config).every(Boolean);
export const localMode = env.VITE_USE_FIREBASE_EMULATORS === 'true'
  || (env.DEV && env.VITE_USE_FIREBASE_EMULATORS !== 'false' && !Object.values(config).some(Boolean));
export const available = localMode || configured;
const app = available ? initializeApp(localMode ? {
  projectId: 'demo-mesa-ayuda',
  apiKey: 'demo-mesa-ayuda',
} : config) : null;
const auth = app && getAuth(app);
const db = app && getFirestore(app);

if (localMode) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

export function observeUser(callback) {
  return auth ? onAuthStateChanged(auth, callback) : () => {};
}

export async function submitTicket(details) {
  await auth.authStateReady();
  if (!auth.currentUser) await signInAnonymously(auth);
  const ticket = doc(collection(db, 'tickets'));
  await setDoc(ticket, {
    ...details,
    status: 'new',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ticket.id;
}

export function login(email, password) {
  return signInWithEmailAndPassword(auth, email, password);
}

export function logout() {
  return signOut(auth);
}

export async function hasAdminAccess(user) {
  const permission = await getDocFromServer(doc(db, 'admins', user.uid));
  return permission.exists();
}

export function watchTickets(onChange, onError) {
  const tickets = query(collection(db, 'tickets'), orderBy('createdAt', 'desc'));
  return onSnapshot(tickets, snapshot => {
    onChange(snapshot.docs.map(ticket => ({ id: ticket.id, ...ticket.data() })));
  }, onError);
}

export function saveStatus(id, status) {
  return updateDoc(doc(db, 'tickets', id), { status, updatedAt: serverTimestamp() });
}
