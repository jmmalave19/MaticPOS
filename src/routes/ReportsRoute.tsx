import { Navigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { DailyReportsView } from '../../components/reports/DailyReportsView';

export function ReportsRoute() {
  const {
    storeCtrl,
    reportsCtrl,
    sessionCtrl,
    settingsCtrl,
    handleCancelSale,
  } = useAppContext();

  if (!storeCtrl.canViewReports) {
    return <Navigate to="/pos" replace />;
  }

  return (
    <DailyReportsView
      dailySummary={reportsCtrl.dailySummary}
      dailyAdjustments={reportsCtrl.dailyAdjustments}
      selectedDate={reportsCtrl.selectedDate}
      onSelectDate={reportsCtrl.setSelectedDate}
      formatBs={settingsCtrl.formatBs}
      formatUsd={settingsCtrl.formatUsd}
      onCancelSale={handleCancelSale}
      isDayOpen={sessionCtrl.isDayOpen}
      hasSessionClosedToday={sessionCtrl.hasSessionClosedToday}
      activeSession={sessionCtrl.activeSession}
      sessions={sessionCtrl.sessions}
      onOpenDay={sessionCtrl.openDay}
      onCloseDay={sessionCtrl.closeDay}
    />
  );
}
