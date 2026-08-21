import { useState } from 'react';
import { z } from 'zod';
import { X, AlertCircle } from 'lucide-react';
import './CustomerModal.css';

const phoneRegex = /^\d{10}$/;

const customerValidationSchema = z.object({
  name: z.string().trim().min(1, 'Customer Name is required'),
  phone: z
    .string()
    .trim()
    .min(1, 'Phone Number is required')
    .regex(phoneRegex, 'Phone Number must be exactly 10 digits'),
  email: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || z.string().email().safeParse(val).success, {
      message: 'Invalid email address format',
    }),
  gst_number: z.string().trim().optional(),
});

const CustomerModal = ({
  isOpen,
  onClose,
  onSubmit,
  customer = null,
  isSubmitting = false,
  apiError = null,
}) => {
  const [formData, setFormData] = useState({
    name: customer ? customer.name || '' : '',
    phone: customer ? customer.phone || '' : '',
    email: customer ? customer.email || '' : '',
    gst_number: customer ? customer.gst_number || '' : '',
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

    const result = customerValidationSchema.safeParse(formData);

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
      name: result.data.name,
      phone: result.data.phone,
      email: result.data.email ? result.data.email.toLowerCase() : undefined,
      gst_number: result.data.gst_number || undefined,
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-container" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <h2>{customer ? 'Edit Customer' : 'Add New Customer'}</h2>
          <button className="modal-close-btn" onClick={onClose} title="Close">
            <X size={18} />
          </button>
        </div>

        {/* Global API Error */}
        {apiError && (
          <div className="api-error-banner">
            <AlertCircle size={16} />
            <span>{typeof apiError === 'object' ? apiError.error || 'Validation Error' : apiError}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="modal-form">
          {/* Customer Name */}
          <div className="form-group">
            <label htmlFor="customer-name">
              Customer Name <span className="required-star">*</span>
            </label>
            <input
              id="customer-name"
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="e.g. Acme Garments"
              className={errors.name ? 'input-error' : ''}
              autoFocus
            />
            {errors.name && <span className="field-error-text">{errors.name}</span>}
          </div>

          {/* Phone Number & Email Row */}
          <div className="form-row-2col">
            <div className="form-group">
              <label htmlFor="customer-phone">
                Phone Number <span className="required-star">*</span>
              </label>
              <input
                id="customer-phone"
                type="text"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="10-digit mobile number"
                className={errors.phone ? 'input-error' : ''}
              />
              {errors.phone && <span className="field-error-text">{errors.phone}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="customer-email">Email Address</label>
              <input
                id="customer-email"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="e.g. contact@acme.com"
                className={errors.email ? 'input-error' : ''}
              />
              {errors.email && <span className="field-error-text">{errors.email}</span>}
            </div>
          </div>

          {/* GST Number */}
          <div className="form-group">
            <label htmlFor="customer-gst">GST Number (Optional)</label>
            <input
              id="customer-gst"
              type="text"
              name="gst_number"
              value={formData.gst_number}
              onChange={handleChange}
              placeholder="e.g. 24AAAAA0000A1Z5"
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
              {isSubmitting ? 'Saving...' : customer ? 'Update Customer' : 'Add Customer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CustomerModal;
