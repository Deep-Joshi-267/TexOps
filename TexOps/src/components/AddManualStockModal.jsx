import { useState, useEffect } from 'react';
import { z } from 'zod';
import { X, AlertCircle } from 'lucide-react';
import CustomSelect from './common/CustomSelect';
import CustomDatePicker from './common/CustomDatePicker';
import './AddManualStockModal.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const manualStockValidationSchema = z.object({
  item_id: z.coerce.number().positive('Please select an item'),
  supplier_id: z.coerce.number().positive('Please select a supplier'),
  quantity: z.coerce
    .number({ invalid_type_error: 'Quantity must be a number' })
    .positive('Quantity must be greater than 0'),
  received_date: z.string().trim().min(1, 'Received Date is required'),
});

const AddManualStockModal = ({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting = false,
  apiError = null,
}) => {
  const [items, setItems] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loadingData, setLoadingData] = useState(true);

  const getTodayDate = () => new Date().toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    item_id: '',
    supplier_id: '',
    quantity: '',
    received_date: getTodayDate(),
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
            console.error('Error loading modal dropdown options:', err);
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

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrors({});

    const result = manualStockValidationSchema.safeParse(formData);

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
      received_date: result.data.received_date,
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-container" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <h2>Add Stock Manually</h2>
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
            <label htmlFor="manual-item">
              Raw Material Item <span className="required-star">*</span>
            </label>
            <CustomSelect
              id="manual-item"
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
            <label htmlFor="manual-supplier">
              Supplier <span className="required-star">*</span>
            </label>
            <CustomSelect
              id="manual-supplier"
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

          {/* Quantity Input */}
          <div className="form-group">
            <label htmlFor="manual-quantity">
              Quantity <span className="required-star">*</span>
            </label>
            <input
              id="manual-quantity"
              type="number"
              step="0.01"
              name="quantity"
              value={formData.quantity}
              onChange={handleChange}
              placeholder="Enter stock quantity (e.g. 100.00)"
              className={errors.quantity ? 'input-error' : ''}
            />
            {errors.quantity && <span className="field-error-text">{errors.quantity}</span>}
          </div>

          {/* Received Date Picker */}
          <div className="form-group">
            <label htmlFor="manual-date">
              Received Date <span className="required-star">*</span>
            </label>
            <CustomDatePicker
              id="manual-date"
              value={formData.received_date}
              onChange={(val) => handleChange({ target: { name: 'received_date', value: val } })}
              error={!!errors.received_date}
            />
            {errors.received_date && <span className="field-error-text">{errors.received_date}</span>}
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
              {isSubmitting ? 'Saving...' : 'Add Stock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddManualStockModal;
