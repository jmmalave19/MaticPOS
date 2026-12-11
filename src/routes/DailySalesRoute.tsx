import { useAppContext } from '../context/AppContext';
import { DailySalesView } from '../../components/reports/DailySalesView';

export function DailySalesRoute() {
  const {
    storeCtrl,
    reportsCtrl,
    settingsCtrl,
    handleCancelSale,
  } = useAppContext();

  return (
    <DailySalesView
      sales={reportsCtrl.sales}
      selectedDate={reportsCtrl.selectedDate}
      onSelectDate={reportsCtrl.setSelectedDate}
      formatBs={settingsCtrl.formatBs}
      formatUsd={settingsCtrl.formatUsd}
      onCancelSale={handleCancelSale}
      canCancelSale={storeCtrl.canProcessReturns}
      activeStore={storeCtrl.activeStore}
    />
  );
}
