import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { 
  FileSpreadsheet, 
  Clock, 
  CheckCircle2,
  Search, 
  Printer, 
  Plus, 
  Pencil, 
  Trash2, 
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  X,
  FileDown
} from 'lucide-react';
import './QuotationListPage.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const API_BASE_URL = `${API_BASE}/api/quotations`;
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

const QuotationListPage = () => {
  const navigate = useNavigate();

  const [quotations, setQuotations] = useState([]);
  const [summary, setSummary] = useState({ total_quotations: 0, pending: 0, approved: 0 });
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);

  // Action dialog states
  const [quotationToDelete, setQuotationToDelete] = useState(null);
  const [quotationToApprove, setQuotationToApprove] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Print list table modal
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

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

  useEffect(() => {
    let ignore = false;

    const fetchData = async () => {
      try {
        const url = debouncedSearch.trim()
          ? `${API_BASE_URL}?search=${encodeURIComponent(debouncedSearch.trim())}`
          : API_BASE_URL;

        const [qRes, sumRes] = await Promise.all([
          fetch(url),
          fetch(`${API_BASE_URL}/summary`),
        ]);

        if (!ignore) {
          if (qRes.ok) {
            const data = await qRes.json();
            setQuotations(data);
          } else {
            setFetchError('Unable to load quotation list.');
          }

          if (sumRes.ok) {
            const sumData = await sumRes.json();
            setSummary(sumData);
          }
        }
      } catch (err) {
        if (!ignore) {
          console.error('Error loading quotations:', err);
          setFetchError('Connection error while loading quotation records.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      ignore = true;
    };
  }, [debouncedSearch]);

  const loadData = useCallback(() => {
    setLoading(true);
    setFetchError(null);
    setDebouncedSearch((s) => s);
  }, []);

  // Export to Excel
  const handleExportExcel = () => {
    if (quotations.length === 0) {
      showToast('No quotation data available to export', 'error');
      return;
    }

    const excelData = quotations.map((q) => ({
      'Quotation No.': q.quotation_number,
      'Customer Name': q.customer_name || 'N/A',
      'Total Amount': formatIndianCurrency(q.total),
      'Status': q.status === 'approved' ? 'Approved' : 'Pending',
      'Date': q.quotation_date ? new Date(q.quotation_date).toLocaleDateString('en-IN') : 'N/A',
    }));

    const worksheet = XLSX.utils.json_to_sheet(excelData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Quotations');
    XLSX.writeFile(workbook, `TexOps_Quotations_${new Date().toISOString().split('T')[0]}.xlsx`);
    showToast('Quotations exported to Excel successfully');
  };

  // Handle Delete Confirmation
  const confirmDelete = async () => {
    if (!quotationToDelete) return;
    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/${quotationToDelete.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete quotation');
      }

      showToast('Quotation deleted successfully');
      setQuotationToDelete(null);
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Mark as Approved Confirmation
  const confirmMarkApproved = async () => {
    if (!quotationToApprove) return;
    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/${quotationToApprove.id}/mark-approved`, {
        method: 'PUT',
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to approve quotation');
      }

      showToast('Quotation marked as approved');
      setQuotationToApprove(null);
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Download Individual Quotation PDF
  const handleDownloadPdf = (quotationId, quotationNumber) => {
    showToast(`Downloading Quotation #${quotationNumber} PDF...`);
    const pdfUrl = `${API_BASE_URL}/${quotationId}/pdf`;
    window.open(pdfUrl, '_blank');
  };

  // Pagination logic
  const totalPages = Math.ceil(quotations.length / ITEMS_PER_PAGE) || 1;
  const paginatedQuotations = quotations.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <div className="quotation-list-container">
      {/* Toast Notification */}
      {toast && (
        <div className={`toast-notification ${toast.type}`}>
          <CheckCircle2 size={18} />
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Metric Cards */}
      <div className="quotation-summary-grid">
        <div className="summary-card total">
          <div className="card-icon-wrapper blue">
            <FileSpreadsheet size={22} />
          </div>
          <div className="card-content">
            <span className="card-title">Total Quotations</span>
            <span className="card-value">{summary.total_quotations || 0}</span>
          </div>
        </div>

        <div className="summary-card pending">
          <div className="card-icon-wrapper amber">
            <Clock size={22} />
          </div>
          <div className="card-content">
            <span className="card-title">Pending</span>
            <span className="card-value">{summary.pending || 0}</span>
          </div>
        </div>

        <div className="summary-card approved">
          <div className="card-icon-wrapper green">
            <CheckCircle2 size={22} />
          </div>
          <div className="card-content">
            <span className="card-title">Approved</span>
            <span className="card-value">{summary.approved || 0}</span>
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="table-card">
        {/* Header Action Bar */}
        <div className="table-header-bar">
          <div className="search-box">
            <Search size={18} className="search-icon" />
            <input
              type="text"
              placeholder="Search by quotation no., customer name, status"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button className="clear-search-btn" onClick={() => setSearchTerm('')}>
                <X size={14} />
              </button>
            )}
          </div>

          <div className="header-action-buttons">
            <button className="btn-secondary" onClick={handleExportExcel} title="Export visible data to Excel">
              <FileSpreadsheet size={16} />
              <span>Export to Excel</span>
            </button>

            <button className="btn-secondary" onClick={() => setIsPrintModalOpen(true)} title="Print Quotations List">
              <Printer size={16} />
              <span>Print</span>
            </button>

            <button className="btn-primary" onClick={() => navigate('/quotations/new')}>
              <Plus size={18} />
              <span>New Quotation</span>
            </button>
          </div>
        </div>

        {/* Fetch Error Banner */}
        {fetchError && (
          <div className="fetch-error-banner">
            <AlertTriangle size={18} />
            <span>{fetchError}</span>
            <button className="btn-retry" onClick={loadData}>Retry</button>
          </div>
        )}

        {/* Data Table */}
        <div className="table-wrapper">
          <table className="quotation-table">
            <thead>
              <tr>
                <th>Quotation No.</th>
                <th>Customer Name</th>
                <th className="text-right">Total Amount</th>
                <th className="text-center">Status</th>
                <th>Date</th>
                <th className="text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                // Skeleton Loader
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx} className="skeleton-row">
                    <td><div className="skeleton-cell w-80"></div></td>
                    <td><div className="skeleton-cell w-150"></div></td>
                    <td><div className="skeleton-cell w-100"></div></td>
                    <td><div className="skeleton-cell w-70"></div></td>
                    <td><div className="skeleton-cell w-80"></div></td>
                    <td><div className="skeleton-cell w-100"></div></td>
                  </tr>
                ))
              ) : paginatedQuotations.length === 0 ? (
                // Empty State
                <tr>
                  <td colSpan="6" className="empty-state-td">
                    <div className="empty-state-box">
                      <FileSpreadsheet size={40} className="empty-icon" />
                      <p className="empty-title">No quotations yet — click New Quotation to get started</p>
                      <button className="btn-primary mt-12" onClick={() => navigate('/quotations/new')}>
                        <Plus size={16} />
                        <span>Create First Quotation</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedQuotations.map((row) => {
                  const isPending = row.status === 'pending';
                  const formattedDate = row.quotation_date
                    ? new Date(row.quotation_date).toLocaleDateString('en-IN')
                    : '—';

                  return (
                    <tr key={row.id}>
                      <td className="font-mono font-semibold text-primary">
                        #{row.quotation_number}
                      </td>

                      <td className="font-semibold text-secondary">
                        {row.customer_name || 'N/A'}
                      </td>

                      <td className="text-right font-mono font-semibold text-primary">
                        {formatIndianCurrency(row.total)}
                      </td>

                      <td className="text-center">
                        <span className={`status-badge ${isPending ? 'status-pending' : 'status-paid'}`}>
                          {isPending ? '🟡 Pending' : '🟢 Approved'}
                        </span>
                      </td>

                      <td className="text-secondary">
                        {formattedDate}
                      </td>

                      <td className="text-center">
                        <div className="action-buttons-group">
                          {/* Mark as Approved (Visible only if pending) */}
                          {isPending && (
                            <button
                              className="action-btn approve-btn"
                              onClick={() => setQuotationToApprove(row)}
                              title="Mark Quotation as Approved"
                            >
                              <CheckCircle size={16} />
                            </button>
                          )}

                          {/* Edit Pencil (Enabled only if pending) */}
                          <button
                            className={`action-btn edit-btn ${!isPending ? 'btn-disabled' : ''}`}
                            disabled={!isPending}
                            onClick={() => isPending && navigate(`/quotations/${row.id}/edit`)}
                            title={isPending ? "Edit Quotation" : "Approved quotations are locked"}
                          >
                            <Pencil size={16} />
                          </button>

                          {/* Delete Trash (Enabled only if pending) */}
                          <button
                            className={`action-btn delete-btn ${!isPending ? 'btn-disabled' : ''}`}
                            disabled={!isPending}
                            onClick={() => isPending && setQuotationToDelete(row)}
                            title={isPending ? "Delete Quotation" : "Approved quotations cannot be deleted"}
                          >
                            <Trash2 size={16} />
                          </button>

                          {/* Download / Print PDF (Always enabled) */}
                          <button
                            className="action-btn pdf-btn"
                            onClick={() => handleDownloadPdf(row.id, row.quotation_number)}
                            title="Download Quotation PDF"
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

        {/* Footer Pagination (Only shown when entries > 15) */}
        {!loading && quotations.length > ITEMS_PER_PAGE && (
          <div className="table-footer-bar">
            <span className="pagination-info">
              Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1} to{' '}
              {Math.min(currentPage * ITEMS_PER_PAGE, quotations.length)} of {quotations.length} records
            </span>

            <div className="pagination-controls">
              <button
                className="pagination-btn"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              >
                <ChevronLeft size={16} />
              </button>
              <span className="page-num">
                Page {currentPage} of {totalPages}
              </span>
              <button
                className="pagination-btn"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      {quotationToDelete && (
        <div className="modal-overlay" onClick={() => setQuotationToDelete(null)}>
          <div className="modal-container delete-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Delete Quotation</h2>
              <button
                className="modal-close-btn"
                onClick={() => setQuotationToDelete(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="delete-dialog-content">
              <p>
                Delete quotation <strong>#{quotationToDelete.quotation_number}</strong>?
              </p>
              <p className="delete-subtext">
                This cannot be undone.
              </p>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setQuotationToDelete(null)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={confirmDelete}
                disabled={submitting}
              >
                {submitting ? 'Deleting...' : 'Delete Quotation'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mark Approved Confirmation Dialog */}
      {quotationToApprove && (
        <div className="modal-overlay" onClick={() => setQuotationToApprove(null)}>
          <div className="modal-container delete-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Mark Quotation as Approved</h2>
              <button
                className="modal-close-btn"
                onClick={() => setQuotationToApprove(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="delete-dialog-content">
              <p>
                Mark Quotation <strong>#{quotationToApprove.quotation_number}</strong> as Approved?
              </p>
              <p className="delete-subtext">
                This will lock the quotation from further edits or deletion.
              </p>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setQuotationToApprove(null)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={confirmMarkApproved}
                disabled={submitting}
              >
                {submitting ? 'Processing...' : 'Confirm Mark as Approved'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Print List Table Dialog */}
      {isPrintModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card print-dialog-card">
            <div className="modal-header">
              <h3>Print Quotations List</h3>
              <button className="close-btn" onClick={() => setIsPrintModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <p>Trigger clean browser print view for quotations table list?</p>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setIsPrintModalOpen(false)}>
                Cancel
              </button>
              <button
                className="btn-primary"
                onClick={() => {
                  setIsPrintModalOpen(false);
                  setTimeout(() => window.print(), 200);
                }}
              >
                Trigger Print
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default QuotationListPage;
