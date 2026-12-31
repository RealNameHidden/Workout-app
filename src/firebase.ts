import { initializeApp } from "firebase/app";
import { GoogleAuthProvider, getAuth, linkWithPopup, onIdTokenChanged, signInAnonymously, signInWithCredential, signInWithPopup, signOut, type AuthError, type User } from "firebase/auth";
import { collection, deleteDoc, doc, initializeFirestore, onSnapshot, persistentLocalCache, persistentMultipleTabManager, setDoc, type Unsubscribe } from "firebase/firestore";

export type WorkoutLog = {
  id?: string;
  date: string;
  session: string;
  exerciseId: string;
  weight: number | null;
  reps: number | null;
  /** Each finished set, in order. Empty when only a weight was picked; missing on logs from before set tracking. */
  setLog?: SetLog[];
};
/** `at` is when the set was finished, in ms. Only sets logged on the day itself have it. */
export type SetLog = { weight: number | null; reps: number | null; at?: number };

const firebaseConfig = {
  apiKey: "AIzaSyDF-k6YNKDU1RkzPw6m4zHBKfhQ-lJlynk",
  authDomain: "rep-quest-2095a.firebaseapp.com",
  projectId: "rep-quest-2095a",
  storageBucket: "rep-quest-2095a.firebasestorage.app",
  messagingSenderId: "201308389047",
  appId: "1:201308389047:web:fdb69d946ba63597855732",
};

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
// Kept on the device, so sets logged without signal sync later.
const database = initializeFirestore(firebaseApp, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
let userPromise: Promise<User> | undefined;

export type WorkoutAccount = {
  displayName: string | null;
  email: string | null;
  isAnonymous: boolean;
};

async function getWorkoutUser() {
  // Wait for the saved sign-in first: signInAnonymously would replace a Google account that is still loading.
  await auth.authStateReady();
  if (auth.currentUser) return auth.currentUser;
  userPromise ??= signInAnonymously(auth).then(({ user }) => user).catch((error) => { userPromise = undefined; throw error; });
  return userPromise;
}

export async function subscribeWorkoutLogs(
  onLogs: (logs: WorkoutLog[]) => void,
  onError: (error: Error) => void,
): Promise<Unsubscribe> {
  let stopSnapshot: Unsubscribe | undefined;
  const stopAuth = onIdTokenChanged(auth, (user) => {
    stopSnapshot?.();
    stopSnapshot = undefined;
    if (!user) { void getWorkoutUser().catch(onError); return; }
    stopSnapshot = onSnapshot(
      collection(database, "users", user.uid, "workoutLogs"),
      (snapshot) => {
        const logs = snapshot.docs.map((entry) => ({ id:entry.id, ...entry.data() } as WorkoutLog));
        logs.sort((a,b) => a.date.localeCompare(b.date));
        onLogs(logs);
      },
      (error) => onError(error),
    );
  });
  await getWorkoutUser();
  return () => { stopSnapshot?.(); stopAuth(); };
}

export function subscribeWorkoutAccount(onAccount: (account: WorkoutAccount | null) => void) {
  return onIdTokenChanged(auth, (user) => onAccount(user ? {
    displayName:user.displayName,
    email:user.email,
    isAnonymous:user.isAnonymous,
  } : null));
}

export async function signInWithGoogle() {
  const user = await getWorkoutUser();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt:"select_account" });
  try {
    if (user.isAnonymous) return (await linkWithPopup(user, provider)).user;
    return (await signInWithPopup(auth, provider)).user;
  } catch (error) {
    const authError = error as AuthError;
    const credential = GoogleAuthProvider.credentialFromError(authError);
    if (authError.code === "auth/credential-already-in-use" && credential) {
      return (await signInWithCredential(auth, credential)).user;
    }
    throw error;
  }
}

export async function signOutWorkoutAccount() {
  await signOut(auth);
  userPromise = undefined;
  await getWorkoutUser();
}

/** Resolves once the server has it. Without signal it stays pending, but the change is already kept on the device. */
export async function saveWorkoutEntry(entry: WorkoutLog) {
  const user = await getWorkoutUser();
  const { date, session, exerciseId, weight, reps, setLog } = entry;
  const reference = doc(database, "users", user.uid, "workoutLogs", `${date}_${session}_${exerciseId}`);
  if (weight === null && reps === null && !setLog?.length) await deleteDoc(reference);
  else await setDoc(reference, { date, session, exerciseId, weight, reps, ...(setLog ? { setLog } : {}) });
}
