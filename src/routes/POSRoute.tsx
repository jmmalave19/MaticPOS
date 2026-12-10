import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { POSView } from '../../components/pos/POSView';
import { useToast } from '../../components/ui/ToastContext';

export function POSRoute() {
  const navigate = useNavigate();
  const { success, error: toastError } = useToast();
  const {
    storeCtrl,
    inventoryCtrl,
    posCtrl,
    settingsCtrl,
    sessionCtrl,
    customerCtrl,
    currenciesList,
    globalSearchTerm,
    setGlobalSearchTerm,
  } = useAppContext();

  const handleStartDay = () => {
    if (storeCtrl.canViewReports) {
      navigate('/reportes');
      return;
    }
    const res = sessionCtrl.openDay(0, 0);
    if (res.success) {
      success('Jornada iniciada para registrar ventas.');
    } else if (res.error) {
      toastError(res.error);
    }
  };

  return (
    <POSView
      products={inventoryCtrl.products}
      categories={inventoryCtrl.categories}
      cart={posCtrl.cart}
      subtotalBs={posCtrl.subtotalBs}
      discountPercent={posCtrl.discountPercent}
      discountAmountBs={posCtrl.discountAmountBs}
      totalBs={posCtrl.totalBs}
      totalUsd={posCtrl.totalUsd}
      totalItemsCount={posCtrl.totalItemsCount}
      onAddToCart={posCtrl.addToCart}
      onUpdateQuantity={posCtrl.updateQuantity}
      onRemoveFromCart={posCtrl.removeFromCart}
      onClearCart={posCtrl.clearCart}
      onSetDiscountPercent={posCtrl.setDiscountPercent}
      onCompleteSale={posCtrl.completeSale}
      lastCompletedSale={posCtrl.lastCompletedSale}
      onCloseReceipt={() => posCtrl.setLastCompletedSale(null)}
      baseCurrency={currenciesList[0]}
      activeDisplayCurrency={currenciesList[0]}
      currencies={currenciesList}
      formatAmount={(amt) => settingsCtrl.formatBs(amt)}
      convertFromBase={(amt) => amt}
      formatBs={settingsCtrl.formatBs}
      formatUsd={settingsCtrl.formatUsd}
      onNavigateToInventory={() => navigate('/inventario')}
      onNavigateToAddProduct={() => navigate('/agregar-producto')}
      isDayOpen={sessionCtrl.isDayOpen}
      hasSessionClosedToday={sessionCtrl.hasSessionClosedToday}
      onStartDayClick={handleStartDay}
      exchangeRateUsdToBs={settingsCtrl.settings.exchangeRateUsdToBs}
      customers={customerCtrl.customers}
      onSaveCustomer={customerCtrl.saveCustomer}
      settings={settingsCtrl.settings}
      searchTerm={globalSearchTerm}
      onSearchChange={setGlobalSearchTerm}
    />
  );
}
