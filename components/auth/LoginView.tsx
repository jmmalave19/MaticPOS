'use client';

import React from 'react';
import { Store, ShieldCheck, LogIn, Loader2 } from 'lucide-react';
import { useToast } from '../ui/ToastContext';

interface LoginViewProps {
  onSignInWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  isSigningIn: boolean;
}

export function LoginView({ onSignInWithGoogle, isSigningIn }: LoginViewProps) {
  const { error: toastError } = useToast();

  const handleLogin = async () => {
    const res = await onSignInWithGoogle();
    if (!res.success && res.error) {
      toastError(res.error);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100/70 flex flex-col items-center justify-center px-4 py-8 text-slate-900">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 flex items-center justify-center shadow-xs">
            <Store className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              StockVenta
            </h1>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Administra tus comercios, inventario, punto de venta y operadores desde tu cuenta.
            </p>
          </div>
        </div>

        {/* Access Summary */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2.5 text-xs text-slate-600">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-slate-900 block">
                Propietarios y Operadores
              </span>
              <span className="text-[11px] text-slate-500 block mt-0.5 leading-relaxed">
                Configura uno o varios comercios como propietario o inicia sesión con tu correo autorizado si fuiste invitado como operador de ventas e inventario.
              </span>
            </div>
          </div>
        </div>

        {/* Sign-in Action */}
        <button
          type="button"
          onClick={handleLogin}
          disabled={isSigningIn}
          className="w-full py-3 px-4 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-sm font-semibold rounded-xl transition-colors shadow-xs flex items-center justify-center gap-2.5 cursor-pointer"
        >
          {isSigningIn ? (
            <>
              <Loader2 className="w-4 h-4 text-white animate-spin" />
              <span>Conectando...</span>
            </>
          ) : (
            <>
              <LogIn className="w-4 h-4 text-white" />
              <span>Continuar con Google</span>
            </>
          )}
        </button>

        <p className="text-[11px] text-center text-slate-400 leading-relaxed">
          Tus datos quedan aislados por comercio y protegidos por tu sesión autenticada.
        </p>
      </div>
    </div>
  );
}
