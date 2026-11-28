import { useState, useEffect, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { 
  Users, 
  UserPlus, 
  Search, 
  FileSpreadsheet, 
  Printer, 
  Plus, 
  Pencil, 
  Trash2, 
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  X
} from 'lucide-react';
import CustomerModal from '../components/CustomerModal';
import './CustomersPage.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const API_BASE_URL = `${API_BASE}/api/customers`;
const ITEMS_PER_PAGE = 15;

const CustomersPage = () => {
  const [customers, setCustomers] = useState([]);
  const [summary, setSummary] = useState({ total_customers: 0, new_this_month: 0 });
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [customerToDeactivate, setCustomerToDeactivate] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalApiError, setModalApiError] = useState(null);

  // Print scope state
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printScope, setPrintScope] = useState('current'); // 'current' or 'all'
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
      setCurrentPage(1); // Reset to page 1 on search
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

      const [custRes, sumRes] = await Promise.all([
        fetch(url),
        fetch(`${API_BASE_URL}/summary`),
      ]);

      if (custRes.ok) {
        const data = await custRes.json();
        setCustomers(data);
      } else {
        setFetchError('Unable to load customer list.');
      }

      if (sumRes.ok) {
        const sumData = await sumRes.json();
        setSummary(sumData);
      }
    } catch (err) {
      console.error(err);
      setFetchError('Unable to load customer list. Please check server connection.');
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

        const [custRes, sumRes] = await Promise.all([
          fetch(url),
          fetch(`${API_BASE_URL}/summary`),
        ]);

        if (!ignore) {
          if (custRes.ok) {
            const data = await custRes.json();
            setCustomers(data);
          } else {
            setFetchError('Unable to load customer list.');
          }

          if (sumRes.ok) {
            const sumData = await sumRes.json();
            setSummary(sumData);
          }
        }
      } catch (err) {
        if (!ignore) {
          console.error(err);
          setFetchError('Unable to load customer list. Please check server connection.');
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

  // Create or Edit customer handler
  const handleCustomerSubmit = async (formData) => {
    try {
      setSubmitting(true);
      setModalApiError(null);

      const isEdit = !!editingCustomer;
      const url = isEdit ? `${API_BASE_URL}/${editingCustomer.id}` : API_BASE_URL;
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

      showToast(
        isEdit
          ? `Customer "${data.name}" updated successfully`
          : `Customer "${data.name}" added successfully`
      );

      setIsModalOpen(false);
      setEditingCustomer(null);
      loadData();
    } catch (err) {
      console.error(err);
      setModalApiError('An unexpected server error occurred.');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Deactivate (Soft Delete) Confirmation
  const handleConfirmDeactivate = async () => {
    if (!customerToDeactivate) return;
    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/${customerToDeactivate.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to deactivate customer');
      }

      showToast(data.message || 'Customer deactivated successfully');
      setCustomerToDeactivate(null);
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Export to Excel using XLSX
  const handleExportExcel = () => {
    if (customers.length === 0) return;

    const exportData = customers.map((row) => ({
      'Name': row.name,
      'Phone': row.phone,
      'Email': row.email || '—',
      'GST No': row.gst_number || '—',
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Customer List');
    XLSX.writeFile(workbook, `TexOps_Customers_${new Date().toISOString().split('T')[0]}.xlsx`);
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
  const totalPages = Math.max(1, Math.ceil(customers.length / ITEMS_PER_PAGE));
  const indexOfLastItem = currentPage * ITEMS_PER_PAGE;
  const indexOfFirstItem = indexOfLastItem - ITEMS_PER_PAGE;
  const displayedCustomers = isPrintingAll
    ? customers
    : customers.slice(indexOfFirstItem, indexOfLastItem);

  return (
    <div className="customers-page-container">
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
            <Users size={22} />
          </div>
          <div className="card-info">
            <span className="card-label">Total Customers</span>
            <div className="card-value-group">
              <span className="card-value">{summary.total_customers}</span>
              <span className="card-subtitle">Active customer accounts</span>
            </div>
          </div>
        </div>

        <div className="summary-card">
          <div className="card-icon-badge green">
            <UserPlus size={22} />
          </div>
          <div className="card-info">
            <span className="card-label">New This Month</span>
            <div className="card-value-group">
              <span className="card-value">{summary.new_this_month}</span>
              <span className="card-subtitle">Added in current month</span>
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
              placeholder="Search by name, email, phone, gst..."
              value={searchTerm}
              onChange={handleSearchChange}
            />
          </div>

          <div className="action-buttons-group">
            <button 
              className="btn-action btn-outline" 
              onClick={handleExportExcel}
              disabled={customers.length === 0}
              title="Export visible rows to Excel"
            >
              <FileSpreadsheet size={16} />
              <span>Export to Excel</span>
            </button>

            <button 
              className="btn-action btn-outline" 
              onClick={handleOpenPrintModal}
              disabled={customers.length === 0}
              title="Print Table"
            >
              <Printer size={16} />
              <span>Print</span>
            </button>

            <button 
              className="btn-action btn-primary-add"
              onClick={() => {
                setEditingCustomer(null);
                setModalApiError(null);
                setIsModalOpen(true);
              }}
            >
              <Plus size={18} />
              <span>Add New Customer</span>
            </button>
          </div>
        </div>

        {/* Print Header (Only shows during print) */}
        <div className="print-only-header">
          <h2>TexOps ERP - Customer List</h2>
          <p>Generated on {new Date().toLocaleDateString()}</p>
        </div>

        {/* Data Table */}
        <div className="table-wrapper">
          <table className="customers-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Phone</th>
                <th>Email</th>
                <th>GST No</th>
                <th className="text-center no-print">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                // Loading Skeleton Rows
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="skeleton-row">
                    <td><div className="skeleton-cell w-40"></div></td>
                    <td><div className="skeleton-cell w-28"></div></td>
                    <td><div className="skeleton-cell w-36"></div></td>
                    <td><div className="skeleton-cell w-32"></div></td>
                    <td className="no-print"><div className="skeleton-cell w-16 mx-auto"></div></td>
                  </tr>
                ))
              ) : customers.length === 0 ? (
                // Empty State
                <tr>
                  <td colSpan="5">
                    <div className="empty-state-container">
                      <div className="empty-icon-badge">
                        <Users size={32} />
                      </div>
                      <h3>No customers yet</h3>
                      <p>
                        {debouncedSearch
                          ? `No customer records match "${debouncedSearch}"`
                          : 'No customers added yet — click "+ Add New Customer" to get started.'}
                      </p>
                      {!debouncedSearch && (
                        <button
                          className="btn-action btn-primary-add mt-12"
                          onClick={() => {
                            setEditingCustomer(null);
                            setModalApiError(null);
                            setIsModalOpen(true);
                          }}
                        >
                          <Plus size={16} />
                          <span>Add New Customer</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                // Customer Rows
                displayedCustomers.map((row) => (
                  <tr key={row.id}>
                    <td className="font-semibold text-primary">{row.name}</td>
                    <td className="font-mono text-secondary">{row.phone}</td>
                    <td className="text-secondary">{row.email || '—'}</td>
                    <td className="font-mono text-secondary">{row.gst_number || '—'}</td>
                    <td className="text-center no-print">
                      <div className="row-actions">
                        <button
                          className="icon-btn edit-btn"
                          onClick={() => {
                            setEditingCustomer(row);
                            setModalApiError(null);
                            setIsModalOpen(true);
                          }}
                          title="Edit Customer"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          className="icon-btn delete-btn"
                          onClick={() => setCustomerToDeactivate(row)}
                          title="Deactivate Customer"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {!loading && customers.length > ITEMS_PER_PAGE && !isPrintingAll && (
          <div className="pagination-container no-print">
            <div className="pagination-info">
              Showing <strong>{indexOfFirstItem + 1}</strong> to{' '}
              <strong>{Math.min(indexOfLastItem, customers.length)}</strong> of{' '}
              <strong>{customers.length}</strong> entries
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

      {/* Add / Edit Customer Modal */}
      {isModalOpen && (
        <CustomerModal
          key={editingCustomer ? editingCustomer.id : 'new-customer'}
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setEditingCustomer(null);
          }}
          onSubmit={handleCustomerSubmit}
          customer={editingCustomer}
          isSubmitting={submitting}
          apiError={modalApiError}
        />
      )}

      {/* Deactivate Confirmation Dialog */}
      {customerToDeactivate && (
        <div className="modal-overlay" onClick={() => setCustomerToDeactivate(null)}>
          <div className="modal-container delete-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Deactivate Customer</h2>
              <button
                className="modal-close-btn"
                onClick={() => setCustomerToDeactivate(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="delete-dialog-content">
              <p>
                Deactivate <strong>"{customerToDeactivate.name}"</strong>?
              </p>
              <p className="delete-subtext">
                It will be hidden from new transactions but existing historical records will be preserved.
              </p>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setCustomerToDeactivate(null)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={handleConfirmDeactivate}
                disabled={submitting}
              >
                {submitting ? 'Deactivating...' : 'Deactivate Customer'}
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
              <h2>Print Customer List</h2>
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
                    <span>Prints only the {displayedCustomers.length} visible rows on page {currentPage}</span>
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
                    <strong>All Filtered Records ({customers.length})</strong>
                    <span>Prints the entire customer list matching current search criteria</span>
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

export default CustomersPage;
