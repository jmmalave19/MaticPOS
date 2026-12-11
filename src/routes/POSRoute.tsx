import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { POSView } from '../../components/pos/POSView';

export function POSRoute() {
  const navigate = useNavigate();
  const {
    authCtrl,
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

  const operatorName =
    storeCtrl.activeOperatorName ||
    authCtrl.userProfile?.displayName ||
    authCtrl.user?.displayName ||
    null;

  const handleOpenCashRegister = (initialBs: number, initialUsd: number) => {
    return sessionCtrl.openCashRegister(
      initialBs,
      initialUsd,
      operatorName || undefined,
      storeCtrl.activeOperatorId || undefined
    );
  };

  return (
    <POSView
      products={inventoryCtrl.products}
      categories={inventoryCtrl.categories}
      cart={posCtrl.cart}
      subtotalBs={posCtrl.subtotalBs}
      discountPercent={posCtrl.discountPercent}
      discountAmountBs={posCtrl.discountAmountBs}
      taxAmountBs={posCtrl.taxAmountBs}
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
      isCashRegisterOpen={sessionCtrl.isCashRegisterOpen}
      hasOperatorClosedRegisterToday={sessionCtrl.hasOperatorClosedRegisterToday}
      hasSessionClosedToday={sessionCtrl.hasSessionClosedToday}
      activeSession={sessionCtrl.activeSession}
      currentOperatorRegister={sessionCtrl.currentOperatorRegister}
      activeStore={storeCtrl.activeStore}
      operatorName={operatorName}
      onOpenCashRegister={handleOpenCashRegister}
      exchangeRateUsdToBs={settingsCtrl.settings.exchangeRateUsdToBs}
      customers={customerCtrl.customers}
      onSaveCustomer={customerCtrl.saveCustomer}
      settings={settingsCtrl.settings}
      searchTerm={globalSearchTerm}
      onSearchChange={setGlobalSearchTerm}
      canModifyInvoice={storeCtrl.canModifyInvoice}
    />
  );
}
