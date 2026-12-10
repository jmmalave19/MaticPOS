import { Navigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { DailySalesView } from '../../components/reports/DailySalesView';

export function DailySalesRoute() {
  const {
    storeCtrl,
    reportsCtrl,
    settingsCtrl,
    handleCancelSale,
  } = useAppContext();

  if (!storeCtrl.canViewReports) {
    return <Navigate to="/pos" replace />;
  }

  return (
    <DailySalesView
      sales={reportsCtrl.sales}
      selectedDate={reportsCtrl.selectedDate}
      onSelectDate={reportsCtrl.setSelectedDate}
      formatBs={settingsCtrl.formatBs}
      formatUsd={settingsCtrl.formatUsd}
      onCancelSale={handleCancelSale}
    />
  );
}
