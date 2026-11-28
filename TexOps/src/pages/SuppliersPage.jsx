import { useState, useEffect } from 'react';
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
import * as XLSX from 'xlsx';
import SupplierModal from '../components/SupplierModal';
import './SuppliersPage.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const API_BASE_URL = `${API_BASE}/api/suppliers`;
const ITEMS_PER_PAGE = 15;

const SuppliersPage = () => {
  const [suppliers, setSuppliers] = useState([]);
  const [summary, setSummary] = useState({ total_suppliers: 0, new_this_month: 0 });
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  // Search state with debouncing
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalApiError, setModalApiError] = useState(null);

  // Print scope modal state
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printScope, setPrintScope] = useState('current');
  const [isPrintingAll, setIsPrintingAll] = useState(false);

  // Delete modal state
  const [supplierToDelete, setSupplierToDelete] = useState(null);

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

  // Fetch suppliers & summary from API
  useEffect(() => {
    let ignore = false;
    const loadSuppliers = async () => {
      try {
        const url = debouncedSearch 
          ? `${API_BASE_URL}?search=${encodeURIComponent(debouncedSearch)}`
          : API_BASE_URL;

        const [suppliersRes, summaryRes] = await Promise.all([
          fetch(url),
          fetch(`${API_BASE_URL}/summary`)
        ]);

        if (!suppliersRes.ok) {
          throw new Error('Failed to fetch suppliers');
        }
        const data = await suppliersRes.json();
        const summaryData = summaryRes.ok ? await summaryRes.json() : null;

        if (!ignore) {
          setFetchError(null);
          setSuppliers(data);
          if (summaryData) setSummary(summaryData);
        }
      } catch (err) {
        if (!ignore) {
          console.error('Fetch suppliers error:', err);
          setFetchError(err.message);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadSuppliers();

    return () => {
      ignore = true;
    };
  }, [debouncedSearch]);

  const refetchData = async () => {
    try {
      const url = debouncedSearch 
        ? `${API_BASE_URL}?search=${encodeURIComponent(debouncedSearch)}`
        : API_BASE_URL;

      const [suppliersRes, summaryRes] = await Promise.all([
        fetch(url),
        fetch(`${API_BASE_URL}/summary`)
      ]);

      if (suppliersRes.ok) {
        const data = await suppliersRes.json();
        setSuppliers(data);
      }

      if (summaryRes.ok) {
        const summaryData = await summaryRes.json();
        setSummary(summaryData);
      }
    } catch (err) {
      console.error('Refetch data error:', err);
    }
  };

  // Handle Add Supplier Submit
  const handleCreateSupplier = async (formData) => {
    try {
      setSubmitting(true);
      setModalApiError(null);

      const res = await fetch(API_BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to create supplier');
      }

      showToast(`Supplier "${data.name}" created successfully!`);
      setIsAddModalOpen(false);
      refetchData();
    } catch (err) {
      setModalApiError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Edit Supplier Submit
  const handleUpdateSupplier = async (formData) => {
    try {
      setSubmitting(true);
      setModalApiError(null);

      const res = await fetch(`${API_BASE_URL}/${editingSupplier.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to update supplier');
      }

      showToast(`Supplier "${data.name}" updated successfully!`);
      setEditingSupplier(null);
      refetchData();
    } catch (err) {
      setModalApiError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Soft Delete
  const handleConfirmDelete = async () => {
    if (!supplierToDelete) return;
    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/${supplierToDelete.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to deactivate supplier');
      }

      showToast(data.message || `Supplier "${supplierToDelete.name}" deactivated`);
      setSupplierToDelete(null);
      refetchData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Export to Excel using XLSX
  const handleExportExcel = () => {
    if (suppliers.length === 0) return;

    const exportData = suppliers.map((sup) => ({
      'Supplier Name': sup.name,
      'Phone': sup.phone || 'N/A',
      'Email': sup.email || 'N/A',
      'GST No': sup.gst_number || 'N/A',
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Suppliers');
    XLSX.writeFile(workbook, `TexOps_Suppliers_${new Date().toISOString().split('T')[0]}.xlsx`);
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
  const totalPages = Math.max(1, Math.ceil(suppliers.length / ITEMS_PER_PAGE));
  const indexOfLastItem = currentPage * ITEMS_PER_PAGE;
  const indexOfFirstItem = indexOfLastItem - ITEMS_PER_PAGE;
  const displayedSuppliers = isPrintingAll
    ? suppliers
    : suppliers.slice(indexOfFirstItem, indexOfLastItem);

  return (
    <div className="suppliers-page-container">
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

      {/* Top Summary Cards */}
      <div className="summary-cards-grid no-print">
        <div className="summary-card">
          <div className="card-icon-badge purple">
            <Users size={22} />
          </div>
          <div className="card-info">
            <span className="card-label">Total Suppliers</span>
            <div className="card-value-group">
              <span className="card-value">{summary.total_suppliers}</span>
              <span className="card-subtitle">Active suppliers</span>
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
              <span className="card-subtitle">Added in {new Date().toLocaleString('default', { month: 'long' })}</span>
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
              placeholder="Search by name, email, phone or GST..."
              value={searchTerm}
              onChange={handleSearchChange}
            />
          </div>

          <div className="action-buttons-group">
            <button 
              className="btn-action btn-outline" 
              onClick={handleExportExcel}
              disabled={suppliers.length === 0}
              title="Export visible suppliers to Excel"
            >
              <FileSpreadsheet size={16} />
              <span>Export to Excel</span>
            </button>

            <button 
              className="btn-action btn-outline" 
              onClick={handleOpenPrintModal}
              disabled={suppliers.length === 0}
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
              <span>Add New Supplier</span>
            </button>
          </div>
        </div>

        {/* Print Header (Only shows during print) */}
        <div className="print-only-header">
          <h2>TexOps ERP - Supplier Master List</h2>
          <p>Generated on {new Date().toLocaleDateString()}</p>
        </div>

        {/* Data Table */}
        <div className="table-wrapper">
          <table className="suppliers-table">
            <thead>
              <tr>
                <th>Supplier Name</th>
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
                    <td><div className="skeleton-cell w-24"></div></td>
                    <td><div className="skeleton-cell w-40"></div></td>
                    <td><div className="skeleton-cell w-24"></div></td>
                    <td className="no-print"><div className="skeleton-cell w-16 mx-auto"></div></td>
                  </tr>
                ))
              ) : suppliers.length === 0 ? (
                // Empty State
                <tr>
                  <td colSpan="5">
                    <div className="empty-state-container">
                      <div className="empty-icon-badge">
                        <Users size={32} />
                      </div>
                      <h3>No suppliers found</h3>
                      <p>
                        {debouncedSearch
                          ? `No suppliers match "${debouncedSearch}"`
                          : 'No suppliers added yet — click "+ Add New Supplier" to get started.'}
                      </p>
                      {!debouncedSearch && (
                        <button
                          className="btn-action btn-primary-add mt-12"
                          onClick={() => setIsAddModalOpen(true)}
                        >
                          <Plus size={16} />
                          <span>Add New Supplier</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                // Suppliers List
                displayedSuppliers.map((supplier) => (
                  <tr key={supplier.id}>
                    <td className="font-semibold text-primary">{supplier.name}</td>
                    <td className="font-mono text-secondary">{supplier.phone || '—'}</td>
                    <td className="text-secondary">{supplier.email || '—'}</td>
                    <td className="font-mono text-secondary">{supplier.gst_number || '—'}</td>
                    <td className="text-center no-print">
                      <div className="row-actions">
                        <button
                          className="icon-btn edit-btn"
                          onClick={() => {
                            setModalApiError(null);
                            setEditingSupplier(supplier);
                          }}
                          title="Edit Supplier"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          className="icon-btn delete-btn"
                          onClick={() => setSupplierToDelete(supplier)}
                          title="Deactivate Supplier"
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
        {suppliers.length > ITEMS_PER_PAGE && (
          <div className="pagination-container no-print">
            <div className="pagination-info">
              Showing <strong>{indexOfFirstItem + 1}</strong>–<strong>{Math.min(indexOfLastItem, suppliers.length)}</strong> of <strong>{suppliers.length}</strong> entries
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

      {/* Add Supplier Modal */}
      {isAddModalOpen && (
        <SupplierModal
          key="add-supplier-modal"
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onSubmit={handleCreateSupplier}
          isSubmitting={submitting}
          apiError={modalApiError}
        />
      )}

      {/* Edit Supplier Modal */}
      {editingSupplier && (
        <SupplierModal
          key={`edit-supplier-modal-${editingSupplier.id}`}
          isOpen={!!editingSupplier}
          initialData={editingSupplier}
          onClose={() => setEditingSupplier(null)}
          onSubmit={handleUpdateSupplier}
          isSubmitting={submitting}
          apiError={modalApiError}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {supplierToDelete && (
        <div className="modal-overlay" onClick={() => setSupplierToDelete(null)}>
          <div className="modal-container delete-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Deactivate Supplier</h2>
              <button
                className="modal-close-btn"
                onClick={() => setSupplierToDelete(null)}
                title="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="delete-dialog-content">
              <p>
                Deactivate <strong>"{supplierToDelete.name}"</strong>?
              </p>
              <p className="delete-subtext">
                It will be hidden from new transactions but existing records will be preserved.
              </p>
            </div>
            <div className="modal-actions">
              <button
                className="btn-secondary"
                onClick={() => setSupplierToDelete(null)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                className="btn-danger"
                onClick={handleConfirmDelete}
                disabled={submitting}
              >
                {submitting ? 'Deactivating...' : 'Deactivate Supplier'}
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
                      Print entries {indexOfFirstItem + 1}–{Math.min(indexOfLastItem, suppliers.length)} ({displayedSuppliers.length} entries)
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
                      Print all active suppliers ({suppliers.length} total entries)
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

export default SuppliersPage;
