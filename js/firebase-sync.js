import { firebaseConfig, isFirebaseConfigured } from './firebase-config.js';
import { state, replaceState } from './store.js';
import { debounce } from './utils.js';

export async function initFirebaseSync() {
  const status = document.querySelector('#sync-status');
  if (!isFirebaseConfigured) {
    if (status) status.textContent = 'Local demo mode';
    return;
  }

  try {
    if (status) status.textContent = 'Connecting Firebase...';
    const [{ initializeApp }, firestore] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js')
    ]);
    const app = initializeApp(firebaseConfig);
    const db = firestore.getFirestore(app);
    const stateRef = firestore.doc(db, 'stockflow', 'main-state');
    let firstSnapshot = true;

    window.__stockflowFirebaseSave = debounce(async nextState => {
      try {
        await firestore.setDoc(stateRef, {
          state: JSON.stringify(nextState),
          updatedAt: firestore.serverTimestamp()
        });
        if (status) status.textContent = 'Firebase synced';
      } catch (error) {
        console.error('Firebase save failed', error);
        if (status) status.textContent = 'Firebase save failed';
      }
    }, 650);

    firestore.onSnapshot(stateRef, snapshot => {
      if (snapshot.exists()) {
        try {
          const remoteState = JSON.parse(snapshot.data().state);
          const localText = JSON.stringify(state);
          if (JSON.stringify(remoteState) !== localText) {
            replaceState(remoteState, { remote: true });
          }
        } catch (error) {
          console.error('Could not read Firebase StockFlow state', error);
        }
      } else if (firstSnapshot) {
        window.__stockflowFirebaseSave(state);
      }
      firstSnapshot = false;
      if (status) status.textContent = 'Firebase synced';
    }, error => {
      console.error('Firebase sync failed', error);
      if (status) status.textContent = 'Firebase sync failed';
    });
  } catch (error) {
    console.error('Firebase could not start. Local mode is still active.', error);
    if (status) status.textContent = 'Local mode · Firebase error';
  }
}
