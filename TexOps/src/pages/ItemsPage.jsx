import { useState, useEffect } from 'react';
import { 
  Package, 
  AlertTriangle, 
  Search, 
  FileSpreadsheet, 
  Printer, 
  Plus, 
  Pencil, 
  Trash2, 
  CheckCircle2,
  Box,
  ChevronLeft,
  ChevronRight,
  X
} from 'lucide-react';
import * as XLSX from 'xlsx';
import ItemModal from '../components/ItemModal';
import './ItemsPage.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const API_BASE_URL = `${API_BASE}/api/items`;
const ITEMS_PER_PAGE = 15;

const ItemsPage = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  
  // Search state with debouncing
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalApiError, setModalApiError] = useState(null);

  // Print scope modal state
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printScope, setPrintScope] = useState('current');
  const [isPrintingAll, setIsPrintingAll] = useState(false);

  // Delete modal state
  const [itemToDelete, setItemToDelete] = useState(null);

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

  // Fetch Items from API
  const fetchItems = async (searchQuery = '') => {
    try {
      const url = searchQuery 
        ? `${API_BASE_URL}?search=${encodeURIComponent(searchQuery)}`
        : API_BASE_URL;

      const res = await fetch(url);
      if (!res.ok) {
        throw new Error('Failed to fetch items');
      }
      const data = await res.json();
      setFetchError(null);
      setItems(data);
    } catch (err) {
      console.error('Fetch items error:', err);
      setFetchError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    const loadItems = async () => {
      try {
        const url = debouncedSearch 
          ? `${API_BASE_URL}?search=${encodeURIComponent(debouncedSearch)}`
          : API_BASE_URL;

        const res = await fetch(url);
        if (!res.ok) {
          throw new Error('Failed to fetch items');
        }
        const data = await res.json();
        if (!ignore) {
          setFetchError(null);
          setItems(data);
        }
      } catch (err) {
        if (!ignore) {
          console.error('Fetch items error:', err);
          setFetchError(err.message);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadItems();
    return () => {
      ignore = true;
    };
  }, [debouncedSearch]);

  // Computed summary card metrics
  const totalItemsCount = items.length;
  const reorderCount = items.filter(
    (item) => Number(item.current_stock) < Number(item.reorder_level)
  ).length;

  // Pagination calculations
  const totalPages = Math.max(1, Math.ceil(items.length / ITEMS_PER_PAGE));
  const indexOfLastItem = currentPage * ITEMS_PER_PAGE;
  const indexOfFirstItem = indexOfLastItem - ITEMS_PER_PAGE;
  const displayedItems = isPrintingAll
    ? items
    : items.slice(indexOfFirstItem, indexOfLastItem);

  // Handle Add Item Submit
  const handleCreateItem = async (formData) => {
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
        throw new Error(data.error || 'Failed to create item');
      }

      showToast(`Item "${data.name}" created successfully!`);
      setIsAddModalOpen(false);
      fetchItems(debouncedSearch);
    } catch (err) {
      setModalApiError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Edit Item Submit
  const handleUpdateItem = async (formData) => {
    try {
      setSubmitting(true);
      setModalApiError(null);

      const res = await fetch(`${API_BASE_URL}/${editingItem.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to update item');
      }

      showToast(`Item "${data.name}" updated successfully!`);
      setEditingItem(null);
      fetchItems(debouncedSearch);
    } catch (err) {
      setModalApiError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Soft Delete
  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/${itemToDelete.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to deactivate item');
      }

      showToast(data.message || `Item "${itemToDelete.name}" deactivated`);
      setItemToDelete(null);
      fetchItems(debouncedSearch);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Export to Excel using XLSX
  const handleExportExcel = () => {
    if (items.length === 0) return;

    const exportData = items.map((item) => ({
      'Item Code': item.item_code,
      'Item Name': item.name,
      'Category': item.category === 'raw_material' ? 'Raw Material' : 'Finished Good',
      'Unit': item.unit,
      'Current Stock': item.current_stock,
      'Reorder Level': item.reorder_level,
      'Status': Number(item.current_stock) < Number(item.reorder_level) ? 'Low Stock' : 'In Stock',
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Items');
    XLSX.writeFile(workbook, `TexOps_Items_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // Open Print Modal
  const handleOpenPrintModal = () => {
    setPrintScope('current');
    setIsPrintModalOpen(true);
  };

  // Execute Print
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

  return (
    <div className="items-page-container">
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
            <Package size={22} />
          </div>
          <div className="card-info">
            <span className="card-label">Total Items</span>
            <div className="card-value-group">
              <span className="card-value">{totalItemsCount}</span>
              <span className="card-subtitle">Active master items</span>
            </div>
          </div>
        </div>

        <div className="summary-card">
          <div className="card-icon-badge orange">
            <AlertTriangle size={22} />
          </div>
          <div className="card-info">
            <span className="card-label">Items Needing Reorder</span>
            <div className="card-value-group">
              <span className="card-value">{reorderCount}</span>
              <span className="card-subtitle">Stock below reorder level</span>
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
              placeholder="Search by code or name..."
              value={searchTerm}
              onChange={handleSearchChange}
            />
          </div>

          <div className="action-buttons-group">
            <button 
              className="btn-action btn-outline" 
              onClick={handleExportExcel}
              disabled={items.length === 0}
              title="Export visible items to Excel"
            >
              <FileSpreadsheet size={16} />
              <span>Export to Excel</span>
            </button>

            <button 
              className="btn-action btn-outline" 
              onClick={handleOpenPrintModal}
              disabled={items.length === 0}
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
              <span>Add Item</span>
            </button>
          </div>
        </div>

        {/* Print Header (Only shows during print) */}
        <div className="print-only-header">
          <h2>TexOps ERP - Master Items List</h2>
          <p>Generated on {new Date().toLocaleDateString()}</p>
        </div>

        {/* Data Table */}
        <div className="table-wrapper">
          <table className="items-table">
            <thead>
              <tr>
                <th>Item Code</th>
                <th>Item Name</th>
                <th>Category</th>
                <th>Unit</th>
                <th className="text-right">Current Stock</th>
                <th className="text-right">Reorder Level</th>
                <th className="text-center">Status</th>
                <th className="text-center no-print">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                // Loading Skeleton Rows
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="skeleton-row">
                    <td><div className="skeleton-cell w-20"></div></td>
                    <td><div className="skeleton-cell w-40"></div></td>
                    <td><div className="skeleton-cell w-24"></div></td>
                    <td><div className="skeleton-cell w-16"></div></td>
                    <td><div className="skeleton-cell w-16 ml-auto"></div></td>
                    <td><div className="skeleton-cell w-16 ml-auto"></div></td>
                    <td><div className="skeleton-cell w-20 mx-auto"></div></td>
                    <td className="no-print"><div className="skeleton-cell w-16 mx-auto"></div></td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                // Empty State
                <tr>
                  <td colSpan="8">
                    <div className="empty-state-container">
                      <div className="empty-icon-badge">
                        <Box size={32} />
                      </div>
                      <h3>No items found</h3>
                      <p>
                        {debouncedSearch
                          ? `No items match "${debouncedSearch}"`
                          : 'No items created yet — click "+ Add Item" to get started.'}
                      </p>
                      {!debouncedSearch && (
                        <button
                          className="btn-action btn-primary-add mt-12"
                          onClick={() => setIsAddModalOpen(true)}
                        >
                          <Plus size={16} />
                          <span>Add Item</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                // Items List
                displayedItems.map((item) => {
                  const isLowStock = Number(item.current_stock) < Number(item.reorder_level);
                  return (
                    <tr key={item.id}>
                      <td className="font-mono text-bold">{item.item_code}</td>
                      <td className="font-semibold text-primary">{item.name}</td>
                      <td>
                        <span className={`category-tag ${item.category}`}>
                          {item.category === 'raw_material' ? 'Raw Material' : 'Finished Good'}
                        </span>
                      </td>
                      <td className="text-secondary">{item.unit}</td>
                      <td className="text-right font-mono">{Number(item.current_stock).toFixed(2)}</td>
                      <td className="text-right font-mono">{Number(item.reorder_level).toFixed(2)}</td>
                      <td className="text-center">
                        <span className={`status-badge ${isLowStock ? 'low-stock' : 'in-stock'}`}>
                          {isLowStock ? 'Low Stock' : 'In Stock'}
                        </span>
                      </td>
                      <td className="text-center no-print">
                        <div className="row-actions">
                          <button
                            className="icon-btn edit-btn"
                            onClick={() => {
                              setModalApiError(null);
                              setEditingItem(item);
                            }}
                            title="Edit Item"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            className="icon-btn delete-btn"
                            onClick={() => setItemToDelete(item)}
                            title="Deactivate Item"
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
        {items.length > ITEMS_PER_PAGE && (
          <div className="pagination-container no-print">
            <div className="pagination-info">
              Showing <strong>{indexOfFirstItem + 1}</strong>–<strong>{Math.min(indexOfLastItem, items.length)}</strong> of <strong>{items.length}</strong> entries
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

      {/* Add Item Modal */}
      <ItemModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSubmit={handleCreateItem}
        isSubmitting={submitting}
        apiError={modalApiError}
      />

      {/* Edit Item Modal */}
      {editingItem && (
        <ItemModal
          isOpen={!!editingItem}
          initialData={editingItem}
          onClose={() => setEditingItem(null)}
          onSubmit={handleUpdateItem}
          isSubmitting={submitting}
          apiError={modalApiError}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {itemToDelete && (
        <div className="modal-overlay" onClick={() => setItemToDelete(null)}>
          <div className="modal-container delete-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Deactivate Item</h2>
            </div>
            <div className="delete-dialog-content">
              <p>
                Deactivate <strong>"{itemToDelete.name}"</strong>?
              </p>
              <p className="delete-subtext">
                It will be hidden from new transactions but existing historical records will be preserved.
              </p>
            </div>
            <div className="modal-actions">
              <button
                className="btn-secondary"
                onClick={() => setItemToDelete(null)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                className="btn-danger"
                onClick={handleConfirmDelete}
                disabled={submitting}
              >
                {submitting ? 'Deactivating...' : 'Deactivate Item'}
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
                      Print entries {indexOfFirstItem + 1}–{Math.min(indexOfLastItem, items.length)} ({displayedItems.length} entries)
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
                      Print all active items ({items.length} total entries)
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

export default ItemsPage;
