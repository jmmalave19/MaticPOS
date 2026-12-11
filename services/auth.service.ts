import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
  User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isFirestoreOfflineError,
  OperationType,
} from '../lib/firebase';
import { UserProfile } from '../models/auth.model';

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') {
    return val;
  }
  return new Date().toISOString();
}

export class AuthService {
  private static inFlightUpserts = new Map<string, Promise<UserProfile>>();
  private static inFlightEmailSignIn: Promise<User | null> | null = null;
  private static completedEmailLinkHref: string | null = null;

  static subscribeToAuthState(callback: (user: User | null) => void) {
    return onAuthStateChanged(auth, callback);
  }

  static async signInWithGoogle(): Promise<User> {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  }

  static hasPendingEmailLink(): boolean {
    if (typeof window === 'undefined') return false;
    return isSignInWithEmailLink(auth, window.location.href);
  }

  static async sendEmailLink(email: string): Promise<void> {
    const cleanEmail = email.trim().toLowerCase();
    const redirectUrl = `${window.location.origin}${window.location.pathname}`;
    const actionCodeSettings = {
      url: redirectUrl,
      handleCodeInApp: true,
    };
    await sendSignInLinkToEmail(auth, cleanEmail, actionCodeSettings);
    window.localStorage.setItem('emailForSignIn', cleanEmail);
  }

  static async completeEmailSignIn(emailInput?: string): Promise<User | null> {
    if (typeof window === 'undefined') return null;
    const url = window.location.href;
    if (!isSignInWithEmailLink(auth, url)) {
      return null;
    }

    if (this.completedEmailLinkHref === url) {
      return auth.currentUser;
    }

    if (this.inFlightEmailSignIn) {
      return this.inFlightEmailSignIn;
    }

    const email = (emailInput || window.localStorage.getItem('emailForSignIn') || '')
      .trim()
      .toLowerCase();

    if (!email) {
      return null;
    }

    const run = async (): Promise<User | null> => {
      try {
        const result = await signInWithEmailLink(auth, email, url);
        this.completedEmailLinkHref = url;
        window.localStorage.removeItem('emailForSignIn');
        if (window.history && window.history.replaceState) {
          window.history.replaceState({}, document.title, window.location.pathname);
        }
        return result.user;
      } finally {
        this.inFlightEmailSignIn = null;
      }
    };

    this.inFlightEmailSignIn = run();
    return this.inFlightEmailSignIn;
  }

  static async signOut(): Promise<void> {
    await firebaseSignOut(auth);
  }

  static async upsertUserProfile(user: User): Promise<UserProfile> {
    const existingPromise = this.inFlightUpserts.get(user.uid);
    if (existingPromise) {
      return existingPromise;
    }

    const promise = this.performUpsertUserProfile(user).finally(() => {
      this.inFlightUpserts.delete(user.uid);
    });
    this.inFlightUpserts.set(user.uid, promise);
    return promise;
  }

  private static async performUpsertUserProfile(user: User): Promise<UserProfile> {
    const docPath = `users/${user.uid}`;
    const userRef = doc(db, 'users', user.uid);

    const email = (user.email || '').trim().toLowerCase().slice(0, 120);
    const displayName = (user.displayName || email.split('@')[0] || 'Usuario')
      .trim()
      .slice(0, 120);
    const rawPhoto = user.photoURL ? user.photoURL.trim() : '';
    const photoURL = rawPhoto && rawPhoto.length <= 500 ? rawPhoto : undefined;

    const nowIso = new Date().toISOString();
    const fallbackProfile: UserProfile = {
      uid: user.uid,
      email,
      displayName,
      photoURL,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    let existingSnap;
    try {
      existingSnap = await getDoc(userRef);
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        console.warn('Firestore sin conexión al leer perfil; usando sesión local temporal.');
        return fallbackProfile;
      }
      handleFirestoreError(error, OperationType.GET, docPath);
    }

    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      const unchanged =
        existingData.uid === user.uid &&
        existingData.email === email &&
        existingData.displayName === displayName &&
        (existingData.photoURL || undefined) === photoURL;

      if (unchanged) {
        return {
          uid: user.uid,
          email,
          displayName,
          photoURL,
          createdAt: toIsoString(existingData.createdAt),
          updatedAt: toIsoString(existingData.updatedAt),
        };
      }

      const updatePayload: Record<string, unknown> = {
        email,
        displayName,
        updatedAt: serverTimestamp(),
      };
      if (photoURL) {
        updatePayload.photoURL = photoURL;
      }

      try {
        await updateDoc(userRef, updatePayload);
        return {
          uid: user.uid,
          email,
          displayName,
          photoURL,
          createdAt: toIsoString(existingData.createdAt),
          updatedAt: new Date().toISOString(),
        };
      } catch (error) {
        if (isFirestoreOfflineError(error)) {
          console.warn('Firestore sin conexión al actualizar perfil; usando sesión local temporal.');
          return {
            uid: user.uid,
            email,
            displayName,
            photoURL,
            createdAt: toIsoString(existingData.createdAt),
            updatedAt: new Date().toISOString(),
          };
        }
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    } else {
      const createPayload: Record<string, unknown> = {
        uid: user.uid,
        email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoURL) {
        createPayload.photoURL = photoURL;
      }

      try {
        await setDoc(userRef, createPayload);
        const now = new Date().toISOString();
        return {
          uid: user.uid,
          email,
          displayName,
          photoURL,
          createdAt: now,
          updatedAt: now,
        };
      } catch (error) {
        if (isFirestoreOfflineError(error)) {
          console.warn('Firestore sin conexión al crear perfil; usando sesión local temporal.');
          return fallbackProfile;
        }
        handleFirestoreError(error, OperationType.CREATE, docPath);
      }
    }
  }
}
