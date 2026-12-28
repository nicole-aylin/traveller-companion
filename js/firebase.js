// Firebase backend: Google sign-in plus a Firestore database shared by everyone on the allowlist
// in firestore.rules. connect() returns an object with the same shape store.js uses for the
// Claude artifact database: collection(c).onSnapshot(cb, err), doc('c/id').set(v), doc('c/id').delete().
import { FIREBASE_CONFIG, CAMPAIGN } from './firebase-config.js';

const V = '10.14.1';
const CDN = `https://www.gstatic.com/firebasejs/${V}/`;

export const enabled = !!FIREBASE_CONFIG.apiKey;
export const account = { email: null, signOut: null };

let fs, F; // Firestore instance and its module

// Firestore can't hold arrays of arrays or undefined, so each record is stored as one JSON string.
const pack = v => ({ json: JSON.stringify(v), updated: v?.updated || Date.now() });
const unpack = d => { const x = d.data(); try { return typeof x?.json === 'string' ? JSON.parse(x.json) : x; } catch { return null; } };

function gate(message, { button = true, error = false } = {}) {
  let el = document.getElementById('signin-gate');
  if (!el) {
    el = document.createElement('div'); el.id = 'signin-gate'; el.className = 'signin-gate';
    el.innerHTML = `<div class="signin-box"><div class="brand"><span class="mark" aria-hidden="true"></span><span>Traveller</span></div>
      <p class="signin-msg"></p><button class="primary signin-btn">Sign in with Google</button></div>`;
    document.body.append(el);
  }
  el.querySelector('.signin-msg').textContent = message;
  el.querySelector('.signin-msg').classList.toggle('neg', error);
  el.querySelector('.signin-btn').hidden = !button;
  el.hidden = false;
  return el;
}
const hideGate = () => { const el = document.getElementById('signin-gate'); if (el) el.hidden = true; };

export async function connect() {
  gate('Connecting…', { button: false });
  const [A, Au, Fs] = await Promise.all([
    import(CDN + 'firebase-app.js'), import(CDN + 'firebase-auth.js'), import(CDN + 'firebase-firestore.js'),
  ]);
  F = Fs;
  const app = A.initializeApp(FIREBASE_CONFIG);
  const auth = Au.getAuth(app);
  await Au.setPersistence(auth, Au.browserLocalPersistence).catch(() => {});
  try { await Au.getRedirectResult(auth); } catch (e) { console.error(e); }

  // Wait until someone is signed in
  const user = await new Promise(resolve => {
    Au.onAuthStateChanged(auth, u => {
      if (u) { resolve(u); return; }
      const el = gate('Sign in with the Google account that has access to this campaign.');
      el.querySelector('.signin-btn').onclick = async () => {
        const provider = new Au.GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        try { await Au.signInWithPopup(auth, provider); }
        catch (e) {
          if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(e?.code)) await Au.signInWithRedirect(auth, provider);
          else if (e?.code !== 'auth/popup-closed-by-user' && e?.code !== 'auth/cancelled-popup-request') gate('Sign-in failed: ' + (e?.message || e), { error: true });
        }
      };
    });
  });
  account.email = user.email;
  account.signOut = async () => { await Au.signOut(auth); location.reload(); };

  try {
    fs = Fs.initializeFirestore(app, { localCache: Fs.persistentLocalCache({ tabManager: Fs.persistentMultipleTabManager() }) });
  } catch { fs = Fs.getFirestore(app); }

  // Check access once, so a Google account that isn't on the allowlist gets a clear message
  try { await Fs.getDocFromServer(Fs.doc(fs, 'campaigns', CAMPAIGN, 'meta', '_access')); }
  catch (e) {
    if (e?.code === 'permission-denied') {
      const el = gate(`${user.email} doesn't have access to this campaign. Ask the campaign owner to add it, or sign in with another account.`, { error: true });
      el.querySelector('.signin-btn').textContent = 'Use another account';
      el.querySelector('.signin-btn').onclick = account.signOut;
      return new Promise(() => {}); // stay on the sign-in screen
    }
    // offline or another error: carry on with the local cache
    console.warn(e);
  }
  hideGate();

  const ref = path => Fs.doc(fs, 'campaigns', CAMPAIGN, ...path.split('/'));
  return {
    collection: c => ({
      onSnapshot: (cb, err) => Fs.onSnapshot(Fs.collection(fs, 'campaigns', CAMPAIGN, c),
        snap => cb({ docs: snap.docs.filter(d => d.id !== '_access').map(d => ({ id: d.id, data: () => unpack(d) })) }), err),
    }),
    doc: path => ({
      set: v => Fs.setDoc(ref(path), pack(v)),
      delete: () => Fs.deleteDoc(ref(path)),
      // write only if the server has no such document (needs a connection)
      createIfMissing: v => Fs.runTransaction(fs, async t => { const s = await t.get(ref(path)); if (s.exists()) return false; t.set(ref(path), pack(v)); return true; }),
    }),
  };
}
