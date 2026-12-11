import { Outlet, useLocation, useNavigate, Navigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { Header } from '../../components/layout/Header';
import { BottomNav, AppModule } from '../../components/layout/BottomNav';
import { AccountStoreBar } from '../../components/layout/AccountStoreBar';
import { LoginView } from '../../components/auth/LoginView';
import { TerminalLockView } from '../../components/auth/TerminalLockView';
import { StoreOnboardingView } from '../../components/stores/StoreOnboardingView';
import { Loader2 } from 'lucide-react';

export function RootLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    authCtrl,
    storeCtrl,
    inventoryCtrl,
    settingsCtrl,
    sessionCtrl,
    posCtrl,
    globalSearchTerm,
    setGlobalSearchTerm,
    globalSearchBy,
    setGlobalSearchBy,
    handleHeaderBarcodeScanned,
    handleSelectProductFromHeader,
  } = useAppContext();

  // 1. Esperando verificación de sesión o carga inicial de comercios
  if (!authCtrl.authReady || (authCtrl.isAuthenticated && !storeCtrl.membershipsLoaded)) {
    return (
      <div className="min-h-screen bg-slate-100/70 flex flex-col items-center justify-center gap-3 text-slate-700">
        <Loader2 className="w-6 h-6 text-slate-700 animate-spin" />
        <p className="text-xs font-medium text-slate-500">Cargando cuenta y comercios...</p>
      </div>
    );
  }

  // 2. Usuario no autenticado -> pantalla de login
  if (!authCtrl.isAuthenticated || !authCtrl.user) {
    return (
      <LoginView
        onSignInWithGoogle={authCtrl.signInWithGoogle}
        onSignInWithEmailLink={authCtrl.signInWithEmailLink}
        needsEmailForLink={authCtrl.needsEmailForLink}
        onConfirmEmailLink={authCtrl.confirmEmailLinkSignIn}
        emailLinkError={authCtrl.emailLinkError}
        isSigningIn={authCtrl.isSigningIn}
      />
    );
  }

  // 3. Usuario autenticado sin comercios configurados -> onboarding o aceptar invitación
  if (storeCtrl.memberships.length === 0 || !storeCtrl.activeStore) {
    return (
      <StoreOnboardingView
        userDisplayName={authCtrl.userProfile?.displayName || authCtrl.user.displayName || 'Usuario'}
        userEmail={authCtrl.userProfile?.email || authCtrl.user.email || ''}
        pendingInvites={storeCtrl.pendingInvites}
        onCreateStore={storeCtrl.createStore}
        onAcceptInvite={storeCtrl.acceptInvite}
        onSignOut={authCtrl.signOut}
      />
    );
  }

  // 4. Sistema bloqueado -> vista con operadores disponibles del comercio activo
  if (storeCtrl.isLocked) {
    return (
      <TerminalLockView
        activeStore={storeCtrl.activeStore}
        availableOperators={storeCtrl.availableOperators}
        onUnlockOperator={storeCtrl.verifyAndUnlockOperator}
        onSignOut={authCtrl.signOut}
      />
    );
  }

  const getActiveModule = (): AppModule => {
    const path = location.pathname;
    if (path.startsWith('/inventario')) return 'inventory';
    if (path.startsWith('/agregar-producto')) return 'add-product';
    if (path.startsWith('/reportes') || path.startsWith('/ventas-del-dia') || path.startsWith('/ventas')) return 'reports';
    if (path.startsWith('/ajustes')) return 'settings';
    return 'pos';
  };

  const activeModule = getActiveModule();

  // Bloqueo de rutas según privilegios asignados al perfil activo
  if (activeModule === 'pos' && !storeCtrl.canSell) {
    return <Navigate to="/inventario" replace />;
  }
  if (activeModule === 'add-product' && !storeCtrl.canManageProducts) {
    return <Navigate to="/inventario" replace />;
  }
  if (activeModule === 'settings' && !storeCtrl.canManageSettings && !storeCtrl.canManageOperators) {
    return <Navigate to={storeCtrl.canSell ? '/pos' : '/inventario'} replace />;
  }

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 flex flex-col font-sans antialiased selection:bg-slate-800 selection:text-white">
      {/* Barra de cuenta y selector de comercio activo */}
      <AccountStoreBar
        userDisplayName={
          storeCtrl.activeOperatorName ||
          authCtrl.userProfile?.displayName ||
          authCtrl.user.displayName ||
          'Usuario'
        }
        userEmail={
          storeCtrl.activeOperatorEmail ||
          authCtrl.userProfile?.email ||
          authCtrl.user.email ||
          ''
        }
        activeStore={storeCtrl.activeStore}
        activeRole={storeCtrl.activeRole}
        memberships={storeCtrl.memberships}
        pendingInvites={storeCtrl.pendingInvites}
        canSwitchStore={!storeCtrl.isOperatorOverride}
        onSelectStore={storeCtrl.selectStore}
        onAcceptInvite={storeCtrl.acceptInvite}
        onLockSystem={storeCtrl.lockSystem}
      />

      {/* Header transparente con buscador y lector de códigos de barra (solo en POS e Inventario) */}
      {activeModule !== 'reports' && activeModule !== 'settings' && activeModule !== 'add-product' && (
        <Header
          activeModule={activeModule}
          searchTerm={globalSearchTerm}
          onSearchChange={(val) => {
            setGlobalSearchTerm(val);
            if (val && activeModule !== 'pos' && activeModule !== 'inventory' && activeModule !== 'add-product') {
              navigate(storeCtrl.canSell ? '/pos' : '/inventario');
            }
          }}
          searchBy={globalSearchBy}
          onSearchByChange={setGlobalSearchBy}
          onBarcodeScanned={handleHeaderBarcodeScanned}
          products={inventoryCtrl.products}
          onSelectProduct={handleSelectProductFromHeader}
          exchangeRateUsdToBs={settingsCtrl.settings.exchangeRateUsdToBs}
          formatBs={settingsCtrl.formatBs}
          formatUsd={settingsCtrl.formatUsd}
        />
      )}

      {/* Main Module Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 pt-3 sm:pt-4">
        <Outlet />
      </main>

      {/* Ergonomic Navigation Bar filtered by user privileges */}
      <BottomNav
        activeModule={activeModule}
        cartCount={posCtrl.totalItemsCount}
        unsyncedCount={inventoryCtrl.unsyncedProductsCount}
        isDayOpen={sessionCtrl.isDayOpen}
        userRole={storeCtrl.activeRole}
        canAccessPos={storeCtrl.canSell}
        canAccessAddProduct={storeCtrl.canManageProducts}
        canAccessReports={true}
        canAccessSettings={storeCtrl.canManageSettings || storeCtrl.canManageOperators}
      />
    </div>
  );
}
