'use client';

import React, { useState, useEffect } from 'react';
import { Store, ShieldCheck, LogIn, Loader2, Mail, Send } from 'lucide-react';
import { useToast } from '../ui/ToastContext';

interface LoginViewProps {
  onSignInWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  onSignInWithEmailLink?: (email: string) => Promise<{ success: boolean; error?: string }>;
  needsEmailForLink?: boolean;
  onConfirmEmailLink?: (email: string) => Promise<{ success: boolean; error?: string }>;
  emailLinkError?: string | null;
  isSigningIn: boolean;
}

export function LoginView({
  onSignInWithGoogle,
  onSignInWithEmailLink,
  needsEmailForLink = false,
  onConfirmEmailLink,
  emailLinkError = null,
  isSigningIn,
}: LoginViewProps) {
  const { success, error: toastError } = useToast();
  const [emailInput, setEmailInput] = useState('');
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailSentSuccess, setEmailSentSuccess] = useState(false);

  useEffect(() => {
    if (emailLinkError) {
      toastError(emailLinkError);
    }
  }, [emailLinkError, toastError]);

  const handleGoogleLogin = async () => {
    const res = await onSignInWithGoogle();
    if (!res.success && res.error) {
      toastError(res.error);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = emailInput.trim();
    if (!clean) {
      toastError('Ingresa tu correo electrónico.');
      return;
    }

    if (needsEmailForLink && onConfirmEmailLink) {
      setIsSendingEmail(true);
      const res = await onConfirmEmailLink(clean);
      setIsSendingEmail(false);
      if (!res.success && res.error) {
        toastError(res.error);
      }
      return;
    }

    if (!onSignInWithEmailLink) return;

    setIsSendingEmail(true);
    const res = await onSignInWithEmailLink(clean);
    setIsSendingEmail(false);

    if (res.success) {
      setEmailSentSuccess(true);
      success('¡Enlace de acceso enviado! Revisa tu bandeja de entrada (o spam) en el correo.');
    } else if (res.error) {
      toastError(res.error);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100/70 flex flex-col items-center justify-center px-4 py-8 text-slate-900 font-sans antialiased">
      <div className="w-full max-w-sm bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-7 shadow-xs space-y-5">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="w-11 h-11 rounded-xl bg-slate-900 flex items-center justify-center shadow-2xs">
            <Store className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">
              MaticPOS
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Inicia sesión para acceder a tu punto de venta e inventario.
            </p>
          </div>
        </div>

        {/* Sign-in with Google */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={isSigningIn}
          className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-800 text-xs font-semibold border border-slate-200 rounded-xl transition-colors shadow-2xs flex items-center justify-center gap-3 cursor-pointer select-none"
        >
          {isSigningIn && !isSendingEmail ? (
            <>
              <Loader2 className="w-4 h-4 text-slate-700 animate-spin" />
              <span>Conectando...</span>
            </>
          ) : (
            <>
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.13 0-5.78-2.11-6.73-4.96H1.19v3.15C3.17 21.36 7.23 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.27 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.61H1.19C.43 8.14 0 9.87 0 12s.43 3.86 1.19 5.39l4.08-3.15z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.23 0 3.17 2.64 1.19 6.61l4.08 3.15c.95-2.85 3.6-4.96 6.73-4.96z"
                />
              </svg>
              <span>Continuar con Google</span>
            </>
          )}
        </button>

        <div className="relative flex py-0.5 items-center">
          <div className="flex-grow border-t border-slate-200"></div>
          <span className="flex-shrink mx-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            o con tu correo
          </span>
          <div className="flex-grow border-t border-slate-200"></div>
        </div>

        {/* Sign-in with Email Link */}
        {emailSentSuccess && !needsEmailForLink ? (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-2">
            <p className="text-xs font-bold text-emerald-900">
              ¡Enlace enviado a {emailInput}!
            </p>
            <p className="text-[11px] text-emerald-700 leading-relaxed">
              Haz clic en el enlace de tu correo para iniciar sesión automáticamente.
            </p>
            <button
              type="button"
              onClick={() => setEmailSentSuccess(false)}
              className="text-[11px] font-semibold text-emerald-800 underline hover:text-emerald-950 cursor-pointer pt-1"
            >
              Reintentar / Otro correo
            </button>
          </div>
        ) : (
          <form onSubmit={handleEmailSubmit} className="space-y-3">
            {needsEmailForLink && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-800 leading-relaxed">
                Ingresa tu correo para confirmar el acceso.
              </div>
            )}
            <div>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="correo@ejemplo.com"
                  className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-800 font-medium text-slate-900"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSendingEmail || isSigningIn}
              className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold rounded-xl transition-colors shadow-2xs flex items-center justify-center gap-2 cursor-pointer select-none"
            >
              {isSendingEmail ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
                  <span>{needsEmailForLink ? 'Confirmando...' : 'Enviando enlace...'}</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5 text-white" />
                  <span>{needsEmailForLink ? 'Confirmar acceso' : 'Enviar enlace al correo'}</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
