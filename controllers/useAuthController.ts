'use client';

import { useState, useEffect, useCallback } from 'react';
import { User } from 'firebase/auth';
import { AuthService } from '../services/auth.service';
import { UserProfile } from '../models/auth.model';

function formatEmailLinkError(err: unknown): string {
  const errCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : err instanceof Error
      ? err.message
      : '';
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';

  if (errCode.includes('unauthorized-domain')) {
    return `Dominio no autorizado en Firebase (${hostname}). Agrégalo en Authentication > Settings > Authorized domains.`;
  }
  if (errCode.includes('operation-not-allowed') || errCode.includes('admin-restricted-operation')) {
    return 'Habilita "Correo electrónico / contraseña" y la opción "Vínculo por correo electrónico (acceso sin contraseña)" en Firebase Authentication.';
  }
  if (errCode.includes('quota-exceeded')) {
    return 'Se alcanzó el límite diario de envíos de enlaces de correo en Firebase.';
  }
  if (errCode.includes('invalid-email')) {
    return 'El correo electrónico ingresado no es válido.';
  }
  if (errCode.includes('too-many-requests')) {
    return 'Demasiados intentos seguidos. Espera unos minutos antes de reintentar.';
  }
  if (errCode.includes('invalid-action-code') || errCode.includes('expired-action-code')) {
    return 'El enlace de acceso expiró o ya fue utilizado. Solicita uno nuevo.';
  }
  if (errCode.includes('network-request-failed')) {
    return 'Error de red al conectar con Firebase. Verifica tu conexión.';
  }
  return err instanceof Error ? err.message : 'No se pudo procesar el acceso por correo.';
}

export function useAuthController() {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(() => AuthService.hasPendingEmailLink());
  const [needsEmailForLink, setNeedsEmailForLink] = useState(false);
  const [emailLinkError, setEmailLinkError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    // Verificar si la app se abrió desde un enlace de correo (sign-in link)
    if (AuthService.hasPendingEmailLink()) {
      AuthService.completeEmailSignIn()
        .then((signedUser) => {
          if (!active) return;
          if (signedUser) {
            setUser(signedUser);
            setNeedsEmailForLink(false);
            setEmailLinkError(null);
          } else if (AuthService.hasPendingEmailLink()) {
            setNeedsEmailForLink(true);
          }
        })
        .catch((err) => {
          if (!active) return;
          setEmailLinkError(formatEmailLinkError(err));
          if (typeof window !== 'undefined' && window.history && window.history.replaceState) {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        })
        .finally(() => {
          if (active) setIsSigningIn(false);
        });
    }

    const unsubscribe = AuthService.subscribeToAuthState((firebaseUser) => {
      if (!active) return;
      setUser(firebaseUser);
      if (firebaseUser) {
        setNeedsEmailForLink(false);
        setEmailLinkError(null);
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
            if (active) setUserProfile(profile);
          })
          .catch((err) => {
            console.warn('No se pudo sincronizar perfil de usuario:', err);
          });
      } else {
        setUserProfile(null);
        setAuthReady(true);
      }
    });

    return () => {
      active = false;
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
      const errCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : err instanceof Error
          ? err.message
          : '';
      const hostname =
        typeof window !== 'undefined' ? window.location.hostname : '';

      const msg = errCode.includes('popup-closed-by-user')
        ? 'Inicio de sesión cancelado.'
        : errCode.includes('popup-blocked')
        ? 'El navegador bloqueó la ventana emergente. Permite ventanas emergentes para continuar.'
        : errCode.includes('unauthorized-domain')
        ? `Dominio no autorizado en Firebase (${hostname}). Agrégalo en Authentication > Settings > Authorized domains.`
        : errCode.includes('operation-not-allowed')
        ? 'El inicio de sesión con Google no está habilitado en tu proyecto de Firebase.'
        : errCode.includes('network-request-failed')
        ? 'Error de red al conectar con Firebase. Verifica tu conexión.'
        : 'No se pudo iniciar sesión con Google. Intenta nuevamente.';
      return { success: false, error: msg };
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signInWithEmailLink = useCallback(async (email: string): Promise<{ success: boolean; error?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { success: false, error: 'Ingresa un correo electrónico válido.' };
    }
    setIsSigningIn(true);
    setEmailLinkError(null);
    try {
      await AuthService.sendEmailLink(cleanEmail);
      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: formatEmailLinkError(err) };
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const confirmEmailLinkSignIn = useCallback(async (email: string): Promise<{ success: boolean; error?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { success: false, error: 'Ingresa el correo electrónico donde recibiste el enlace.' };
    }
    setIsSigningIn(true);
    setEmailLinkError(null);
    try {
      const signedUser = await AuthService.completeEmailSignIn(cleanEmail);
      if (signedUser) {
        setUser(signedUser);
        setNeedsEmailForLink(false);
        return { success: true };
      }
      return { success: false, error: 'El enlace de acceso no es válido o ya expiró.' };
    } catch (err: unknown) {
      return { success: false, error: formatEmailLinkError(err) };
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
    needsEmailForLink,
    emailLinkError,
    signInWithGoogle,
    signInWithEmailLink,
    confirmEmailLinkSignIn,
    signOut,
  };
}
