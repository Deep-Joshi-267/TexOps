import { useState, useEffect } from 'react';
import { z } from 'zod';
import { X, AlertCircle } from 'lucide-react';
import CustomSelect from './common/CustomSelect';
import CustomDatePicker from './common/CustomDatePicker';
import './PurchaseModal.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const purchaseValidationSchema = z.object({
  item_id: z.coerce.number().positive('Please select a raw material item'),
  supplier_id: z.coerce.number().positive('Please select a supplier'),
  quantity: z.coerce
    .number({ invalid_type_error: 'Quantity must be a number' })
    .positive('Quantity must be greater than 0'),
  unit_cost: z.coerce
    .number({ invalid_type_error: 'Unit cost must be a number' })
    .min(0, 'Unit cost must be greater than or equal to 0'),
  order_date: z.string().trim().min(1, 'Order Date is required'),
});

const formatINRPreview = (amount) => {
  if (isNaN(amount) || amount < 0) return '₹0.00';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
};

const PurchaseModal = ({
  isOpen,
  onClose,
  onSubmit,
  editingPurchase = null,
  isSubmitting = false,
  apiError = null,
}) => {
  const [items, setItems] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loadingData, setLoadingData] = useState(true);

  const getTodayDate = () => new Date().toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    item_id: editingPurchase ? String(editingPurchase.item_id) : '',
    supplier_id: editingPurchase ? String(editingPurchase.supplier_id) : '',
    quantity: editingPurchase ? String(editingPurchase.quantity) : '',
    unit_cost: editingPurchase ? String(editingPurchase.unit_cost) : '',
    order_date: editingPurchase && editingPurchase.order_date
      ? new Date(editingPurchase.order_date).toISOString().split('T')[0]
      : getTodayDate(),
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    let ignore = false;
    if (isOpen) {
      const fetchDropdownData = async () => {
        try {
          const [itemsRes, suppliersRes] = await Promise.all([
            fetch(`${API_BASE}/api/items?category=raw_material`),
            fetch(`${API_BASE}/api/suppliers`),
          ]);

          if (!ignore) {
            if (itemsRes.ok) {
              const itemsData = await itemsRes.json();
              setItems(itemsData);
            }
            if (suppliersRes.ok) {
              const suppliersData = await suppliersRes.json();
              setSuppliers(suppliersData);
            }
            setLoadingData(false);
          }
        } catch (err) {
          if (!ignore) {
            console.error('Error loading dropdown options:', err);
            setLoadingData(false);
          }
        }
      };

      fetchDropdownData();
    }
    return () => {
      ignore = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const calculatedTotalPrice = 
    Number(formData.quantity || 0) * Number(formData.unit_cost || 0);

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrors({});

    const result = purchaseValidationSchema.safeParse(formData);

    if (!result.success) {
      const fieldErrors = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) {
          fieldErrors[err.path[0]] = err.message;
        }
      });
      setErrors(fieldErrors);
      return;
    }

    onSubmit({
      item_id: Number(result.data.item_id),
      supplier_id: Number(result.data.supplier_id),
      quantity: Number(result.data.quantity),
      unit_cost: Number(result.data.unit_cost),
      order_date: result.data.order_date,
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-container" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <h2>{editingPurchase ? 'Edit Purchase Order' : 'Add Purchase Order'}</h2>
          <button className="modal-close-btn" onClick={onClose} title="Close">
            <X size={18} />
          </button>
        </div>

        {/* Global API Error */}
        {apiError && (
          <div className="api-error-banner">
            <AlertCircle size={16} />
            <span>{apiError}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="modal-form">
          {/* Item Dropdown */}
          <div className="form-group">
            <label htmlFor="purchase-item">
              Raw Material Item <span className="required-star">*</span>
            </label>
            <CustomSelect
              id="purchase-item"
              value={formData.item_id}
              onChange={(val) => handleChange({ target: { name: 'item_id', value: val } })}
              options={items.map((item) => ({
                value: item.id,
                label: `${item.name} (${item.item_code}) — ${item.unit}`,
              }))}
              placeholder={loadingData ? 'Loading items...' : '-- Select Raw Material Item --'}
              disabled={loadingData}
              error={!!errors.item_id}
            />
            {errors.item_id && <span className="field-error-text">{errors.item_id}</span>}
          </div>

          {/* Supplier Dropdown */}
          <div className="form-group">
            <label htmlFor="purchase-supplier">
              Supplier <span className="required-star">*</span>
            </label>
            <CustomSelect
              id="purchase-supplier"
              value={formData.supplier_id}
              onChange={(val) => handleChange({ target: { name: 'supplier_id', value: val } })}
              options={suppliers.map((sup) => ({
                value: sup.id,
                label: `${sup.name} ${sup.phone ? `(${sup.phone})` : ''}`,
              }))}
              placeholder={loadingData ? 'Loading suppliers...' : '-- Select Supplier --'}
              disabled={loadingData}
              error={!!errors.supplier_id}
            />
            {errors.supplier_id && <span className="field-error-text">{errors.supplier_id}</span>}
          </div>

          {/* Quantity and Unit Cost Row */}
          <div className="form-row-2col">
            <div className="form-group">
              <label htmlFor="purchase-quantity">
                Quantity <span className="required-star">*</span>
              </label>
              <input
                id="purchase-quantity"
                type="number"
                step="0.01"
                name="quantity"
                value={formData.quantity}
                onChange={handleChange}
                placeholder="e.g. 500"
                className={errors.quantity ? 'input-error' : ''}
              />
              {errors.quantity && <span className="field-error-text">{errors.quantity}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="purchase-unit-cost">
                Unit Cost (₹) <span className="required-star">*</span>
              </label>
              <input
                id="purchase-unit-cost"
                type="number"
                step="0.01"
                name="unit_cost"
                value={formData.unit_cost}
                onChange={handleChange}
                placeholder="Cost per unit"
                className={errors.unit_cost ? 'input-error' : ''}
              />
              {errors.unit_cost && <span className="field-error-text">{errors.unit_cost}</span>}
            </div>
          </div>

          {/* Total Price Preview Badge */}
          <div className="total-preview-card">
            <span className="preview-label">Total Price Preview:</span>
            <span className="preview-value">{formatINRPreview(calculatedTotalPrice)}</span>
          </div>

          {/* Order Date Picker */}
          <div className="form-group">
            <label htmlFor="purchase-order-date">
              Order Date <span className="required-star">*</span>
            </label>
            <CustomDatePicker
              id="purchase-order-date"
              value={formData.order_date}
              onChange={(val) => handleChange({ target: { name: 'order_date', value: val } })}
              error={!!errors.order_date}
            />
            {errors.order_date && <span className="field-error-text">{errors.order_date}</span>}
          </div>

          {/* Modal Actions */}
          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={isSubmitting || loadingData}
            >
              {isSubmitting ? 'Saving...' : editingPurchase ? 'Update Purchase' : 'Add Purchase'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PurchaseModal;
