import { useState, useEffect } from 'react';
import { 
  Cpu, 
  Clock, 
  CheckCircle, 
  XCircle, 
  Search, 
  FileSpreadsheet, 
  Printer, 
  Plus, 
  Edit, 
  Trash2, 
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  X
} from 'lucide-react';
import * as XLSX from 'xlsx';
import CreateBatchModal from '../components/CreateBatchModal';
import ApproveBatchModal from '../components/ApproveBatchModal';
import './ProcessingPage.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const API_BASE_URL = `${API_BASE}/api/processing-batches`;
const ITEMS_PER_PAGE = 15;

const ProcessingPage = () => {
  const [batches, setBatches] = useState([]);
  const [summary, setSummary] = useState({
    total_batches: 0,
    in_process_count: 0,
    approved_count: 0,
    discarded_count: 0,
  });
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  // Search state with debouncing
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);

  // Modal states
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState(null);
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [approvingBatch, setApprovingBatch] = useState(null);
  const [batchToDiscard, setBatchToDiscard] = useState(null);
  const [batchToDelete, setBatchToDelete] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [modalApiError, setModalApiError] = useState(null);

  // Print scope modal state
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printScope, setPrintScope] = useState('current');
  const [isPrintingAll, setIsPrintingAll] = useState(false);

  // Toast notification state
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
    setCurrentPage(1);
  };

  // Debounce search effect (300ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Fetch batches & summary from API
  useEffect(() => {
    let ignore = false;
    const loadData = async () => {
      try {
        const url = debouncedSearch 
          ? `${API_BASE_URL}?search=${encodeURIComponent(debouncedSearch)}`
          : API_BASE_URL;

        const [batchesRes, summaryRes] = await Promise.all([
          fetch(url),
          fetch(`${API_BASE_URL}/summary`),
        ]);

        if (!batchesRes.ok) {
          throw new Error('Failed to fetch processing batches');
        }
        const batchesData = await batchesRes.json();
        const summaryData = summaryRes.ok ? await summaryRes.json() : null;

        if (!ignore) {
          setFetchError(null);
          setBatches(batchesData);
          if (summaryData) setSummary(summaryData);
        }
      } catch (err) {
        if (!ignore) {
          console.error('Fetch processing batches error:', err);
          setFetchError(err.message);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadData();

    return () => {
      ignore = true;
    };
  }, [debouncedSearch]);

  const refetchData = async () => {
    try {
      const url = debouncedSearch 
        ? `${API_BASE_URL}?search=${encodeURIComponent(debouncedSearch)}`
        : API_BASE_URL;

      const [batchesRes, summaryRes] = await Promise.all([
        fetch(url),
        fetch(`${API_BASE_URL}/summary`),
      ]);

      if (batchesRes.ok) {
        const data = await batchesRes.json();
        setBatches(data);
      }

      if (summaryRes.ok) {
        const summaryData = await summaryRes.json();
        setSummary(summaryData);
      }
    } catch (err) {
      console.error('Refetch processing batches error:', err);
    }
  };

  // Handle Create / Edit Batch Form Submit
  const handleBatchFormSubmit = async (formData) => {
    try {
      setSubmitting(true);
      setModalApiError(null);

      const isEdit = !!editingBatch;
      const url = isEdit ? `${API_BASE_URL}/${editingBatch.id}` : API_BASE_URL;
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        setModalApiError(data);
        return;
      }

      showToast(`Batch recipe ${isEdit ? 'updated' : 'created'} successfully!`);
      setIsCreateModalOpen(false);
      setEditingBatch(null);
      refetchData();
    } catch (err) {
      setModalApiError(err.message || 'Failed to save batch recipe');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Approve Batch Submit
  const handleApproveBatchSubmit = async (approveData) => {
    if (!approvingBatch) return;
    try {
      setSubmitting(true);
      setModalApiError(null);

      const res = await fetch(`${API_BASE_URL}/${approvingBatch.id}/approve`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(approveData),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to approve batch');
      }

      showToast(data.message || 'Batch approved and stock added to Processed Inventory');
      setIsApproveModalOpen(false);
      setApprovingBatch(null);
      refetchData();
    } catch (err) {
      setModalApiError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Confirm Discard
  const handleConfirmDiscard = async () => {
    if (!batchToDiscard) return;
    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/${batchToDiscard.id}/discard`, {
        method: 'PUT',
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to discard batch');
      }

      showToast('Batch marked as discarded');
      setBatchToDiscard(null);
      refetchData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Confirm Delete
  const handleConfirmDelete = async () => {
    if (!batchToDelete) return;
    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/${batchToDelete.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete batch');
      }

      showToast(data.message || 'Processing batch deleted successfully');
      setBatchToDelete(null);
      refetchData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Export to Excel using XLSX
  const handleExportExcel = () => {
    if (batches.length === 0) return;

    const exportData = batches.map((row) => ({
      'Batch No': row.batch_no,
      'Output Item': row.output_item_name,
      'Materials Used': row.materials
        ? row.materials.map((m) => `${m.item_name}: ${m.quantity_used}${m.unit}`).join('; ')
        : '—',
      'Status': row.status.toUpperCase(),
      'Created At': row.created_at ? new Date(row.created_at).toLocaleDateString() : '—',
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Processing Batches');
    XLSX.writeFile(workbook, `TexOps_ProcessingBatches_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // Print Modal handlers
  const handleOpenPrintModal = () => {
    setPrintScope('current');
    setIsPrintModalOpen(true);
  };

  const handleExecutePrint = () => {
    setIsPrintModalOpen(false);
    if (printScope === 'all') {
      setIsPrintingAll(true);
    }
    setTimeout(() => {
      window.print();
      setIsPrintingAll(false);
    }, 150);
  };

  // Pagination calculations
  const totalPages = Math.max(1, Math.ceil(batches.length / ITEMS_PER_PAGE));
  const indexOfLastItem = currentPage * ITEMS_PER_PAGE;
  const indexOfFirstItem = indexOfLastItem - ITEMS_PER_PAGE;
  const displayedBatches = isPrintingAll
    ? batches
    : batches.slice(indexOfFirstItem, indexOfLastItem);

  return (
    <div className="processing-page-container">
      {/* Toast Notification */}
      {toast && (
        <div className={`toast-notification ${toast.type}`}>
          <CheckCircle2 size={18} />
          <span>{toast.message}</span>
        </div>
      )}

      {fetchError && (
        <div className="toast-notification error">
          <AlertTriangle size={18} />
          <span>{fetchError}</span>
        </div>
      )}

      {/* Top 4 Summary Cards Grid */}
      <div className="summary-cards-grid-4 no-print">
        <div className="summary-card">
          <div className="card-icon-badge purple">
            <Cpu size={22} />
          </div>
          <div className="card-info">
            <span className="card-label">Total Batches</span>
            <div className="card-value-group">
              <span className="card-value">{summary.total_batches}</span>
              <span className="card-subtitle">All production batches</span>
            </div>
          </div>
        </div>

        <div className="summary-card">
          <div className="card-icon-badge yellow">
            <Clock size={22} />
          </div>
          <div className="card-info">
            <span className="card-label">In Process</span>
            <div className="card-value-group">
              <span className="card-value">{summary.in_process_count}</span>
              <span className="card-subtitle">Active production</span>
            </div>
          </div>
        </div>

        <div className="summary-card">
          <div className="card-icon-badge green">
            <CheckCircle size={22} />
          </div>
          <div className="card-info">
            <span className="card-label">Approved</span>
            <div className="card-value-group">
              <span className="card-value">{summary.approved_count}</span>
              <span className="card-subtitle">Output stock added</span>
            </div>
          </div>
        </div>

        <div className="summary-card">
          <div className="card-icon-badge red">
            <XCircle size={22} />
          </div>
          <div className="card-info">
            <span className="card-label">Discarded</span>
            <div className="card-value-group">
              <span className="card-value">{summary.discarded_count}</span>
              <span className="card-subtitle">Failed / no output</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Table Card Container */}
      <div className="table-card">
        {/* Card Header Action Bar */}
        <div className="table-header-bar no-print">
          <div className="search-box">
            <Search className="search-icon" size={18} />
            <input
              type="text"
              placeholder="Search by code, name, status..."
              value={searchTerm}
              onChange={handleSearchChange}
            />
          </div>

          <div className="action-buttons-group">
            <button 
              className="btn-action btn-outline" 
              onClick={handleExportExcel}
              disabled={batches.length === 0}
              title="Export visible rows to Excel"
            >
              <FileSpreadsheet size={16} />
              <span>Export to Excel</span>
            </button>

            <button 
              className="btn-action btn-outline" 
              onClick={handleOpenPrintModal}
              disabled={batches.length === 0}
              title="Print Table"
            >
              <Printer size={16} />
              <span>Print</span>
            </button>

            <button 
              className="btn-action btn-primary-add"
              onClick={() => {
                setEditingBatch(null);
                setModalApiError(null);
                setIsCreateModalOpen(true);
              }}
            >
              <Plus size={18} />
              <span>Add Recipe</span>
            </button>
          </div>
        </div>

        {/* Print Header (Only shows during print) */}
        <div className="print-only-header">
          <h2>TexOps ERP - Processing Batches Log</h2>
          <p>Generated on {new Date().toLocaleDateString()}</p>
        </div>

        {/* Data Table */}
        <div className="table-wrapper">
          <table className="processing-table">
            <thead>
              <tr>
                <th>Batch No</th>
                <th>Output Item</th>
                <th>Materials Used</th>
                <th className="text-center">Status</th>
                <th>Created At</th>
                <th className="text-center no-print">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                // Loading Skeleton Rows
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="skeleton-row">
                    <td><div className="skeleton-cell w-24"></div></td>
                    <td><div className="skeleton-cell w-36"></div></td>
                    <td><div className="skeleton-cell w-48"></div></td>
                    <td><div className="skeleton-cell w-24 mx-auto"></div></td>
                    <td><div className="skeleton-cell w-24"></div></td>
                    <td className="no-print"><div className="skeleton-cell w-36 mx-auto"></div></td>
                  </tr>
                ))
              ) : batches.length === 0 ? (
                // Empty State
                <tr>
                  <td colSpan="6">
                    <div className="empty-state-container">
                      <div className="empty-icon-badge">
                        <Cpu size={32} />
                      </div>
                      <h3>No batches yet</h3>
                      <p>
                        {debouncedSearch
                          ? `No processing batches match "${debouncedSearch}"`
                          : 'No production batches added yet — click "+ Add Recipe" to get started.'}
                      </p>
                      {!debouncedSearch && (
                        <button
                          className="btn-action btn-primary-add mt-12"
                          onClick={() => {
                            setEditingBatch(null);
                            setIsCreateModalOpen(true);
                          }}
                        >
                          <Plus size={16} />
                          <span>Add Recipe</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                // Batch Rows
                displayedBatches.map((row) => {
                  const isInProcess = row.status === 'in_process';
                  const isApproved = row.status === 'approved';
                  const isDiscarded = row.status === 'discarded';

                  return (
                    <tr key={row.id}>
                      <td className="font-mono font-semibold text-code">{row.batch_no}</td>
                      <td className="font-semibold text-primary">{row.output_item_name}</td>
                      <td>
                        <div className="materials-used-list">
                          {row.materials && row.materials.length > 0 ? (
                            row.materials.map((m, mIdx) => (
                              <div key={mIdx} className="material-line-item">
                                <span className="mat-name">{m.item_name}:</span>
                                <span className="mat-qty">{m.quantity_used} {m.unit}</span>
                                <span className={`source-badge-mini ${m.source === 'purchase' ? 'source-purchase' : 'source-manual'}`}>
                                  {m.source === 'purchase' ? '🔵 Purchase' : '⚪ Manual'}
                                </span>
                              </div>
                            ))
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </div>
                      </td>
                      <td className="text-center">
                        <span className={`status-badge status-${row.status}`}>
                          {isInProcess && '🟡 In Process'}
                          {isApproved && '🟢 Approved'}
                          {isDiscarded && '🔴 Discarded'}
                        </span>
                      </td>
                      <td className="text-secondary">
                        {row.created_at ? new Date(row.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="text-center no-print">
                        <div className="row-actions">
                          {/* Action Buttons enabled ONLY if status === 'in_process' */}
                          {isInProcess ? (
                            <>
                              <button
                                className="btn-approve-action"
                                onClick={() => {
                                  setApprovingBatch(row);
                                  setModalApiError(null);
                                  setIsApproveModalOpen(true);
                                }}
                                title="Approve batch & create output stock"
                              >
                                <CheckCircle size={14} />
                                <span>Approve</span>
                              </button>

                              <button
                                className="btn-discard-action"
                                onClick={() => setBatchToDiscard(row)}
                                title="Discard failed batch"
                              >
                                <XCircle size={14} />
                                <span>Discard</span>
                              </button>

                              <button
                                className="icon-btn edit-btn"
                                onClick={() => {
                                  setEditingBatch(row);
                                  setModalApiError(null);
                                  setIsCreateModalOpen(true);
                                }}
                                title="Edit Recipe"
                              >
                                <Edit size={16} />
                              </button>

                              <button
                                className="icon-btn delete-btn"
                                onClick={() => setBatchToDelete(row)}
                                title="Delete Batch (Releases raw materials)"
                              >
                                <Trash2 size={16} />
                              </button>
                            </>
                          ) : (
                            <span className="text-muted text-sm">— Locked —</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {batches.length > ITEMS_PER_PAGE && (
          <div className="pagination-container no-print">
            <div className="pagination-info">
              Showing <strong>{indexOfFirstItem + 1}</strong>–<strong>{Math.min(indexOfLastItem, batches.length)}</strong> of <strong>{batches.length}</strong> entries
            </div>
            <div className="pagination-controls">
              <button
                className="pagination-btn nav-arrow"
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                title="Previous Page"
                aria-label="Previous Page"
              >
                <ChevronLeft size={18} />
              </button>

              <div className="page-numbers">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    className={`pagination-btn page-num ${currentPage === pageNum ? 'active' : ''}`}
                    onClick={() => setCurrentPage(pageNum)}
                  >
                    {pageNum}
                  </button>
                ))}
              </div>

              <button
                className="pagination-btn nav-arrow"
                onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                title="Next Page"
                aria-label="Next Page"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create / Edit Batch Modal */}
      {isCreateModalOpen && (
        <CreateBatchModal
          key={editingBatch ? editingBatch.id : 'new-batch'}
          isOpen={isCreateModalOpen}
          onClose={() => {
            setIsCreateModalOpen(false);
            setEditingBatch(null);
          }}
          onSubmit={handleBatchFormSubmit}
          editingBatch={editingBatch}
          isSubmitting={submitting}
          apiError={modalApiError}
        />
      )}

      {/* Approve Batch Modal */}
      {isApproveModalOpen && approvingBatch && (
        <ApproveBatchModal
          key={approvingBatch.id}
          isOpen={isApproveModalOpen}
          onClose={() => {
            setIsApproveModalOpen(false);
            setApprovingBatch(null);
          }}
          onSubmit={handleApproveBatchSubmit}
          batch={approvingBatch}
          isSubmitting={submitting}
          apiError={modalApiError}
        />
      )}

      {/* Discard Confirmation Dialog */}
      {batchToDiscard && (
        <div className="modal-overlay" onClick={() => setBatchToDiscard(null)}>
          <div className="modal-container delete-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Discard Batch</h2>
              <button
                className="modal-close-btn"
                onClick={() => setBatchToDiscard(null)}
                title="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="delete-dialog-content">
              <p>
                Discard batch <strong>"{batchToDiscard.batch_no}"</strong> ({batchToDiscard.output_item_name}) due to batch failed / no output produced?
              </p>
              <p className="delete-subtext">
                Note: Discarding does not release reserved raw materials (they remain recorded as consumed).
              </p>
            </div>
            <div className="modal-actions">
              <button
                className="btn-secondary"
                onClick={() => setBatchToDiscard(null)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                className="btn-danger"
                onClick={handleConfirmDiscard}
                disabled={submitting}
              >
                {submitting ? 'Discarding...' : 'Discard Batch'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {batchToDelete && (
        <div className="modal-overlay" onClick={() => setBatchToDelete(null)}>
          <div className="modal-container delete-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Delete Batch</h2>
              <button
                className="modal-close-btn"
                onClick={() => setBatchToDelete(null)}
                title="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="delete-dialog-content">
              <p>
                Delete batch <strong>"{batchToDelete.batch_no}"</strong> ({batchToDelete.output_item_name})?
              </p>
              <p className="delete-subtext">
                This cannot be undone and will release any reserved raw materials.
              </p>
            </div>
            <div className="modal-actions">
              <button
                className="btn-secondary"
                onClick={() => setBatchToDelete(null)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                className="btn-danger"
                onClick={handleConfirmDelete}
                disabled={submitting}
              >
                {submitting ? 'Deleting...' : 'Delete Batch'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Print Scope Dialog */}
      {isPrintModalOpen && (
        <div className="modal-overlay" onClick={() => setIsPrintModalOpen(false)}>
          <div className="modal-container print-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Print / Save PDF Options</h2>
              <button
                className="modal-close-btn"
                onClick={() => setIsPrintModalOpen(false)}
                title="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="print-dialog-content">
              <p className="print-dialog-subtitle">Select what you would like to print:</p>
              <div className="radio-options-group">
                <label className={`radio-option-card ${printScope === 'current' ? 'selected' : ''}`}>
                  <input
                    type="radio"
                    name="printScope"
                    value="current"
                    checked={printScope === 'current'}
                    onChange={() => setPrintScope('current')}
                  />
                  <div className="radio-label-content">
                    <span className="radio-title">Current Page Only</span>
                    <span className="radio-desc">
                      Print entries {indexOfFirstItem + 1}–{Math.min(indexOfLastItem, batches.length)} ({displayedBatches.length} entries)
                    </span>
                  </div>
                </label>

                <label className={`radio-option-card ${printScope === 'all' ? 'selected' : ''}`}>
                  <input
                    type="radio"
                    name="printScope"
                    value="all"
                    checked={printScope === 'all'}
                    onChange={() => setPrintScope('all')}
                  />
                  <div className="radio-label-content">
                    <span className="radio-title">All Entries</span>
                    <span className="radio-desc">
                      Print all processing batches ({batches.length} total entries)
                    </span>
                  </div>
                </label>
              </div>
            </div>
            <div className="modal-actions">
              <button
                className="btn-secondary"
                onClick={() => setIsPrintModalOpen(false)}
              >
                Cancel
              </button>
              <button
                className="btn-primary"
                onClick={handleExecutePrint}
              >
                <Printer size={16} />
                <span>Print</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProcessingPage;
