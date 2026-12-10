import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { InventoryView } from '../../components/inventory/InventoryView';

export function InventoryRoute() {
  const navigate = useNavigate();
  const {
    storeCtrl,
    inventoryCtrl,
    globalSearchTerm,
    globalSearchBy,
    setProductToEdit,
    handleStartEditProduct,
  } = useAppContext();

  return (
    <InventoryView
      products={inventoryCtrl.products}
      onDeleteProduct={inventoryCtrl.deleteProduct}
      onEditProduct={handleStartEditProduct}
      onNavigateToAddProduct={() => {
        setProductToEdit(null);
        navigate('/agregar-producto');
      }}
      searchTerm={globalSearchTerm}
      searchBy={globalSearchBy}
      adjustments={inventoryCtrl.adjustments}
      onAdjustStock={storeCtrl.canAdjustInventory ? inventoryCtrl.adjustStock : undefined}
      canManageProducts={storeCtrl.canManageProducts}
      canAdjustStock={storeCtrl.canAdjustInventory}
      canDeleteProduct={storeCtrl.canManageProducts}
    />
  );
}
