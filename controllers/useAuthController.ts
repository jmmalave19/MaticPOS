'use client';

import { useState, useEffect, useCallback } from 'react';
import { User } from 'firebase/auth';
import { AuthService } from '../services/auth.service';
import { UserProfile } from '../models/auth.model';

export function useAuthController() {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  useEffect(() => {
    const unsubscribe = AuthService.subscribeToAuthState((firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        const now = new Date().toISOString();
        setUserProfile({
          uid: firebaseUser.uid,
          email: (firebaseUser.email || '').toLowerCase(),
          displayName: firebaseUser.displayName || firebaseUser.email || 'Usuario',
          photoURL: firebaseUser.photoURL || undefined,
          createdAt: now,
          updatedAt: now,
        });
        setAuthReady(true);

        AuthService.upsertUserProfile(firebaseUser)
          .then((profile) => {
            setUserProfile(profile);
          })
          .catch((err) => {
            console.error('Error sincronizando perfil de usuario:', err);
          });
      } else {
        setUserProfile(null);
        setAuthReady(true);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    setIsSigningIn(true);
    try {
      const signedInUser = await AuthService.signInWithGoogle();
      setUser(signedInUser);
      return { success: true };
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message.includes('popup-closed-by-user')
          ? 'Inicio de sesión cancelado.'
          : err instanceof Error && err.message.includes('popup-blocked')
          ? 'El navegador bloqueó la ventana emergente. Permite ventanas emergentes para continuar.'
          : 'No se pudo iniciar sesión con Google. Intenta nuevamente.';
      return { success: false, error: msg };
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await AuthService.signOut();
    setUser(null);
    setUserProfile(null);
  }, []);

  return {
    user,
    userProfile,
    authReady,
    isSigningIn,
    isAuthenticated: !!user,
    signInWithGoogle,
    signOut,
  };
}
