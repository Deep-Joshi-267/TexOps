import { useState, useEffect } from 'react';
import { 
  ShoppingCart, 
  Calendar, 
  IndianRupee, 
  Clock, 
  Search, 
  FileSpreadsheet, 
  Printer, 
  Plus, 
  Edit, 
  Trash2, 
  CheckCircle, 
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  X
} from 'lucide-react';
import * as XLSX from 'xlsx';
import PurchaseModal from '../components/PurchaseModal';
import MarkReceivedModal from '../components/MarkReceivedModal';
import './PurchasesPage.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const API_BASE_URL = `${API_BASE}/api/purchases`;
const ITEMS_PER_PAGE = 15;

const formatINR = (amount) => {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
};

const PurchasesPage = () => {
  const [purchases, setPurchases] = useState([]);
  const [summary, setSummary] = useState({
    total_purchases: 0,
    purchases_this_month: 0,
    value_this_month: 0,
    purchases_today: 0,
  });
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  // Search state with debouncing
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);

  // Modal states
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState(null);
  const [isReceiveModalOpen, setIsReceiveModalOpen] = useState(false);
  const [receivingPurchase, setReceivingPurchase] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalApiError, setModalApiError] = useState(null);

  // Print scope modal state
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printScope, setPrintScope] = useState('current');
  const [isPrintingAll, setIsPrintingAll] = useState(false);

  // Delete modal state
  const [purchaseToDelete, setPurchaseToDelete] = useState(null);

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

  // Fetch purchases & summary from API
  useEffect(() => {
    let ignore = false;
    const loadData = async () => {
      try {
        const url = debouncedSearch 
          ? `${API_BASE_URL}?search=${encodeURIComponent(debouncedSearch)}`
          : API_BASE_URL;

        const [purchasesRes, summaryRes] = await Promise.all([
          fetch(url),
          fetch(`${API_BASE_URL}/summary`),
        ]);

        if (!purchasesRes.ok) {
          throw new Error('Failed to fetch purchase orders');
        }
        const purchasesData = await purchasesRes.json();
        const summaryData = summaryRes.ok ? await summaryRes.json() : null;

        if (!ignore) {
          setFetchError(null);
          setPurchases(purchasesData);
          if (summaryData) setSummary(summaryData);
        }
      } catch (err) {
        if (!ignore) {
          console.error('Fetch purchases error:', err);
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

      const [purchasesRes, summaryRes] = await Promise.all([
        fetch(url),
        fetch(`${API_BASE_URL}/summary`),
      ]);

      if (purchasesRes.ok) {
        const data = await purchasesRes.json();
        setPurchases(data);
      }

      if (summaryRes.ok) {
        const summaryData = await summaryRes.json();
        setSummary(summaryData);
      }
    } catch (err) {
      console.error('Refetch purchases error:', err);
    }
  };

  // Handle Add / Edit Purchase Submit
  const handlePurchaseFormSubmit = async (formData) => {
    try {
      setSubmitting(true);
      setModalApiError(null);

      const isEdit = !!editingPurchase;
      const url = isEdit ? `${API_BASE_URL}/${editingPurchase.id}` : API_BASE_URL;
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || `Failed to ${isEdit ? 'update' : 'create'} purchase order`);
      }

      showToast(`Purchase order ${isEdit ? 'updated' : 'created'} successfully!`);
      setIsPurchaseModalOpen(false);
      setEditingPurchase(null);
      refetchData();
    } catch (err) {
      setModalApiError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Mark Received Submit
  const handleMarkReceivedSubmit = async (receiveData) => {
    if (!receivingPurchase) return;
    try {
      setSubmitting(true);
      setModalApiError(null);

      const res = await fetch(`${API_BASE_URL}/${receivingPurchase.id}/receive`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(receiveData),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to mark purchase as received');
      }

      showToast('Purchase marked as received and added to raw inventory');
      setIsReceiveModalOpen(false);
      setReceivingPurchase(null);
      refetchData();
    } catch (err) {
      setModalApiError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Delete Confirmation
  const handleConfirmDelete = async () => {
    if (!purchaseToDelete) return;
    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/${purchaseToDelete.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete purchase order');
      }

      showToast(data.message || 'Purchase order deleted successfully');
      setPurchaseToDelete(null);
      refetchData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Export to Excel using XLSX
  const handleExportExcel = () => {
    if (purchases.length === 0) return;

    const exportData = purchases.map((row) => ({
      'Order Date': row.order_date ? new Date(row.order_date).toLocaleDateString() : '—',
      'Supplier Name': row.supplier_name,
      'Item Name': row.item_name,
      'Quantity': `${row.quantity} ${row.unit}`,
      'Total Price': formatINR(row.total_price),
      'Status': row.status === 'received' ? 'Received' : 'Ordered',
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Purchases');
    XLSX.writeFile(workbook, `TexOps_Purchases_${new Date().toISOString().split('T')[0]}.xlsx`);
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
  const totalPages = Math.max(1, Math.ceil(purchases.length / ITEMS_PER_PAGE));
  const indexOfLastItem = currentPage * ITEMS_PER_PAGE;
  const indexOfFirstItem = indexOfLastItem - ITEMS_PER_PAGE;
  const displayedPurchases = isPrintingAll
    ? purchases
    : purchases.slice(indexOfFirstItem, indexOfLastItem);

  return (
    <div className="purchases-page-container">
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
            <ShoppingCart size={22} />
          </div>
          <div className="card-info">
            <span className="card-label">Total Purchases</span>
            <div className="card-value-group">
              <span className="card-value">{summary.total_purchases}</span>
              <span className="card-subtitle">All orders</span>
            </div>
          </div>
        </div>

        <div className="summary-card">
          <div className="card-icon-badge blue">
            <Calendar size={22} />
          </div>
          <div className="card-info">
            <span className="card-label">Purchases This Month</span>
            <div className="card-value-group">
              <span className="card-value">{summary.purchases_this_month}</span>
              <span className="card-subtitle">Current month</span>
            </div>
          </div>
        </div>

        <div className="summary-card">
          <div className="card-icon-badge green">
            <IndianRupee size={22} />
          </div>
          <div className="card-info">
            <span className="card-label">Value This Month</span>
            <div className="card-value-group">
              <span className="card-value font-mono-currency">
                {formatINR(summary.value_this_month)}
              </span>
            </div>
          </div>
        </div>

        <div className="summary-card">
          <div className="card-icon-badge orange">
            <Clock size={22} />
          </div>
          <div className="card-info">
            <span className="card-label">Purchases Today</span>
            <div className="card-value-group">
              <span className="card-value">{summary.purchases_today}</span>
              <span className="card-subtitle">Made today</span>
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
              placeholder="Search by supplier, item..."
              value={searchTerm}
              onChange={handleSearchChange}
            />
          </div>

          <div className="action-buttons-group">
            <button 
              className="btn-action btn-outline" 
              onClick={handleExportExcel}
              disabled={purchases.length === 0}
              title="Export visible rows to Excel"
            >
              <FileSpreadsheet size={16} />
              <span>Export to Excel</span>
            </button>

            <button 
              className="btn-action btn-outline" 
              onClick={handleOpenPrintModal}
              disabled={purchases.length === 0}
              title="Print Table"
            >
              <Printer size={16} />
              <span>Print</span>
            </button>

            <button 
              className="btn-action btn-primary-add"
              onClick={() => {
                setEditingPurchase(null);
                setModalApiError(null);
                setIsPurchaseModalOpen(true);
              }}
            >
              <Plus size={18} />
              <span>Add Purchase</span>
            </button>
          </div>
        </div>

        {/* Print Header (Only shows during print) */}
        <div className="print-only-header">
          <h2>TexOps ERP - Purchase Orders Log</h2>
          <p>Generated on {new Date().toLocaleDateString()}</p>
        </div>

        {/* Data Table */}
        <div className="table-wrapper">
          <table className="purchases-table">
            <thead>
              <tr>
                <th>Order Date</th>
                <th>Supplier Name</th>
                <th>Item Name</th>
                <th>Qty</th>
                <th className="text-right">Total Price</th>
                <th className="text-center">Status</th>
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
                    <td><div className="skeleton-cell w-32"></div></td>
                    <td><div className="skeleton-cell w-20"></div></td>
                    <td><div className="skeleton-cell w-24 ml-auto"></div></td>
                    <td><div className="skeleton-cell w-24 mx-auto"></div></td>
                    <td className="no-print"><div className="skeleton-cell w-28 mx-auto"></div></td>
                  </tr>
                ))
              ) : purchases.length === 0 ? (
                // Empty State
                <tr>
                  <td colSpan="7">
                    <div className="empty-state-container">
                      <div className="empty-icon-badge">
                        <ShoppingCart size={32} />
                      </div>
                      <h3>No purchases yet</h3>
                      <p>
                        {debouncedSearch
                          ? `No purchase orders match "${debouncedSearch}"`
                          : 'No purchase orders added yet — click "+ Add Purchase" to get started.'}
                      </p>
                      {!debouncedSearch && (
                        <button
                          className="btn-action btn-primary-add mt-12"
                          onClick={() => {
                            setEditingPurchase(null);
                            setIsPurchaseModalOpen(true);
                          }}
                        >
                          <Plus size={16} />
                          <span>Add Purchase</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                // Purchase Rows
                displayedPurchases.map((row) => {
                  const isOrdered = row.status === 'ordered';
                  return (
                    <tr key={row.id}>
                      <td className="text-secondary">
                        {row.order_date ? new Date(row.order_date).toLocaleDateString() : '—'}
                      </td>
                      <td className="font-semibold text-primary">{row.supplier_name}</td>
                      <td className="text-secondary">{row.item_name}</td>
                      <td className="text-secondary font-mono">
                        {row.quantity} {row.unit}
                      </td>
                      <td className="text-right font-mono font-semibold text-primary">
                        {formatINR(row.total_price)}
                      </td>
                      <td className="text-center">
                        <span className={`status-badge ${isOrdered ? 'status-ordered' : 'status-received'}`}>
                          {isOrdered ? '🟡 Ordered' : '🟢 Received'}
                        </span>
                      </td>
                      <td className="text-center no-print">
                        <div className="row-actions">
                          {/* Mark Received Button (Only visible if status === 'ordered') */}
                          {isOrdered && (
                            <button
                              className="btn-mark-received"
                              onClick={() => {
                                setReceivingPurchase(row);
                                setModalApiError(null);
                                setIsReceiveModalOpen(true);
                              }}
                              title="Mark purchase as received"
                            >
                              <CheckCircle size={14} />
                              <span>Mark Received</span>
                            </button>
                          )}

                          {/* Edit Pencil Icon */}
                          <button
                            className={`icon-btn edit-btn ${!isOrdered ? 'btn-disabled' : ''}`}
                            onClick={() => {
                              if (isOrdered) {
                                setEditingPurchase(row);
                                setModalApiError(null);
                                setIsPurchaseModalOpen(true);
                              }
                            }}
                            disabled={!isOrdered}
                            title={
                              isOrdered
                                ? 'Edit Purchase Order'
                                : 'Received purchase orders cannot be modified'
                            }
                          >
                            <Edit size={16} />
                          </button>

                          {/* Delete Trash Icon */}
                          <button
                            className={`icon-btn delete-btn ${!isOrdered ? 'btn-disabled' : ''}`}
                            onClick={() => isOrdered && setPurchaseToDelete(row)}
                            disabled={!isOrdered}
                            title={
                              isOrdered
                                ? 'Delete Purchase Order'
                                : 'Received purchase orders cannot be deleted'
                            }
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
        {purchases.length > ITEMS_PER_PAGE && (
          <div className="pagination-container no-print">
            <div className="pagination-info">
              Showing <strong>{indexOfFirstItem + 1}</strong>–<strong>{Math.min(indexOfLastItem, purchases.length)}</strong> of <strong>{purchases.length}</strong> entries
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

      {/* Add / Edit Purchase Modal */}
      {isPurchaseModalOpen && (
        <PurchaseModal
          key={editingPurchase ? editingPurchase.id : 'new-purchase'}
          isOpen={isPurchaseModalOpen}
          onClose={() => {
            setIsPurchaseModalOpen(false);
            setEditingPurchase(null);
          }}
          onSubmit={handlePurchaseFormSubmit}
          editingPurchase={editingPurchase}
          isSubmitting={submitting}
          apiError={modalApiError}
        />
      )}

      {/* Mark Received Modal */}
      {isReceiveModalOpen && receivingPurchase && (
        <MarkReceivedModal
          key={receivingPurchase.id}
          isOpen={isReceiveModalOpen}
          onClose={() => {
            setIsReceiveModalOpen(false);
            setReceivingPurchase(null);
          }}
          onSubmit={handleMarkReceivedSubmit}
          purchase={receivingPurchase}
          isSubmitting={submitting}
          apiError={modalApiError}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {purchaseToDelete && (
        <div className="modal-overlay" onClick={() => setPurchaseToDelete(null)}>
          <div className="modal-container delete-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Delete Purchase Order</h2>
              <button
                className="modal-close-btn"
                onClick={() => setPurchaseToDelete(null)}
                title="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="delete-dialog-content">
              <p>
                Delete this purchase order for <strong>"{purchaseToDelete.item_name}"</strong> from <strong>{purchaseToDelete.supplier_name}</strong>?
              </p>
              <p className="delete-subtext">
                This cannot be undone.
              </p>
            </div>
            <div className="modal-actions">
              <button
                className="btn-secondary"
                onClick={() => setPurchaseToDelete(null)}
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
                      Print entries {indexOfFirstItem + 1}–{Math.min(indexOfLastItem, purchases.length)} ({displayedPurchases.length} entries)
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
                      Print all purchase order entries ({purchases.length} total entries)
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

export default PurchasesPage;
