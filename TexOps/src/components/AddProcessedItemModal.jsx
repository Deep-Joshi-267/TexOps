import { useState, useEffect } from 'react';
import { z } from 'zod';
import { X, AlertCircle } from 'lucide-react';
import CustomSelect from './common/CustomSelect';
import CustomDatePicker from './common/CustomDatePicker';
import './AddProcessedItemModal.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const processedItemValidationSchema = z.object({
  item_id: z.coerce.number().positive('Please select an output item'),
  quantity: z.coerce
    .number({ invalid_type_error: 'Quantity must be a number' })
    .positive('Quantity must be greater than 0'),
  received_date: z.string().trim().min(1, 'Received Date is required'),
});

const AddProcessedItemModal = ({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting = false,
  apiError = null,
}) => {
  const [items, setItems] = useState([]);
  const [loadingData, setLoadingData] = useState(true);

  const getTodayDate = () => new Date().toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    item_id: '',
    quantity: '',
    received_date: getTodayDate(),
  });

  const [selectedItemUnit, setSelectedItemUnit] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    let ignore = false;
    if (isOpen) {
      const fetchFinishedGoods = async () => {
        try {
          const res = await fetch(`${API_BASE}/api/items?category=finished_good`);
          if (!ignore && res.ok) {
            const data = await res.json();
            setItems(data);
          }
        } catch (err) {
          if (!ignore) {
            console.error('Error fetching finished goods for modal:', err);
          }
        } finally {
          if (!ignore) {
            setLoadingData(false);
          }
        }
      };

      fetchFinishedGoods();
    }
    return () => {
      ignore = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleItemChange = (e) => {
    const selectedId = e.target.value;
    setFormData((prev) => ({ ...prev, item_id: selectedId }));
    if (errors.item_id) {
      setErrors((prev) => ({ ...prev, item_id: null }));
    }

    const found = items.find((item) => String(item.id) === String(selectedId));
    setSelectedItemUnit(found ? found.unit : '');
  };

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

    const result = processedItemValidationSchema.safeParse(formData);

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
      quantity: Number(result.data.quantity),
      received_date: result.data.received_date,
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-container" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <h2>Add Processed Item Manually</h2>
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
          {/* Output Item Dropdown */}
          <div className="form-group">
            <label htmlFor="processed-item">
              Output Item <span className="required-star">*</span>
            </label>
            <CustomSelect
              id="processed-item"
              value={formData.item_id}
              onChange={(val) => handleItemChange({ target: { name: 'item_id', value: val } })}
              options={items.map((item) => ({
                value: item.id,
                label: `${item.name} (${item.item_code})`,
              }))}
              placeholder={loadingData ? 'Loading finished goods...' : '-- Select Finished Good Item --'}
              disabled={loadingData}
              error={!!errors.item_id}
            />
            {errors.item_id && <span className="field-error-text">{errors.item_id}</span>}
          </div>

          {/* Quantity and Read-Only Unit Row */}
          <div className="form-row-2col">
            <div className="form-group">
              <label htmlFor="processed-quantity">
                Quantity <span className="required-star">*</span>
              </label>
              <input
                id="processed-quantity"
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

            <div className="form-group">
              <label htmlFor="processed-unit">Unit</label>
              <input
                id="processed-unit"
                type="text"
                value={selectedItemUnit || '—'}
                readOnly
                className="read-only-input"
                title="Unit is populated automatically from the selected item"
              />
            </div>
          </div>

          {/* Received Date Picker */}
          <div className="form-group">
            <label htmlFor="processed-date">
              Received Date <span className="required-star">*</span>
            </label>
            <CustomDatePicker
              id="processed-date"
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
              {isSubmitting ? 'Saving...' : 'Add Processed Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddProcessedItemModal;
