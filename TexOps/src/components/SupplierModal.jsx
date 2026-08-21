import { useState } from 'react';
import { z } from 'zod';
import { X, AlertCircle } from 'lucide-react';
import './SupplierModal.css';

const supplierValidationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Supplier Name is required')
    .max(150, 'Name must be 150 characters or less'),
  phone: z
    .string()
    .trim()
    .min(1, 'Phone Number is required')
    .regex(/^\d{10}$/, 'Phone number must be a valid 10-digit number'),
  email: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || val === '' || z.string().email().safeParse(val).success, {
      message: 'Please enter a valid email address',
    }),
  gst_number: z.string().trim().optional(),
});

const SupplierModal = ({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  isSubmitting = false,
  apiError = null,
}) => {
  const isEdit = !!initialData;

  const [formData, setFormData] = useState({
    name: initialData?.name || '',
    phone: initialData?.phone || '',
    email: initialData?.email || '',
    gst_number: initialData?.gst_number || '',
  });

  const [errors, setErrors] = useState({});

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

    const result = supplierValidationSchema.safeParse(formData);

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
      ...result.data,
      email: result.data.email ? result.data.email.toLowerCase() : result.data.email,
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-container" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <h2>{isEdit ? 'Edit Supplier' : 'Add New Supplier'}</h2>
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
          {/* Supplier Name */}
          <div className="form-group">
            <label htmlFor="supplier-name">
              Supplier Name <span className="required-star">*</span>
            </label>
            <input
              id="supplier-name"
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="e.g. Acme Fabrics Pvt Ltd"
              className={errors.name ? 'input-error' : ''}
              autoFocus
            />
            {errors.name && <span className="field-error-text">{errors.name}</span>}
          </div>

          {/* Phone Number */}
          <div className="form-group">
            <label htmlFor="supplier-phone">
              Phone Number <span className="required-star">*</span>
            </label>
            <input
              id="supplier-phone"
              type="text"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="10-digit mobile number (e.g. 9876543210)"
              className={errors.phone ? 'input-error' : ''}
              maxLength={10}
            />
            {errors.phone && <span className="field-error-text">{errors.phone}</span>}
          </div>

          {/* Email Address */}
          <div className="form-group">
            <label htmlFor="supplier-email">Email Address</label>
            <input
              id="supplier-email"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="e.g. contact@acmefabrics.com"
              className={errors.email ? 'input-error' : ''}
            />
            {errors.email && <span className="field-error-text">{errors.email}</span>}
          </div>

          {/* GST Number */}
          <div className="form-group">
            <label htmlFor="supplier-gst">GST Number</label>
            <input
              id="supplier-gst"
              type="text"
              name="gst_number"
              value={formData.gst_number}
              onChange={handleChange}
              placeholder="e.g. 24AAACA12341ZV"
              className={errors.gst_number ? 'input-error' : ''}
            />
            {errors.gst_number && <span className="field-error-text">{errors.gst_number}</span>}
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
              disabled={isSubmitting}
            >
              {isSubmitting
                ? isEdit
                  ? 'Updating...'
                  : 'Saving...'
                : isEdit
                ? 'Update Supplier'
                : 'Save Supplier'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SupplierModal;
