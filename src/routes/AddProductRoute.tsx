import { useNavigate, Navigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { AddProductView } from '../../components/inventory/AddProductView';

export function AddProductRoute() {
  const navigate = useNavigate();
  const {
    storeCtrl,
    inventoryCtrl,
    settingsCtrl,
    productToEdit,
    setProductToEdit,
    barcodeForNewProduct,
  } = useAppContext();

  if (!storeCtrl.canManageProducts) {
    return <Navigate to="/inventario" replace />;
  }

  return (
    <AddProductView
      key={productToEdit ? `edit-${productToEdit.id}` : (barcodeForNewProduct || 'new-product')}
      productToEdit={productToEdit}
      products={inventoryCtrl.products}
      onAddProduct={inventoryCtrl.addProduct}
      onUpdateProduct={inventoryCtrl.updateProduct}
      onCancelEdit={() => {
        setProductToEdit(null);
        navigate('/inventario');
      }}
      exchangeRateUsdToBs={settingsCtrl.settings.exchangeRateUsdToBs}
      existingCategories={inventoryCtrl.categories}
      onNavigateToInventory={() => {
        setProductToEdit(null);
        navigate('/inventario');
      }}
      formatBs={settingsCtrl.formatBs}
      formatUsd={settingsCtrl.formatUsd}
      initialBarcode={barcodeForNewProduct}
      ivaSettings={settingsCtrl.settings.iva}
    />
  );
}
