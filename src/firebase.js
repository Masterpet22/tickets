import { initializeApp } from 'firebase/app';
import {
  browserSessionPersistence, connectAuthEmulator, getAuth, onAuthStateChanged,
  setPersistence, signInWithEmailAndPassword, signOut,
} from 'firebase/auth';
import {
  collection, connectFirestoreEmulator, doc, getDocFromServer, getFirestore,
  onSnapshot, orderBy, query, runTransaction, serverTimestamp, setDoc, updateDoc, where,
} from 'firebase/firestore';
import { requesterEmail } from './requesters.js';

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

export async function loadRequester(user) {
  const profile = await getDocFromServer(doc(db, 'requesters', user.uid));
  return profile.data();
}

export async function submitTicket(details, requester) {
  const ticket = doc(collection(db, 'tickets'));
  await setDoc(ticket, {
    ...details,
    name: requester.name,
    requesterUid: requester.uid,
    status: 'new',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function login(email, password) {
  return signInWithEmailAndPassword(auth, email, password);
}

export async function loginRequester(id, password) {
  await setPersistence(auth, browserSessionPersistence);
  return login(requesterEmail(id), password);
}

export function logout() {
  return signOut(auth);
}

export async function hasAdminAccess(user) {
  const permission = await getDocFromServer(doc(db, 'admins', user.uid));
  return permission.exists();
}

export function watchTickets(onChange, onError, requesterUid) {
  const constraint = requesterUid ? where('requesterUid', '==', requesterUid) : orderBy('createdAt', 'desc');
  const tickets = query(collection(db, 'tickets'), constraint);
  return onSnapshot(tickets, snapshot => {
    const results = snapshot.docs.map(ticket => ({ id: ticket.id, ...ticket.data() }));
    if (requesterUid) results.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
    onChange(results);
  }, onError);
}

export function saveStatus(id, status, resolutionNote = '') {
  const ticket = doc(db, 'tickets', id);
  return runTransaction(db, async transaction => {
    const current = await transaction.get(ticket);
    if (!current.exists()) throw new Error('La solicitud ya no está disponible.');
    if (current.data().status === status) return;
    const changes = { status, updatedAt: serverTimestamp(), technicianUpdatedAt: serverTimestamp() };
    if (status === 'resolved') {
      changes.resolvedAt = serverTimestamp();
      changes.resolutionNote = resolutionNote;
    }
    transaction.update(ticket, changes);
  });
}

export function watchSeenTickets(uid, onChange, onError) {
  return onSnapshot(collection(db, 'requesters', uid, 'seenTickets'), snapshot => {
    const seen = new Map(snapshot.docs.map(entry => [entry.id, entry.data().seenThrough]));
    onChange(seen);
  }, onError);
}

export function markTicketSeen(uid, ticketId, seenThrough) {
  return setDoc(doc(db, 'requesters', uid, 'seenTickets', ticketId), { seenThrough });
}

export function editTicket(id, details) {
  return updateDoc(doc(db, 'tickets', id), { ...details, updatedAt: serverTimestamp() });
}

export function saveFeedback(id, feedback) {
  return updateDoc(doc(db, 'tickets', id), { feedback, feedbackAt: serverTimestamp() });
}

export function watchQuotes(onChange, onError) {
  const quotes = query(collection(db, 'quotes'), orderBy('createdAt', 'desc'));
  return onSnapshot(quotes, snapshot => {
    onChange(snapshot.docs.filter(quote => quote.get('createdAt')).map(quote => ({ ...quote.data(), id: quote.id })));
  }, onError);
}

export function submitQuote(details, uid) {
  const quote = doc(collection(db, 'quotes'));
  return setDoc(quote, {
    ...details,
    status: 'pending',
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function updateQuote(id, status, pricing) {
  return updateDoc(doc(db, 'quotes', id), { status, ...pricing, updatedAt: serverTimestamp() });
}

export function watchInventory(onChange, onError) {
  const inventory = query(collection(db, 'inventory'), orderBy('equipment'));
  return onSnapshot(inventory, snapshot => {
    onChange(snapshot.docs.filter(item => item.get('createdAt')).map(item => ({ ...item.data(), id: item.id })));
  }, onError);
}

export function saveInventoryItem(details, uid, id) {
  if (id) return updateDoc(doc(db, 'inventory', id), { ...details, updatedAt: serverTimestamp() });
  const item = doc(collection(db, 'inventory'));
  return setDoc(item, { ...details, createdBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}
