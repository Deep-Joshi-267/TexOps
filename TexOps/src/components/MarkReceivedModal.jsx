import { useState } from 'react';
import { X, CheckCircle, AlertCircle } from 'lucide-react';
import './MarkReceivedModal.css';

const MarkReceivedModal = ({
  isOpen,
  onClose,
  onSubmit,
  purchase = null,
  isSubmitting = false,
  apiError = null,
}) => {
  const getTodayDate = () => new Date().toISOString().split('T')[0];

  const [receivedDate, setReceivedDate] = useState(getTodayDate());

  if (!isOpen || !purchase) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({
      received_date: receivedDate || getTodayDate(),
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-container mark-received-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <h2>Mark Purchase as Received</h2>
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
          <div className="purchase-info-summary">
            <div className="summary-row">
              <span className="summary-label">Item:</span>
              <span className="summary-val font-semibold">{purchase.item_name} ({purchase.quantity} {purchase.unit})</span>
            </div>
            <div className="summary-row">
              <span className="summary-label">Supplier:</span>
              <span className="summary-val">{purchase.supplier_name}</span>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="receive-date">
              Received Date <span className="required-star">*</span>
            </label>
            <input
              id="receive-date"
              type="date"
              value={receivedDate}
              onChange={(e) => setReceivedDate(e.target.value)}
              required
              autoFocus
            />
          </div>

          <p className="receive-help-text">
            Marking this purchase as received will automatically create a <strong>Purchase-sourced</strong> stock entry in <strong>Raw Inventory</strong>.
          </p>

          {/* Actions */}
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
              className="btn-primary btn-success-mark"
              disabled={isSubmitting}
            >
              <CheckCircle size={16} />
              <span>{isSubmitting ? 'Updating...' : 'Mark as Received'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default MarkReceivedModal;
