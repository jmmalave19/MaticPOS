import { useAppContext } from '../context/AppContext';
import { DailyReportsView } from '../../components/reports/DailyReportsView';

export function ReportsRoute() {
  const {
    authCtrl,
    storeCtrl,
    reportsCtrl,
    sessionCtrl,
    settingsCtrl,
    handleCancelSale,
  } = useAppContext();

  const activeOperatorName =
    storeCtrl.activeOperatorName ||
    authCtrl.userProfile?.displayName ||
    authCtrl.user?.displayName ||
    'Operador';

  return (
    <DailyReportsView
      dailySummary={reportsCtrl.dailySummary}
      allSales={reportsCtrl.sales}
      dailyAdjustments={reportsCtrl.dailyAdjustments}
      selectedDate={reportsCtrl.selectedDate}
      onSelectDate={reportsCtrl.setSelectedDate}
      formatBs={settingsCtrl.formatBs}
      formatUsd={settingsCtrl.formatUsd}
      onCancelSale={handleCancelSale}
      isOwner={storeCtrl.isOwner}
      canSell={storeCtrl.canSell}
      canManageWorkday={storeCtrl.canManageWorkday}
      canViewOtherReconciliations={storeCtrl.canViewOtherReconciliations}
      activeOperatorId={storeCtrl.activeOperatorId}
      activeOperatorName={activeOperatorName}
      isDayOpen={sessionCtrl.isDayOpen}
      isCashRegisterOpen={sessionCtrl.isCashRegisterOpen}
      hasOperatorClosedRegisterToday={sessionCtrl.hasOperatorClosedRegisterToday}
      currentOperatorRegister={sessionCtrl.currentOperatorRegister}
      hasSessionClosedToday={sessionCtrl.hasSessionClosedToday}
      activeSession={sessionCtrl.activeSession}
      sessions={sessionCtrl.sessions}
      onOpenDay={sessionCtrl.openDay}
      onCloseDay={sessionCtrl.closeDay}
      onGetReconciliationPreview={sessionCtrl.getOperatorReconciliationPreview}
      onCloseOperatorRegister={sessionCtrl.closeOperatorCashRegister}
    />
  );
}
