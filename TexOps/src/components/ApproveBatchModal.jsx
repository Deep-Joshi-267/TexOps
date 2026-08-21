import { useState } from 'react';
import { X, CheckCircle, AlertCircle } from 'lucide-react';
import './ApproveBatchModal.css';

const ApproveBatchModal = ({
  isOpen,
  onClose,
  onSubmit,
  batch = null,
  isSubmitting = false,
  apiError = null,
}) => {
  const [outputQuantity, setOutputQuantity] = useState('');
  const [error, setError] = useState(null);

  if (!isOpen || !batch) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    setError(null);

    const num = Number(outputQuantity);
    if (isNaN(num) || num <= 0) {
      setError('Output quantity must be greater than 0');
      return;
    }

    onSubmit({
      output_quantity: num,
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-container approve-batch-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <h2>Approve Batch Production</h2>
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
          <div className="batch-info-summary">
            <div className="summary-row">
              <span className="summary-label">Batch No:</span>
              <span className="summary-val font-mono font-semibold text-code">{batch.batch_no}</span>
            </div>
            <div className="summary-row">
              <span className="summary-label">Output Item:</span>
              <span className="summary-val font-semibold">{batch.output_item_name}</span>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="approve-qty">
              Output Quantity ({batch.output_item_unit}) <span className="required-star">*</span>
            </label>
            <div className="input-with-unit">
              <input
                id="approve-qty"
                type="number"
                step="0.01"
                placeholder="Enter produced quantity"
                value={outputQuantity}
                onChange={(e) => {
                  setOutputQuantity(e.target.value);
                  if (error) setError(null);
                }}
                className={error ? 'input-error' : ''}
                autoFocus
              />
              <span className="unit-badge">{batch.output_item_unit}</span>
            </div>
            {error && <span className="field-error-text">{error}</span>}
          </div>

          <p className="approve-help-text">
            Approving this batch will complete production and automatically add <strong>{outputQuantity || '0'} {batch.output_item_unit}</strong> of <strong>"{batch.output_item_name}"</strong> to <strong>Processed Inventory</strong>.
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
              className="btn-primary btn-success-approve"
              disabled={isSubmitting}
            >
              <CheckCircle size={16} />
              <span>{isSubmitting ? 'Approving...' : 'Approve Batch'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ApproveBatchModal;
