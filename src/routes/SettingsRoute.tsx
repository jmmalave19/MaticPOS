import { Navigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { SettingsView } from '../../components/settings/SettingsView';
import { StoresManagementSection } from '../../components/stores/StoresManagementSection';

export function SettingsRoute() {
  const {
    authCtrl,
    storeCtrl,
    settingsCtrl,
    handleDataRestored,
  } = useAppContext();

  if (!storeCtrl.canManageSettings && !storeCtrl.canManageOperators) {
    return <Navigate to="/pos" replace />;
  }

  return (
    <SettingsView
      settings={settingsCtrl.settings}
      isSyncingRate={settingsCtrl.isSyncingRate}
      onUpdateExchangeRate={settingsCtrl.updateExchangeRate}
      onSetExchangeRateMode={settingsCtrl.setExchangeRateMode}
      onSyncOfficialRate={settingsCtrl.syncOfficialRate}
      onUpdateCommission={settingsCtrl.updateCommission}
      onUpdateIvaSettings={settingsCtrl.updateIvaSettings}
      onUpdateCreditSettings={settingsCtrl.updateCreditSettings}
      onUpdateEnabledPaymentMethods={settingsCtrl.updateEnabledPaymentMethods}
      onDataRestored={handleDataRestored}
      formatBs={settingsCtrl.formatBs}
      userDisplayName={
        storeCtrl.activeOperatorName ||
        authCtrl.userProfile?.displayName ||
        authCtrl.user?.displayName ||
        undefined
      }
      userEmail={storeCtrl.isOwner ? authCtrl.userProfile?.email || authCtrl.user?.email || undefined : undefined}
      onSignOut={storeCtrl.isOwner ? authCtrl.signOut : undefined}
      canManageSettings={storeCtrl.canManageSettings}
      canManageStoresOrOperators={storeCtrl.isOwner || storeCtrl.canManageOperators}
      storesSection={
        <StoresManagementSection
          memberships={storeCtrl.memberships}
          activeStore={storeCtrl.activeStore}
          storeOperators={storeCtrl.storeOperators}
          canManageStores={storeCtrl.isOwner}
          activeOperatorId={storeCtrl.effectiveOperatorProfile?.id || null}
          onSelectStore={storeCtrl.selectStore}
          onCreateStore={storeCtrl.createStore}
          onUpdateStore={storeCtrl.updateStore}
          onCreateOperator={storeCtrl.createOperator}
          onUpdateOperator={storeCtrl.updateOperator}
          onDeleteOperator={storeCtrl.deleteOperator}
          onUpdateOwnerPasscode={storeCtrl.updateOwnerPasscode}
        />
      }
    />
  );
}
