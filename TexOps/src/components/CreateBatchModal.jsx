import { useState, useEffect } from 'react';
import { z } from 'zod';
import { X, Plus, Trash2, AlertCircle } from 'lucide-react';
import './CreateBatchModal.css';

const materialRowSchema = z.object({
  raw_inventory_id: z.coerce.number().positive('Please select a raw material'),
  quantity_used: z.coerce
    .number({ invalid_type_error: 'Quantity must be a number' })
    .positive('Quantity used must be greater than 0'),
});

const batchFormValidationSchema = z.object({
  output_item_id: z.coerce.number().positive('Please select an output item'),
  batch_date: z.string().trim().min(1, 'Batch Date is required'),
  materials: z.array(materialRowSchema).min(1, 'At least one material is required'),
});

const CreateBatchModal = ({
  isOpen,
  onClose,
  onSubmit,
  editingBatch = null,
  isSubmitting = false,
  apiError = null,
}) => {
  const [outputItems, setOutputItems] = useState([]);
  const [rawInventoryOptions, setRawInventoryOptions] = useState([]);
  const [loadingData, setLoadingData] = useState(true);

  const getTodayDate = () => new Date().toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    output_item_id: editingBatch ? String(editingBatch.output_item_id) : '',
    batch_date: editingBatch && editingBatch.batch_date
      ? new Date(editingBatch.batch_date).toISOString().split('T')[0]
      : getTodayDate(),
    materials: editingBatch && editingBatch.materials && editingBatch.materials.length > 0
      ? editingBatch.materials.map((m) => ({
          raw_inventory_id: String(m.raw_inventory_id),
          quantity_used: String(m.quantity_used),
          source_filter: 'All',
        }))
      : [{ raw_inventory_id: '', quantity_used: '', source_filter: 'All' }],
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    let ignore = false;
    if (isOpen) {
      const fetchModalData = async () => {
        try {
          const rawInvUrl = editingBatch && editingBatch.id
            ? `http://localhost:5000/api/raw-inventory/available?exclude_batch_id=${editingBatch.id}`
            : 'http://localhost:5000/api/raw-inventory/available';

          const [itemsRes, rawInvRes] = await Promise.all([
            fetch('http://localhost:5000/api/items?category=finished_good'),
            fetch(rawInvUrl),
          ]);

          if (!ignore) {
            if (itemsRes.ok) {
              const itemsData = await itemsRes.json();
              setOutputItems(itemsData);
            }

            if (rawInvRes.ok) {
              const rawInvData = await rawInvRes.json();
              setRawInventoryOptions(rawInvData);
            }
          }
        } catch (err) {
          if (!ignore) {
            console.error('Error fetching batch modal data:', err);
          }
        } finally {
          if (!ignore) {
            setLoadingData(false);
          }
        }
      };

      fetchModalData();
    }
    return () => {
      ignore = true;
    };
  }, [isOpen, editingBatch]);

  if (!isOpen) return null;

  // Derive server-side field errors from apiError details
  const serverFieldErrors = {};
  if (apiError && typeof apiError === 'object' && Array.isArray(apiError.details)) {
    apiError.details.forEach((det) => {
      formData.materials.forEach((mat, mIdx) => {
        if (String(mat.raw_inventory_id) === String(det.raw_inventory_id)) {
          serverFieldErrors[`materials_${mIdx}_quantity_used`] =
            det.message || `Only ${det.available} ${det.unit} available, you entered ${det.requested} ${det.unit}`;
        }
      });
    });
  }

  const getFieldError = (key) => errors[key] || serverFieldErrors[key];

  // Calculate dynamic available quantity for a raw material option in a specific row index
  // based on base stock minus quantities allocated in preceding rows.
  const computeDynamicAvailable = (rawInvId, currentRowIdx) => {
    const opt = rawInventoryOptions.find((o) => String(o.id) === String(rawInvId));
    if (!opt) return 0;

    const dbAvail = parseFloat(opt.available_qty) || 0;
    let precedingUsed = 0;

    for (let i = 0; i < currentRowIdx; i++) {
      if (String(formData.materials[i].raw_inventory_id) === String(rawInvId)) {
        const num = parseFloat(formData.materials[i].quantity_used);
        if (!isNaN(num) && num > 0) {
          precedingUsed += num;
        }
      }
    }

    return Math.max(0, dbAvail - precedingUsed);
  };

  // Live real-time validation helper for keystrokes
  const validateLiveMaterials = (materialsList) => {
    const liveErrors = {};
    let hasOverLimit = false;

    materialsList.forEach((mat, idx) => {
      const rawId = String(mat.raw_inventory_id);
      const typedQty = parseFloat(mat.quantity_used);

      if (rawId && !isNaN(typedQty) && typedQty > 0) {
        const opt = rawInventoryOptions.find((o) => String(o.id) === rawId);
        if (opt) {
          const dbAvail = parseFloat(opt.available_qty) || 0;
          let precedingUsed = 0;

          for (let i = 0; i < idx; i++) {
            if (String(materialsList[i].raw_inventory_id) === rawId) {
              const prevQty = parseFloat(materialsList[i].quantity_used);
              if (!isNaN(prevQty) && prevQty > 0) {
                precedingUsed += prevQty;
              }
            }
          }

          const allowedForThisRow = Math.max(0, dbAvail - precedingUsed);

          if (typedQty > allowedForThisRow) {
            hasOverLimit = true;
            liveErrors[`materials_${idx}_quantity_used`] = `Only ${allowedForThisRow} ${opt.unit} available, you entered ${typedQty} ${opt.unit}`;
          }
        }
      }
    });

    return { liveErrors, hasOverLimit };
  };

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const handleMaterialChange = (index, field, value) => {
    setFormData((prev) => {
      const updatedMaterials = [...prev.materials];
      updatedMaterials[index] = { ...updatedMaterials[index], [field]: value };

      // Validate live on every keystroke
      const { liveErrors } = validateLiveMaterials(updatedMaterials);

      setErrors((prevErrors) => {
        const cleaned = { ...prevErrors };
        // Clear previous material row errors
        Object.keys(cleaned).forEach((k) => {
          if (k.startsWith('materials_')) delete cleaned[k];
        });
        return { ...cleaned, ...liveErrors };
      });

      return { ...prev, materials: updatedMaterials };
    });
  };

  const handleAddMaterialRow = () => {
    setFormData((prev) => ({
      ...prev,
      materials: [
        ...prev.materials,
        { raw_inventory_id: '', quantity_used: '', source_filter: 'All' },
      ],
    }));
  };

  const handleRemoveMaterialRow = (index) => {
    if (formData.materials.length <= 1) return;
    setFormData((prev) => {
      const updatedMaterials = prev.materials.filter((_, i) => i !== index);
      const { liveErrors } = validateLiveMaterials(updatedMaterials);

      setErrors((prevErrors) => {
        const cleaned = { ...prevErrors };
        Object.keys(cleaned).forEach((k) => {
          if (k.startsWith('materials_')) delete cleaned[k];
        });
        return { ...cleaned, ...liveErrors };
      });

      return { ...prev, materials: updatedMaterials };
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const result = batchFormValidationSchema.safeParse(formData);

    if (!result.success) {
      const fieldErrors = {};
      result.error.errors.forEach((err) => {
        const path = err.path;
        if (path[0] === 'materials' && typeof path[1] === 'number') {
          fieldErrors[`materials_${path[1]}_${path[2]}`] = err.message;
        } else if (path[0]) {
          fieldErrors[path[0]] = err.message;
        }
      });
      setErrors((prev) => ({ ...prev, ...fieldErrors }));
      return;
    }

    const { liveErrors, hasOverLimit } = validateLiveMaterials(formData.materials);
    if (hasOverLimit) {
      setErrors((prev) => ({ ...prev, ...liveErrors }));
      return;
    }

    onSubmit({
      output_item_id: Number(result.data.output_item_id),
      batch_date: result.data.batch_date,
      materials: result.data.materials.map((m) => ({
        raw_inventory_id: Number(m.raw_inventory_id),
        quantity_used: Number(m.quantity_used),
      })),
    });
  };

  const { hasOverLimit } = validateLiveMaterials(formData.materials);
  const hasBlockingErrors = Object.keys(errors).some((k) => !!errors[k]) || hasOverLimit;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-container create-batch-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <h2>{editingBatch ? 'Edit Recipe (Batch)' : 'Create Recipe (Batch)'}</h2>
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
          <div className="form-row-2col">
            {/* Output Item */}
            <div className="form-group">
              <label htmlFor="output-item">
                Output Item <span className="required-star">*</span>
              </label>
              <select
                id="output-item"
                name="output_item_id"
                value={formData.output_item_id}
                onChange={handleFieldChange}
                className={errors.output_item_id ? 'input-error' : ''}
                disabled={loadingData}
                autoFocus
              >
                <option value="">{loadingData ? 'Loading output items...' : '-- Select Finished Good --'}</option>
                {outputItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.item_code}) — {item.unit}
                  </option>
                ))}
              </select>
              {errors.output_item_id && <span className="field-error-text">{errors.output_item_id}</span>}
            </div>

            {/* Batch Date */}
            <div className="form-group">
              <label htmlFor="batch-date">
                Batch Date <span className="required-star">*</span>
              </label>
              <input
                id="batch-date"
                type="date"
                name="batch_date"
                value={formData.batch_date}
                onChange={handleFieldChange}
                className={errors.batch_date ? 'input-error' : ''}
              />
              {errors.batch_date && <span className="field-error-text">{errors.batch_date}</span>}
            </div>
          </div>

          {/* Repeatable Raw Materials Section */}
          <div className="materials-section">
            <div className="materials-section-header">
              <h3>Required Raw Materials</h3>
              <span className="materials-subtitle">Specify materials to consume</span>
            </div>

            {formData.materials.map((matRow, idx) => {
              const filter = matRow.source_filter || 'All';
              const filteredOptions = rawInventoryOptions.filter((opt) => {
                if (filter === 'Purchase') return opt.source === 'purchase';
                if (filter === 'Manual') return opt.source === 'manual';
                return true;
              });

              const selectedOpt = rawInventoryOptions.find(
                (opt) => String(opt.id) === String(matRow.raw_inventory_id)
              );

              return (
                <div key={idx} className="material-row-card">
                  <div className="material-row-header">
                    <span className="row-num">Material #{idx + 1}</span>
                    <div className="filter-badge-group">
                      <span className="filter-label">Filter Source:</span>
                      <button
                        type="button"
                        className={`filter-btn ${filter === 'All' ? 'active' : ''}`}
                        onClick={() => handleMaterialChange(idx, 'source_filter', 'All')}
                      >
                        All
                      </button>
                      <button
                        type="button"
                        className={`filter-btn ${filter === 'Purchase' ? 'active' : ''}`}
                        onClick={() => handleMaterialChange(idx, 'source_filter', 'Purchase')}
                      >
                        🔵 Purchase
                      </button>
                      <button
                        type="button"
                        className={`filter-btn ${filter === 'Manual' ? 'active' : ''}`}
                        onClick={() => handleMaterialChange(idx, 'source_filter', 'Manual')}
                      >
                        ⚪ Manual
                      </button>
                    </div>
                  </div>

                  <div className="material-inputs-grid">
                    {/* Raw Material Select Dropdown */}
                    <div className="form-group flex-2">
                      <label>Raw Material <span className="required-star">*</span></label>
                      <select
                        value={matRow.raw_inventory_id}
                        onChange={(e) => handleMaterialChange(idx, 'raw_inventory_id', e.target.value)}
                        className={getFieldError(`materials_${idx}_raw_inventory_id`) ? 'input-error' : ''}
                        disabled={loadingData}
                      >
                        <option value="">-- Select Raw Stock Entry --</option>
                        {filteredOptions.map((opt) => {
                          const dynamicAvail = computeDynamicAvailable(opt.id, idx);
                          return (
                            <option key={opt.id} value={opt.id}>
                              {opt.item_name} — {dynamicAvail} {opt.unit} available ({opt.source === 'purchase' ? '🔵 Purchase' : '⚪ Manual'})
                            </option>
                          );
                        })}
                      </select>
                      {getFieldError(`materials_${idx}_raw_inventory_id`) && (
                        <span className="field-error-text">{getFieldError(`materials_${idx}_raw_inventory_id`)}</span>
                      )}
                    </div>

                    {/* Quantity Used */}
                    <div className="form-group flex-1">
                      <label>Qty Used <span className="required-star">*</span></label>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="e.g. 30"
                        value={matRow.quantity_used}
                        onChange={(e) => handleMaterialChange(idx, 'quantity_used', e.target.value)}
                        className={getFieldError(`materials_${idx}_quantity_used`) ? 'input-error' : ''}
                      />
                    </div>

                    {/* Read-Only Unit */}
                    <div className="form-group flex-small">
                      <label>Unit</label>
                      <input
                        type="text"
                        value={selectedOpt ? selectedOpt.unit : '—'}
                        readOnly
                        className="read-only-input"
                      />
                    </div>

                    {/* Remove Row Button */}
                    {formData.materials.length > 1 && (
                      <button
                        type="button"
                        className="remove-row-btn"
                        onClick={() => handleRemoveMaterialRow(idx)}
                        title="Remove material row"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>

                  {/* Immediate Red Inline Error Message under the offending row */}
                  {getFieldError(`materials_${idx}_quantity_used`) && (
                    <span className="field-error-text mt-4">{getFieldError(`materials_${idx}_quantity_used`)}</span>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              className="btn-add-row"
              onClick={handleAddMaterialRow}
            >
              <Plus size={16} />
              <span>Add another material</span>
            </button>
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
              disabled={isSubmitting || loadingData || hasBlockingErrors}
            >
              {isSubmitting ? 'Saving...' : editingBatch ? 'Update Recipe' : 'Create Recipe'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateBatchModal;
