import { useState } from 'react';
import { z } from 'zod';
import { X, AlertCircle } from 'lucide-react';
import CustomSelect from './common/CustomSelect';
import './ItemModal.css';

const itemValidationSchema = z.object({
  name: z.string().trim().min(1, 'Item Name is required').max(150, 'Name must be 150 characters or less'),
  category: z.enum(['raw_material', 'finished_good'], {
    errorMap: () => ({ message: 'Please select a valid category' }),
  }),
  unit: z.enum(['kg', 'g', 'pcs', 'meter', 'box'], {
    errorMap: () => ({ message: 'Please select a valid unit' }),
  }),
  reorder_level: z
    .number({ invalid_type_error: 'Reorder level must be a number' })
    .min(0, 'Reorder level cannot be negative'),
});

const categoryOptions = [
  { value: 'raw_material', label: 'Raw Material' },
  { value: 'finished_good', label: 'Finished Good' },
];

const unitOptions = [
  { value: 'kg', label: 'kg (Kilogram)' },
  { value: 'g', label: 'g (Gram)' },
  { value: 'pcs', label: 'pcs (Pieces)' },
  { value: 'meter', label: 'meter (Meters)' },
  { value: 'box', label: 'box (Boxes)' },
];

const ItemModal = ({ isOpen, onClose, onSubmit, initialData = null, isSubmitting = false, apiError = null }) => {
  const isEdit = !!initialData;

  const [formData, setFormData] = useState({
    name: initialData?.name || '',
    category: initialData?.category || 'raw_material',
    unit: initialData?.unit || 'kg',
    reorder_level: initialData?.reorder_level ?? 0,
  });

  const [errors, setErrors] = useState({});

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'number' ? (value === '' ? '' : Number(value)) : value,
    }));
    // Clear error for field being edited
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const handleCustomSelectChange = (name, val) => {
    setFormData((prev) => ({ ...prev, [name]: val }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrors({});

    // Zod validation
    const result = itemValidationSchema.safeParse(formData);

    if (!result.success) {
      const formattedErrors = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) {
          formattedErrors[err.path[0]] = err.message;
        }
      });
      setErrors(formattedErrors);
      return;
    }

    onSubmit(result.data);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-container" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{isEdit ? 'Edit Item' : 'Add New Item'}</h2>
          <button className="modal-close-btn" onClick={onClose} aria-label="Close modal">
            <X size={20} />
          </button>
        </div>

        {apiError && (
          <div className="api-error-banner">
            <AlertCircle size={18} />
            <span>{apiError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="modal-form">
          {/* Item Code (Edit Mode Only - Read-only) */}
          {isEdit && (
            <div className="form-group">
              <label htmlFor="item_code">Item Code</label>
              <input
                type="text"
                id="item_code"
                value={initialData.item_code}
                disabled
                className="input-disabled"
              />
              <span className="input-help">Auto-generated database code (read-only)</span>
            </div>
          )}

          {/* Item Name */}
          <div className="form-group">
            <label htmlFor="name">Item Name <span className="required-star">*</span></label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="e.g. Cotton Yarn 40s"
              className={errors.name ? 'input-error' : ''}
              autoFocus
            />
            {errors.name && <span className="field-error-text">{errors.name}</span>}
          </div>

          {/* Category Dropdown */}
          <div className="form-group">
            <label htmlFor="category">Category <span className="required-star">*</span></label>
            <CustomSelect
              id="category"
              value={formData.category}
              onChange={(val) => handleCustomSelectChange('category', val)}
              options={categoryOptions}
              error={!!errors.category}
            />
            {errors.category && <span className="field-error-text">{errors.category}</span>}
          </div>

          {/* Unit Dropdown */}
          <div className="form-group">
            <label htmlFor="unit">Unit of Measurement <span className="required-star">*</span></label>
            <CustomSelect
              id="unit"
              value={formData.unit}
              onChange={(val) => handleCustomSelectChange('unit', val)}
              options={unitOptions}
              error={!!errors.unit}
            />
            {errors.unit && <span className="field-error-text">{errors.unit}</span>}
          </div>

          {/* Reorder Level */}
          <div className="form-group">
            <label htmlFor="reorder_level">Reorder Level <span className="required-star">*</span></label>
            <input
              type="number"
              id="reorder_level"
              name="reorder_level"
              min="0"
              step="any"
              value={formData.reorder_level}
              onChange={handleChange}
              placeholder="0.00"
              className={errors.reorder_level ? 'input-error' : ''}
            />
            {errors.reorder_level && <span className="field-error-text">{errors.reorder_level}</span>}
            <span className="input-help">Trigger low stock alert when stock falls below this number</span>
          </div>

          {/* Modal Actions */}
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : isEdit ? 'Update Item' : 'Create Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ItemModal;
