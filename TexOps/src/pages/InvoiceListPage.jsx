import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { 
  FileText, 
  Clock, 
  Search, 
  FileSpreadsheet, 
  Printer, 
  Plus, 
  Pencil, 
  Trash2, 
  CheckCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  X,
  FileDown
} from 'lucide-react';
import './InvoiceListPage.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const API_BASE_URL = `${API_BASE}/api/invoices`;
const ITEMS_PER_PAGE = 15;

/**
 * Format Indian Currency ₹1,00,000.00
 */
const formatIndianCurrency = (amount) => {
  const num = Number(amount) || 0;
  return '₹' + num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const InvoiceListPage = () => {
  const navigate = useNavigate();

  const [invoices, setInvoices] = useState([]);
  const [summary, setSummary] = useState({ total_invoices: 0, pending: 0 });
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);

  // Action dialog states
  const [invoiceToDelete, setInvoiceToDelete] = useState(null);
  const [invoiceToMarkPaid, setInvoiceToMarkPaid] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Print list table scope
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printScope, setPrintScope] = useState('current');
  const [isPrintingAll, setIsPrintingAll] = useState(false);

  // Toast notification state
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Debounce search input by 300ms
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setFetchError(null);
      const url = debouncedSearch.trim()
        ? `${API_BASE_URL}?search=${encodeURIComponent(debouncedSearch.trim())}`
        : API_BASE_URL;

      const [invRes, sumRes] = await Promise.all([
        fetch(url),
        fetch(`${API_BASE_URL}/summary`),
      ]);

      if (invRes.ok) {
        const data = await invRes.json();
        setInvoices(data);
      } else {
        setFetchError('Unable to load invoice list.');
      }

      if (sumRes.ok) {
        const sumData = await sumRes.json();
        setSummary(sumData);
      }
    } catch (err) {
      console.error(err);
      setFetchError('Unable to load invoice list. Please check server connection.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    let ignore = false;
    const runFetch = async () => {
      try {
        const url = debouncedSearch.trim()
          ? `${API_BASE_URL}?search=${encodeURIComponent(debouncedSearch.trim())}`
          : API_BASE_URL;

        const [invRes, sumRes] = await Promise.all([
          fetch(url),
          fetch(`${API_BASE_URL}/summary`),
        ]);

        if (!ignore) {
          if (invRes.ok) {
            const data = await invRes.json();
            setInvoices(data);
          } else {
            setFetchError('Unable to load invoice list.');
          }

          if (sumRes.ok) {
            const sumData = await sumRes.json();
            setSummary(sumData);
          }
        }
      } catch (err) {
        if (!ignore) {
          console.error(err);
          setFetchError('Unable to load invoice list. Please check server connection.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    runFetch();

    return () => {
      ignore = true;
    };
  }, [debouncedSearch]);

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
  };

  // Mark as Paid handler
  const handleConfirmMarkPaid = async () => {
    if (!invoiceToMarkPaid) return;
    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/${invoiceToMarkPaid.id}/mark-paid`, {
        method: 'PUT',
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to mark invoice as paid');
      }

      showToast(`Invoice #${invoiceToMarkPaid.invoice_number} marked as paid`);
      setInvoiceToMarkPaid(null);
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Delete invoice handler
  const handleConfirmDelete = async () => {
    if (!invoiceToDelete) return;
    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/${invoiceToDelete.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete invoice');
      }

      showToast(`Invoice #${invoiceToDelete.invoice_number} deleted successfully`);
      setInvoiceToDelete(null);
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Export to Excel using XLSX
  const handleExportExcel = () => {
    if (invoices.length === 0) return;

    const exportData = invoices.map((row) => ({
      'Invoice No.': row.invoice_number,
      'Customer Name': row.customer_name,
      'Total Amount': formatIndianCurrency(row.total),
      'Status': row.payment_status === 'paid' ? 'Paid' : 'Pending',
      'Date': row.invoice_date ? new Date(row.invoice_date).toLocaleDateString('en-IN') : '—',
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Invoices');
    XLSX.writeFile(workbook, `TexOps_Invoices_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // Download PDF Invoice directly
  const handleDownloadPdf = (row) => {
    window.open(`${API_BASE_URL}/${row.id}/pdf`, '_blank');
  };

  // Print List Table modal handlers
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
  const totalPages = Math.max(1, Math.ceil(invoices.length / ITEMS_PER_PAGE));
  const indexOfLastItem = currentPage * ITEMS_PER_PAGE;
  const indexOfFirstItem = indexOfLastItem - ITEMS_PER_PAGE;
  const displayedInvoices = isPrintingAll
    ? invoices
    : invoices.slice(indexOfFirstItem, indexOfLastItem);

  return (
    <div className="invoices-page-container">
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

      {/* Top 2 Summary Cards */}
      <div className="summary-cards-grid-2col no-print">
        <div className="summary-card">
          <div className="card-icon-badge purple">
            <FileText size={22} />
          </div>
          <div className="card-info">
            <span className="card-label">Total Invoices</span>
            <div className="card-value-group">
              <span className="card-value">{summary.total_invoices}</span>
              <span className="card-subtitle">All generated invoices</span>
            </div>
          </div>
        </div>

        <div className="summary-card">
          <div className="card-icon-badge amber">
            <Clock size={22} />
          </div>
          <div className="card-info">
            <span className="card-label">Pending</span>
            <div className="card-value-group">
              <span className="card-value">{summary.pending}</span>
              <span className="card-subtitle">Awaiting payment</span>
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
              placeholder="Search by invoice no., customer name, status..."
              value={searchTerm}
              onChange={handleSearchChange}
            />
          </div>

          <div className="action-buttons-group">
            <button 
              className="btn-action btn-outline" 
              onClick={handleExportExcel}
              disabled={invoices.length === 0}
              title="Export visible rows to Excel"
            >
              <FileSpreadsheet size={16} />
              <span>Export to Excel</span>
            </button>

            <button 
              className="btn-action btn-outline" 
              onClick={handleOpenPrintModal}
              disabled={invoices.length === 0}
              title="Print Table"
            >
              <Printer size={16} />
              <span>Print</span>
            </button>

            <button 
              className="btn-action btn-primary-add"
              onClick={() => navigate('/invoices/new')}
            >
              <Plus size={18} />
              <span>Add Invoice</span>
            </button>
          </div>
        </div>

        {/* Print Header (Only shows during print) */}
        <div className="print-only-header">
          <h2>TexOps ERP - Invoice Log</h2>
          <p>Generated on {new Date().toLocaleDateString()}</p>
        </div>

        {/* Data Table */}
        <div className="table-wrapper">
          <table className="invoices-table">
            <thead>
              <tr>
                <th>Invoice No.</th>
                <th>Customer Name</th>
                <th className="text-right">Total Amount</th>
                <th className="text-center">Status</th>
                <th>Date</th>
                <th className="text-center no-print">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                // Loading Skeleton Rows
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="skeleton-row">
                    <td><div className="skeleton-cell w-28"></div></td>
                    <td><div className="skeleton-cell w-40"></div></td>
                    <td><div className="skeleton-cell w-28 ml-auto"></div></td>
                    <td><div className="skeleton-cell w-24 mx-auto"></div></td>
                    <td><div className="skeleton-cell w-24"></div></td>
                    <td className="no-print"><div className="skeleton-cell w-24 mx-auto"></div></td>
                  </tr>
                ))
              ) : invoices.length === 0 ? (
                // Empty State
                <tr>
                  <td colSpan="6">
                    <div className="empty-state-container">
                      <div className="empty-icon-badge">
                        <FileText size={32} />
                      </div>
                      <h3>No invoices yet</h3>
                      <p>
                        {debouncedSearch
                          ? `No invoice records match "${debouncedSearch}"`
                          : 'No invoices created yet — click "+ Add Invoice" to get started.'}
                      </p>
                      {!debouncedSearch && (
                        <button
                          className="btn-action btn-primary-add mt-12"
                          onClick={() => navigate('/invoices/new')}
                        >
                          <Plus size={16} />
                          <span>Add Invoice</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                // Invoice Rows
                displayedInvoices.map((row) => {
                  const isPending = row.payment_status === 'pending';

                  return (
                    <tr key={row.id}>
                      <td className="font-mono font-semibold text-primary">#{row.invoice_number}</td>
                      <td className="font-semibold text-secondary">{row.customer_name}</td>
                      <td className="text-right font-mono font-semibold text-primary">
                        {formatIndianCurrency(row.total)}
                      </td>
                      <td className="text-center">
                        <span className={`status-badge ${isPending ? 'status-pending' : 'status-paid'}`}>
                          {isPending ? '🟡 Pending' : '🟢 Paid'}
                        </span>
                      </td>
                      <td className="text-secondary">
                        {row.invoice_date ? new Date(row.invoice_date).toLocaleDateString('en-IN') : '—'}
                      </td>
                      <td className="text-center no-print">
                        <div className="row-actions">
                          {/* Mark as Paid Action Button */}
                          {isPending && (
                            <button
                              className="icon-btn pay-btn"
                              onClick={() => setInvoiceToMarkPaid(row)}
                              title="Mark Invoice as Paid"
                            >
                              <CheckCircle size={16} />
                            </button>
                          )}

                          {/* Edit Pencil Icon */}
                          <button
                            className={`icon-btn edit-btn ${!isPending ? 'btn-disabled' : ''}`}
                            onClick={() => isPending && navigate(`/invoices/${row.id}/edit`)}
                            disabled={!isPending}
                            title={isPending ? 'Edit Pending Invoice' : 'Paid invoices cannot be edited'}
                          >
                            <Pencil size={16} />
                          </button>

                          {/* Delete Trash Icon */}
                          <button
                            className={`icon-btn delete-btn ${!isPending ? 'btn-disabled' : ''}`}
                            onClick={() => isPending && setInvoiceToDelete(row)}
                            disabled={!isPending}
                            title={isPending ? 'Delete Pending Invoice' : 'Paid invoices cannot be deleted'}
                          >
                            <Trash2 size={16} />
                          </button>

                          {/* Print PDF Download Icon */}
                          <button
                            className="icon-btn print-pdf-btn"
                            onClick={() => handleDownloadPdf(row)}
                            title="Download PDF Invoice"
                          >
                            <FileDown size={16} />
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
        {!loading && invoices.length > ITEMS_PER_PAGE && !isPrintingAll && (
          <div className="pagination-container no-print">
            <div className="pagination-info">
              Showing <strong>{indexOfFirstItem + 1}</strong> to{' '}
              <strong>{Math.min(indexOfLastItem, invoices.length)}</strong> of{' '}
              <strong>{invoices.length}</strong> entries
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

      {/* Mark as Paid Confirmation Dialog */}
      {invoiceToMarkPaid && (
        <div className="modal-overlay" onClick={() => setInvoiceToMarkPaid(null)}>
          <div className="modal-container delete-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Mark Invoice as Paid</h2>
              <button
                className="modal-close-btn"
                onClick={() => setInvoiceToMarkPaid(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="delete-dialog-content">
              <p>
                Mark Invoice <strong>#{invoiceToMarkPaid.invoice_number}</strong> as Paid?
              </p>
              <p className="delete-subtext">
                This will lock the invoice from further edits or deletion.
              </p>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setInvoiceToMarkPaid(null)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={handleConfirmMarkPaid}
                disabled={submitting}
              >
                {submitting ? 'Processing...' : 'Confirm Mark as Paid'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {invoiceToDelete && (
        <div className="modal-overlay" onClick={() => setInvoiceToDelete(null)}>
          <div className="modal-container delete-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Delete Invoice</h2>
              <button
                className="modal-close-btn"
                onClick={() => setInvoiceToDelete(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="delete-dialog-content">
              <p>
                Delete invoice <strong>#{invoiceToDelete.invoice_number}</strong>?
              </p>
              <p className="delete-subtext">
                This cannot be undone.
              </p>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setInvoiceToDelete(null)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={handleConfirmDelete}
                disabled={submitting}
              >
                {submitting ? 'Deleting...' : 'Delete Invoice'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Print Scope Selector Dialog */}
      {isPrintModalOpen && (
        <div className="modal-overlay" onClick={() => setIsPrintModalOpen(false)}>
          <div className="modal-container print-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Print Invoice List</h2>
              <button className="modal-close-btn" onClick={() => setIsPrintModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="print-dialog-content">
              <p className="print-subtitle">Select which records you want to include in the print view:</p>
              <div className="radio-group">
                <label className={`radio-card ${printScope === 'current' ? 'selected' : ''}`}>
                  <input
                    type="radio"
                    name="printScope"
                    value="current"
                    checked={printScope === 'current'}
                    onChange={() => setPrintScope('current')}
                  />
                  <div className="radio-text">
                    <strong>Current Page Only</strong>
                    <span>Prints only the {displayedInvoices.length} visible rows on page {currentPage}</span>
                  </div>
                </label>

                <label className={`radio-card ${printScope === 'all' ? 'selected' : ''}`}>
                  <input
                    type="radio"
                    name="printScope"
                    value="all"
                    checked={printScope === 'all'}
                    onChange={() => setPrintScope('all')}
                  />
                  <div className="radio-text">
                    <strong>All Filtered Records ({invoices.length})</strong>
                    <span>Prints the entire invoice list matching current search criteria</span>
                  </div>
                </label>
              </div>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setIsPrintModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={handleExecutePrint}
              >
                Proceed to Print
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InvoiceListPage;
