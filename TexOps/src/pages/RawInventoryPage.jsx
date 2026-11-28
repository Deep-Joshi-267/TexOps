import { useState, useEffect } from 'react';
import { 
  Boxes, 
  ShoppingBag, 
  PenTool, 
  Search, 
  FileSpreadsheet, 
  Printer, 
  Plus, 
  Trash2, 
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  X
} from 'lucide-react';
import * as XLSX from 'xlsx';
import AddManualStockModal from '../components/AddManualStockModal';
import './RawInventoryPage.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const API_BASE_URL = `${API_BASE}/api/raw-inventory`;
const ITEMS_PER_PAGE = 15;

const RawInventoryPage = () => {
  const [inventory, setInventory] = useState([]);
  const [summary, setSummary] = useState({
    total_raw_materials: 0,
    total_purchased_entries: 0,
    total_manual_entries: 0,
  });
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  // Search state with debouncing
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalApiError, setModalApiError] = useState(null);

  // Print scope modal state
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printScope, setPrintScope] = useState('current');
  const [isPrintingAll, setIsPrintingAll] = useState(false);

  // Delete modal state (manual entries only)
  const [entryToDelete, setEntryToDelete] = useState(null);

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

  // Fetch inventory & summary from API
  useEffect(() => {
    let ignore = false;
    const loadData = async () => {
      try {
        const url = debouncedSearch 
          ? `${API_BASE_URL}?search=${encodeURIComponent(debouncedSearch)}`
          : API_BASE_URL;

        const [inventoryRes, summaryRes] = await Promise.all([
          fetch(url),
          fetch(`${API_BASE_URL}/summary`),
        ]);

        if (!inventoryRes.ok) {
          throw new Error('Failed to fetch raw inventory');
        }
        const invData = await inventoryRes.json();
        const summaryData = summaryRes.ok ? await summaryRes.json() : null;

        if (!ignore) {
          setFetchError(null);
          setInventory(invData);
          if (summaryData) setSummary(summaryData);
        }
      } catch (err) {
        if (!ignore) {
          console.error('Fetch raw inventory error:', err);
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

      const [inventoryRes, summaryRes] = await Promise.all([
        fetch(url),
        fetch(`${API_BASE_URL}/summary`),
      ]);

      if (inventoryRes.ok) {
        const data = await inventoryRes.json();
        setInventory(data);
      }

      if (summaryRes.ok) {
        const summaryData = await summaryRes.json();
        setSummary(summaryData);
      }
    } catch (err) {
      console.error('Refetch raw inventory error:', err);
    }
  };

  // Handle Add Manual Stock Submit
  const handleAddManualStock = async (formData) => {
    try {
      setSubmitting(true);
      setModalApiError(null);

      const res = await fetch(`${API_BASE_URL}/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to add manual stock entry');
      }

      showToast(`Added ${data.quantity} ${data.unit} of "${data.item_name}" successfully!`);
      setIsAddModalOpen(false);
      refetchData();
    } catch (err) {
      setModalApiError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Delete Confirmation (Manual Entries only)
  const handleConfirmDelete = async () => {
    if (!entryToDelete) return;
    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/${entryToDelete.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete stock entry');
      }

      showToast(data.message || 'Manual stock entry deleted successfully');
      setEntryToDelete(null);
      refetchData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Export to Excel using XLSX
  const handleExportExcel = () => {
    if (inventory.length === 0) return;

    const exportData = inventory.map((row) => ({
      'Item Name': row.item_name,
      'Supplier': row.supplier_name,
      'Unit': row.unit,
      'Quantity': Number(row.quantity).toFixed(2),
      'Available Qty': Number(row.available_qty).toFixed(2),
      'Source': row.source === 'purchase' ? 'Purchase' : 'Manual',
      'Received Date': row.received_date ? new Date(row.received_date).toLocaleDateString() : '—',
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Raw Inventory');
    XLSX.writeFile(workbook, `TexOps_RawInventory_${new Date().toISOString().split('T')[0]}.xlsx`);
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
  const totalPages = Math.max(1, Math.ceil(inventory.length / ITEMS_PER_PAGE));
  const indexOfLastItem = currentPage * ITEMS_PER_PAGE;
  const indexOfFirstItem = indexOfLastItem - ITEMS_PER_PAGE;
  const displayedInventory = isPrintingAll
    ? inventory
    : inventory.slice(indexOfFirstItem, indexOfLastItem);

  return (
    <div className="raw-inventory-page-container">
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

      {/* Top 3 Summary Cards */}
      <div className="summary-cards-grid no-print">
        <div className="summary-card">
          <div className="card-icon-badge green">
            <Boxes size={22} />
          </div>
          <div className="card-info">
            <span className="card-label">Raw Materials</span>
            <div className="card-value-group">
              <span className="card-value">{summary.total_raw_materials}</span>
              <span className="card-subtitle">Active material master items</span>
            </div>
          </div>
        </div>

        <div className="summary-card">
          <div className="card-icon-badge blue">
            <ShoppingBag size={22} />
          </div>
          <div className="card-info">
            <span className="card-label">Purchased Stock Entries</span>
            <div className="card-value-group">
              <span className="card-value">{summary.total_purchased_entries}</span>
              <span className="card-subtitle">From received POs</span>
            </div>
          </div>
        </div>

        <div className="summary-card">
          <div className="card-icon-badge gray">
            <PenTool size={22} />
          </div>
          <div className="card-info">
            <span className="card-label">Manual Stock Entries</span>
            <div className="card-value-group">
              <span className="card-value">{summary.total_manual_entries}</span>
              <span className="card-subtitle">Manually added stock</span>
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
              placeholder="Search by material, supplier, source..."
              value={searchTerm}
              onChange={handleSearchChange}
            />
          </div>

          <div className="action-buttons-group">
            <button 
              className="btn-action btn-outline" 
              onClick={handleExportExcel}
              disabled={inventory.length === 0}
              title="Export visible rows to Excel"
            >
              <FileSpreadsheet size={16} />
              <span>Export to Excel</span>
            </button>

            <button 
              className="btn-action btn-outline" 
              onClick={handleOpenPrintModal}
              disabled={inventory.length === 0}
              title="Print Table"
            >
              <Printer size={16} />
              <span>Print</span>
            </button>

            <button 
              className="btn-action btn-primary-add"
              onClick={() => {
                setModalApiError(null);
                setIsAddModalOpen(true);
              }}
            >
              <Plus size={18} />
              <span>Add Stock Manually</span>
            </button>
          </div>
        </div>

        {/* Print Header (Only shows during print) */}
        <div className="print-only-header">
          <h2>TexOps ERP - Raw Inventory Log</h2>
          <p>Generated on {new Date().toLocaleDateString()}</p>
        </div>

        {/* Data Table */}
        <div className="table-wrapper">
          <table className="raw-inventory-table">
            <thead>
              <tr>
                <th>Item Name</th>
                <th>Supplier</th>
                <th>Unit</th>
                <th className="text-right">Quantity</th>
                <th className="text-right">Available Qty</th>
                <th className="text-center">Source</th>
                <th>Received Date</th>
                <th className="text-center no-print">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                // Loading Skeleton Rows
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="skeleton-row">
                    <td><div className="skeleton-cell w-40"></div></td>
                    <td><div className="skeleton-cell w-36"></div></td>
                    <td><div className="skeleton-cell w-16"></div></td>
                    <td><div className="skeleton-cell w-20 ml-auto"></div></td>
                    <td><div className="skeleton-cell w-20 ml-auto"></div></td>
                    <td><div className="skeleton-cell w-24 mx-auto"></div></td>
                    <td><div className="skeleton-cell w-24"></div></td>
                    <td className="no-print"><div className="skeleton-cell w-16 mx-auto"></div></td>
                  </tr>
                ))
              ) : inventory.length === 0 ? (
                // Empty State
                <tr>
                  <td colSpan="8">
                    <div className="empty-state-container">
                      <div className="empty-icon-badge">
                        <Boxes size={32} />
                      </div>
                      <h3>No raw inventory yet</h3>
                      <p>
                        {debouncedSearch
                          ? `No stock entries match "${debouncedSearch}"`
                          : 'No raw material stock added yet — click "+ Add Stock Manually" to get started.'}
                      </p>
                      {!debouncedSearch && (
                        <button
                          className="btn-action btn-primary-add mt-12"
                          onClick={() => setIsAddModalOpen(true)}
                        >
                          <Plus size={16} />
                          <span>Add Stock Manually</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                // Inventory Rows
                displayedInventory.map((row) => {
                  const isManual = row.source === 'manual';
                  const isUsedInProcessing = !!row.is_used_in_processing;
                  const isDeletable = isManual && !isUsedInProcessing;

                  const getDeleteTitle = () => {
                    if (!isManual) return 'Purchase-sourced stock entries cannot be deleted';
                    if (isUsedInProcessing) return 'This stock entry is used in Processing and cannot be deleted';
                    return 'Delete Manual Stock Entry';
                  };

                  return (
                    <tr key={row.id}>
                      <td className="font-semibold text-primary">{row.item_name}</td>
                      <td className="text-secondary">{row.supplier_name}</td>
                      <td className="text-secondary">{row.unit}</td>
                      <td className="text-right font-mono font-semibold">
                        {Number(row.quantity).toFixed(2)}
                      </td>
                      <td className="text-right font-mono font-semibold text-code">
                        {Number(row.available_qty).toFixed(2)}
                      </td>
                      <td className="text-center">
                        <span className={`source-badge ${isManual ? 'source-manual' : 'source-purchase'}`}>
                          {isManual ? '⚪ Manual' : '🔵 Purchase'}
                        </span>
                      </td>
                      <td className="text-secondary">
                        {row.received_date ? new Date(row.received_date).toLocaleDateString() : '—'}
                      </td>
                      <td className="text-center no-print">
                        <div className="row-actions">
                          <button
                            className={`icon-btn delete-btn ${!isDeletable ? 'btn-disabled' : ''}`}
                            onClick={() => isDeletable && setEntryToDelete(row)}
                            disabled={!isDeletable}
                            title={getDeleteTitle()}
                          >
                            <Trash2 size={16} />
                          </button>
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
        {inventory.length > ITEMS_PER_PAGE && (
          <div className="pagination-container no-print">
            <div className="pagination-info">
              Showing <strong>{indexOfFirstItem + 1}</strong>–<strong>{Math.min(indexOfLastItem, inventory.length)}</strong> of <strong>{inventory.length}</strong> entries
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

      {/* Add Stock Manually Modal */}
      {isAddModalOpen && (
        <AddManualStockModal
          key="add-manual-stock-modal"
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onSubmit={handleAddManualStock}
          isSubmitting={submitting}
          apiError={modalApiError}
        />
      )}

      {/* Delete Confirmation Dialog (Manual Entries only) */}
      {entryToDelete && (
        <div className="modal-overlay" onClick={() => setEntryToDelete(null)}>
          <div className="modal-container delete-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Delete Manual Stock Entry</h2>
              <button
                className="modal-close-btn"
                onClick={() => setEntryToDelete(null)}
                title="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="delete-dialog-content">
              <p>
                Delete this manual stock entry for <strong>"{entryToDelete.item_name}"</strong> ({Number(entryToDelete.quantity).toFixed(2)} {entryToDelete.unit})?
              </p>
              <p className="delete-subtext">
                This cannot be undone.
              </p>
            </div>
            <div className="modal-actions">
              <button
                className="btn-secondary"
                onClick={() => setEntryToDelete(null)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                className="btn-danger"
                onClick={handleConfirmDelete}
                disabled={submitting}
              >
                {submitting ? 'Deleting...' : 'Delete'}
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
                      Print entries {indexOfFirstItem + 1}–{Math.min(indexOfLastItem, inventory.length)} ({displayedInventory.length} entries)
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
                      Print all raw inventory entries ({inventory.length} total entries)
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

export default RawInventoryPage;
