import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  isValidFirestoreId,
  sanitizeDisplayName,
  sanitizeOwnedItemIds,
  sanitizePhotoUrl,
} from '../game/firestoreValidators';
import { INITIAL_PROFILE, loadProfile } from '../game/economy';
import type { PlayerProfile } from '../game/types';

export interface UserPublicBadge {
  uid: string;
  displayName: string;
  photoURL: string;
  wins: number;
  losses: number;
}

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserPublicBadge | null;
  authBusy: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutAccount: () => Promise<void>;
  syncEconomyToCloud: (next: PlayerProfile) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserPublicBadge | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const ensurePlayerDocuments = useCallback(async (firebaseUser: User) => {
    const uid = firebaseUser.uid;
    if (!isValidFirestoreId(uid)) return;

    const displayName = sanitizeDisplayName(
      firebaseUser.displayName,
      firebaseUser.email?.split('@')[0] || 'Weaver'
    );
    const photoURL = sanitizePhotoUrl(firebaseUser.photoURL);
    const email = (firebaseUser.email ?? '').slice(0, 254);

    const userDocRef = doc(db, 'users', uid);
    const publicDocRef = doc(db, 'publicProfiles', uid);

    let userSnap;
    try {
      userSnap = await getDoc(userDocRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${uid}`);
    }

    let publicSnap;
    try {
      publicSnap = await getDoc(publicDocRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `publicProfiles/${uid}`);
    }

    if (!userSnap.exists() || !publicSnap.exists()) {
      const localEconomies = loadProfile();
      const batch = writeBatch(db);
      if (!userSnap.exists()) {
        batch.set(userDocRef, {
          uid,
          email: email || `${uid}@player.local`,
          displayName,
          photoURL,
          pearls: localEconomies.pearls ?? INITIAL_PROFILE.pearls,
          unopenedPacks: localEconomies.unopenedPacks ?? 0,
          packsOpened: localEconomies.packsOpened ?? 0,
          ownedItemIds: sanitizeOwnedItemIds(localEconomies.ownedItemIds),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      if (!publicSnap.exists()) {
        batch.set(publicDocRef, {
          uid,
          displayName,
          photoURL,
          wins: 0,
          losses: 0,
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
      }
      setProfile({
        uid,
        displayName,
        photoURL,
        wins: 0,
        losses: 0,
      });
      return;
    }

    const publicData = publicSnap.data();
    setProfile({
      uid,
      displayName: sanitizeDisplayName(
        typeof publicData.displayName === 'string'
          ? publicData.displayName
          : displayName
      ),
      photoURL: sanitizePhotoUrl(
        typeof publicData.photoURL === 'string' ? publicData.photoURL : photoURL
      ),
      wins: typeof publicData.wins === 'number' ? publicData.wins : 0,
      losses: typeof publicData.losses === 'number' ? publicData.losses : 0,
    });
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setAuthReady(true);
        return;
      }

      const fallbackName = sanitizeDisplayName(
        nextUser.displayName,
        nextUser.email?.split('@')[0] || 'Weaver'
      );
      setProfile({
        uid: nextUser.uid,
        displayName: fallbackName,
        photoURL: sanitizePhotoUrl(nextUser.photoURL),
        wins: 0,
        losses: 0,
      });
      setAuthReady(true);
      void ensurePlayerDocuments(nextUser).catch((err) => {
        console.error(err);
      });
    });

    return () => unsub();
  }, [ensurePlayerDocuments]);

  const signInWithGoogle = useCallback(async () => {
    if (authBusy) return;
    setAuthBusy(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        await ensurePlayerDocuments(cred.user);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  }, [authBusy, ensurePlayerDocuments]);

  const signOutAccount = useCallback(async () => {
    if (authBusy) return;
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOut(auth);
      setProfile(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign out.';
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  }, [authBusy]);

  const syncEconomyToCloud = useCallback(
    async (next: PlayerProfile) => {
      const uid = user?.uid;
      if (!uid || !isValidFirestoreId(uid)) return;
      const userDocRef = doc(db, 'users', uid);
      try {
        await updateDoc(userDocRef, {
          pearls: Math.max(0, Math.min(1_000_000, Math.round(next.pearls))),
          unopenedPacks: Math.max(
            0,
            Math.min(1000, Math.round(next.unopenedPacks))
          ),
          packsOpened: Math.max(
            0,
            Math.min(100_000, Math.round(next.packsOpened))
          ),
          ownedItemIds: sanitizeOwnedItemIds(next.ownedItemIds),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [user?.uid]
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        authBusy,
        authError,
        signInWithGoogle,
        signOutAccount,
        syncEconomyToCloud,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
