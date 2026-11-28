import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  ArrowLeft, 
  Plus, 
  Trash2, 
  AlertCircle, 
  CheckCircle2, 
  FileText,
  X
} from 'lucide-react';
import CustomSelect from '../components/common/CustomSelect';
import CustomDatePicker from '../components/common/CustomDatePicker';
import './QuotationFormPage.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const API_QUOTATIONS_URL = `${API_BASE}/api/quotations`;
const API_CUSTOMERS_URL = `${API_BASE}/api/customers`;
const API_ITEMS_URL = `${API_BASE}/api/items?category=finished_good`;
const API_PROCESSED_INVENTORY_URL = `${API_BASE}/api/processed-inventory`;
const API_COMPANY_DETAILS_URL = `${API_BASE}/api/company-details`;

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getTodayDate = () => new Date().toISOString().split('T')[0];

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

const QuotationFormPage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = !!id;

  const [loading, setLoading] = useState(isEditMode);
  const [submitting, setSubmitting] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [finishedGoodItems, setFinishedGoodItems] = useState([]);
  const [stockMap, setStockMap] = useState({});
  const [companyDetails, setCompanyDetails] = useState({
    name: 'TexOps',
    address: 'Plot No. 27, MIDC Industrial Estate, Andheri East, Mumbai, Maharashtra 400093, India',
    phone: '9191919191',
    email: 'texops26@gmail.com',
  });

  // Toast & API error state
  const [toast, setToast] = useState(null);
  const [globalError, setGlobalError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  // Form State
  const [formData, setFormData] = useState({
    quotation_number: '',
    customer_id: '',
    client_address: '',
    client_phone: '',
    client_email: '',
    client_gst: '',
    has_phone_on_file: false,
    has_email_on_file: false,
    has_gst_on_file: false,
    quotation_date: getTodayDate(),
    valid_till: '',
    items: [
      {
        item_id: '',
        quantity: '',
        rate: '',
        unit: 'pcs',
        discount_type: 'percent',
        discount_value: '0',
        hsn_code: '',
      },
    ],
    show_discount: false,
    discount_type: 'percent',
    discount_value: '0',
    show_tax: false,
    tax_type: 'percent',
    tax_value: '0',
    show_shipping: false,
    shipping_type: 'flat',
    shipping_value: '0',
    notes: '',
    terms: '',
  });

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Fetch Dropdown Data & Stock Map
  useEffect(() => {
    let ignore = false;
    const fetchDropdowns = async () => {
      try {
        const [custRes, itemsRes, compRes, stockRes] = await Promise.all([
          fetch(API_CUSTOMERS_URL),
          fetch(API_ITEMS_URL),
          fetch(API_COMPANY_DETAILS_URL),
          fetch(API_PROCESSED_INVENTORY_URL),
        ]);

        if (!ignore) {
          if (custRes.ok) {
            const custData = await custRes.json();
            setCustomers(custData.filter((c) => c.is_active !== false));
          }

          if (itemsRes.ok) {
            const itemsData = await itemsRes.json();
            setFinishedGoodItems(itemsData.filter((i) => i.is_active !== false));
          }

          if (compRes.ok) {
            const compData = await compRes.json();
            setCompanyDetails(compData);
          }

          if (stockRes.ok) {
            const stockData = await stockRes.json();
            // Map total stock per item_id
            const sMap = {};
            stockData.forEach((pi) => {
              const iId = String(pi.item_id);
              sMap[iId] = (sMap[iId] || 0) + (Number(pi.quantity) || 0);
            });
            setStockMap(sMap);
          }
        }
      } catch (err) {
        if (!ignore) {
          console.error('Error fetching quotation dropdown data:', err);
        }
      }
    };

    fetchDropdowns();

    return () => {
      ignore = true;
    };
  }, []);

  // Generate default Quotation Number for new quotation (e.g. QTN-1001)
  useEffect(() => {
    if (!isEditMode) {
      let ignore = false;
      const fetchNextQuotationNumber = async () => {
        try {
          const res = await fetch(API_QUOTATIONS_URL);
          if (res.ok && !ignore) {
            const list = await res.json();
            const nextNum = `QTN-${String(list.length + 1001).padStart(4, '0')}`;
            setFormData((prev) => ({ ...prev, quotation_number: nextNum }));
          }
        } catch (err) {
          console.error('Error auto-generating quotation number:', err);
        }
      };
      fetchNextQuotationNumber();
      return () => { ignore = true; };
    }
  }, [isEditMode]);

  // Load details in Edit mode
  useEffect(() => {
    let ignore = false;
    if (isEditMode && id) {
      const loadDetails = async () => {
        try {
          setLoading(true);
          const res = await fetch(`${API_QUOTATIONS_URL}/${id}`);
          const data = await res.json();

          if (!ignore) {
            if (!res.ok) {
              throw new Error(data.error || 'Failed to load quotation details');
            }

            if (data.status !== 'pending') {
              showToast('Approved quotations are locked and cannot be edited', 'error');
              navigate('/quotations');
              return;
            }

            setFormData({
              quotation_number: data.quotation_number || '',
              customer_id: String(data.customer_id || ''),
              client_address: data.client_address || '',
              client_phone: data.client_phone || '',
              client_email: data.client_email || '',
              client_gst: data.client_gst || '',
              has_phone_on_file: !!data.customer_phone_on_file,
              has_email_on_file: !!data.customer_email_on_file,
              has_gst_on_file: !!data.customer_gst_on_file,
              quotation_date: data.quotation_date ? new Date(data.quotation_date).toISOString().split('T')[0] : getTodayDate(),
              valid_till: data.valid_till ? new Date(data.valid_till).toISOString().split('T')[0] : '',
              items: data.items && data.items.length > 0
                ? data.items.map((i) => ({
                    item_id: String(i.item_id),
                    quantity: String(i.quantity),
                    rate: String(i.rate),
                    unit: i.unit || 'pcs',
                    discount_type: i.discount_type || 'percent',
                    discount_value: String(i.discount_value || '0'),
                    hsn_code: i.hsn_code || '',
                  }))
                : [
                    {
                      item_id: '',
                      quantity: '',
                      rate: '',
                      unit: 'pcs',
                      discount_type: 'percent',
                      discount_value: '0',
                      hsn_code: '',
                    },
                  ],
              show_discount: Number(data.discount_value) > 0,
              discount_type: data.discount_type || 'percent',
              discount_value: String(data.discount_value || '0'),
              show_tax: Number(data.tax_value) > 0,
              tax_type: data.tax_type || 'percent',
              tax_value: String(data.tax_value || '0'),
              show_shipping: Number(data.shipping_value) > 0,
              shipping_type: data.shipping_type || 'flat',
              shipping_value: String(data.shipping_value || '0'),
              notes: data.notes || '',
              terms: data.terms || '',
            });
          }
        } catch (err) {
          if (!ignore) {
            console.error(err);
            setGlobalError(err.message);
          }
        } finally {
          if (!ignore) {
            setLoading(false);
          }
        }
      };

      loadDetails();
    }

    return () => {
      ignore = true;
    };
  }, [id, isEditMode, navigate]);

  // Customer Selection Dropdown Change
  const handleCustomerChange = (e) => {
    const custId = e.target.value;
    const selectedCust = customers.find((c) => String(c.id) === String(custId));

    setFormData((prev) => ({
      ...prev,
      customer_id: custId,
      client_phone: selectedCust ? selectedCust.phone || '' : '',
      client_email: selectedCust ? selectedCust.email || '' : '',
      client_gst: selectedCust ? selectedCust.gst_number || '' : '',
      has_phone_on_file: selectedCust ? !!selectedCust.phone : false,
      has_email_on_file: selectedCust ? !!selectedCust.email : false,
      has_gst_on_file: selectedCust ? !!selectedCust.gst_number : false,
    }));

    if (fieldErrors.customer_id) {
      setFieldErrors((prev) => ({ ...prev, customer_id: null }));
    }
  };

  // Line Item field changes
  const handleItemChange = (index, field, value) => {
    setFormData((prev) => {
      const updatedItems = [...prev.items];
      const updatedRow = { ...updatedItems[index], [field]: value };

      if (field === 'item_id') {
        const selectedItem = finishedGoodItems.find((i) => String(i.id) === String(value));
        if (selectedItem) {
          updatedRow.unit = selectedItem.unit || 'pcs';
        }
      }

      updatedItems[index] = updatedRow;
      return { ...prev, items: updatedItems };
    });

    const errorKey = `item_${index}_${field}`;
    if (fieldErrors[errorKey]) {
      setFieldErrors((prev) => ({ ...prev, [errorKey]: null }));
    }
  };

  const handleAddRow = () => {
    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          item_id: '',
          quantity: '',
          rate: '',
          unit: 'pcs',
          discount_type: 'percent',
          discount_value: '0',
          hsn_code: '',
        },
      ],
    }));
  };

  const handleRemoveRow = (index) => {
    if (formData.items.length <= 1) return;
    setFormData((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  };

  // Math Calculations Waterfall
  const calculateLineAmount = (item) => {
    const qty = Number(item.quantity) || 0;
    const rate = Number(item.rate) || 0;
    const gross = qty * rate;
    const discVal = Number(item.discount_value) || 0;
    let discAmt = 0;
    if (item.discount_type === 'percent') {
      discAmt = (gross * discVal) / 100;
    } else if (item.discount_type === 'flat') {
      discAmt = discVal;
    }
    return Math.max(0, gross - discAmt);
  };

  const subtotal = formData.items.reduce((sum, item) => sum + calculateLineAmount(item), 0);

  const invDiscVal = formData.show_discount ? Number(formData.discount_value) || 0 : 0;
  let invDiscAmt = 0;
  if (formData.show_discount) {
    if (formData.discount_type === 'percent') {
      invDiscAmt = (subtotal * invDiscVal) / 100;
    } else if (formData.discount_type === 'flat') {
      invDiscAmt = invDiscVal;
    }
  }
  const discountedSubtotal = Math.max(0, subtotal - invDiscAmt);

  const taxVal = formData.show_tax ? Number(formData.tax_value) || 0 : 0;
  let taxAmt = 0;
  if (formData.show_tax) {
    if (formData.tax_type === 'percent') {
      taxAmt = (discountedSubtotal * taxVal) / 100;
    } else if (formData.tax_type === 'flat') {
      taxAmt = taxVal;
    }
  }

  const shipVal = formData.show_shipping ? Number(formData.shipping_value) || 0 : 0;
  let shipAmt = 0;
  if (formData.show_shipping) {
    if (formData.shipping_type === 'percent') {
      shipAmt = (discountedSubtotal * shipVal) / 100;
    } else if (formData.shipping_type === 'flat') {
      shipAmt = shipVal;
    }
  }

  const grandTotal = discountedSubtotal + taxAmt + shipAmt;

  // Validation
  const validateForm = () => {
    const errs = {};

    if (!formData.quotation_number.trim()) errs.quotation_number = 'Quotation Number is required';
    if (!formData.customer_id) errs.customer_id = 'Please select a customer';
    if (!formData.client_address.trim()) errs.client_address = 'Client Address is required';
    if (!formData.quotation_date) errs.quotation_date = 'Quotation Date is required';

    // Email validation
    if (!formData.client_email.trim()) {
      errs.client_email = 'Please enter a valid email address';
    } else if (!emailRegex.test(formData.client_email.trim())) {
      errs.client_email = 'Please enter a valid email address';
    }

    // Items validation
    formData.items.forEach((item, idx) => {
      if (!item.item_id) errs[`item_${idx}_item_id`] = 'Please select an item';
      const q = Number(item.quantity);
      if (isNaN(q) || q <= 0) {
        errs[`item_${idx}_quantity`] = 'Quantity must be > 0';
      } else if (item.item_id) {
        const selectedItem = finishedGoodItems.find((i) => String(i.id) === String(item.item_id));
        const availStock = stockMap[String(item.item_id)] !== undefined 
          ? stockMap[String(item.item_id)]
          : (selectedItem ? Number(selectedItem.current_stock) || 0 : 0);

        if (q > availStock) {
          errs[`item_${idx}_quantity`] = `Only ${availStock} ${selectedItem ? selectedItem.unit : 'pcs'} available in Processed Inventory`;
        }
      }

      const r = Number(item.rate);
      if (isNaN(r) || r < 0) {
        errs[`item_${idx}_rate`] = 'Rate must be >= 0';
      }
    });

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Submit Handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setGlobalError(null);

    if (!validateForm()) return;

    try {
      setSubmitting(true);

      const payload = {
        quotation_number: formData.quotation_number.trim(),
        customer_id: Number(formData.customer_id),
        client_address: formData.client_address.trim(),
        client_phone: formData.client_phone.trim(),
        client_email: formData.client_email.trim().toLowerCase(),
        client_gst: formData.client_gst ? formData.client_gst.trim() : undefined,
        quotation_date: formData.quotation_date,
        valid_till: formData.valid_till ? formData.valid_till : undefined,
        items: formData.items.map((i) => ({
          item_id: Number(i.item_id),
          quantity: Number(i.quantity),
          rate: Number(i.rate),
          discount_type: i.discount_type || 'percent',
          discount_value: Number(i.discount_value) || 0,
          hsn_code: i.hsn_code ? i.hsn_code.trim() : undefined,
        })),
        discount_type: formData.show_discount ? formData.discount_type : undefined,
        discount_value: formData.show_discount ? Number(formData.discount_value) || 0 : 0,
        tax_type: formData.show_tax ? formData.tax_type : undefined,
        tax_value: formData.show_tax ? Number(formData.tax_value) || 0 : 0,
        shipping_type: formData.show_shipping ? formData.shipping_type : undefined,
        shipping_value: formData.show_shipping ? Number(formData.shipping_value) || 0 : 0,
        notes: formData.notes ? formData.notes.trim() : undefined,
        terms: formData.terms ? formData.terms.trim() : undefined,
      };

      const url = isEditMode ? `${API_QUOTATIONS_URL}/${id}` : API_QUOTATIONS_URL;
      const method = isEditMode ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const resData = await res.json();

      if (!res.ok) {
        if (res.status === 409 && resData.error && resData.error.toLowerCase().includes('already exists')) {
          setFieldErrors((prev) => ({ ...prev, quotation_number: 'This quotation number already exists' }));
          return;
        }
        throw new Error(resData.error || 'Failed to save quotation');
      }

      showToast(isEditMode ? 'Quotation updated successfully' : 'Quotation created successfully');
      setTimeout(() => navigate('/quotations'), 600);
    } catch (err) {
      console.error(err);
      setGlobalError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="quotation-form-loading">
        <div className="loading-spinner"></div>
        <p>Loading quotation data...</p>
      </div>
    );
  }

  return (
    <div className="quotation-form-page-container">
      {/* Toast Notification */}
      {toast && (
        <div className={`toast-notification ${toast.type}`}>
          <CheckCircle2 size={18} />
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Navigation Action Bar */}
      <div className="form-top-bar">
        <button className="btn-back" onClick={() => navigate('/quotations')}>
          <ArrowLeft size={18} />
          <span>Back to Quotations</span>
        </button>
        <span className="form-mode-title">{isEditMode ? 'Edit Quotation' : 'Create New Quotation'}</span>
      </div>

      {globalError && (
        <div className="global-error-banner">
          <AlertCircle size={18} />
          <span>{globalError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="quotation-document-card">
        {/* Document Header (Read-Only Company Block) */}
        <div className="doc-header-row">
          <div className="doc-brand-badge">
            <div className="brand-logo-icon">T</div>
            <span className="brand-name">{companyDetails.name}</span>
          </div>

          <div className="doc-company-details">
            <h1 className="doc-heading">QUOTATION</h1>
            <p className="company-text">
              <strong>{companyDetails.name}</strong><br />
              {companyDetails.address}<br />
              Phone: {companyDetails.phone} | Email: {companyDetails.email}
            </p>
          </div>
        </div>

        <div className="doc-divider"></div>

        {/* To & Quotation Meta Grid */}
        <div className="bill-to-meta-grid">
          {/* "To" Section */}
          <div className="bill-to-section">
            <h3 className="section-title">To</h3>
            
            {/* Customer Dropdown */}
            <div className="form-group mb-12">
              <label htmlFor="customer-select">
                Client Company / Customer <span className="required-star">*</span>
              </label>
              <CustomSelect
                id="customer-select"
                value={formData.customer_id}
                onChange={(val) => handleCustomerChange({ target: { value: val } })}
                options={customers.map((c) => ({
                  value: c.id,
                  label: `${c.name} (${c.phone})`,
                }))}
                placeholder="-- Select Customer --"
                error={!!fieldErrors.customer_id}
              />
              {fieldErrors.customer_id && <span className="field-error-text">{fieldErrors.customer_id}</span>}
            </div>

            {/* Address */}
            <div className="form-group mb-12">
              <label htmlFor="client-address">
                Client Address <span className="required-star">*</span>
              </label>
              <textarea
                id="client-address"
                rows="2"
                placeholder="Enter client billing address..."
                value={formData.client_address}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, client_address: e.target.value }));
                  if (fieldErrors.client_address) setFieldErrors((prev) => ({ ...prev, client_address: null }));
                }}
                className={fieldErrors.client_address ? 'input-error' : ''}
              />
              {fieldErrors.client_address && <span className="field-error-text">{fieldErrors.client_address}</span>}
            </div>

            {/* Phone & Email Row */}
            <div className="form-row-2col mb-12">
              <div className="form-group">
                <label>Phone</label>
                <input
                  type="text"
                  value={formData.client_phone}
                  readOnly
                  className="read-only-input"
                  placeholder="Auto-filled from customer"
                />
              </div>

              <div className="form-group">
                <label htmlFor="client-email">
                  Email <span className="required-star">*</span>
                </label>
                <input
                  id="client-email"
                  type="email"
                  value={formData.client_email}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, client_email: e.target.value }));
                    if (fieldErrors.client_email) setFieldErrors((prev) => ({ ...prev, client_email: null }));
                  }}
                  readOnly={formData.has_email_on_file}
                  className={`${formData.has_email_on_file ? 'read-only-input' : ''} ${fieldErrors.client_email ? 'input-error' : ''}`}
                  placeholder="e.g. client@domain.com"
                />
                {fieldErrors.client_email && <span className="field-error-text">{fieldErrors.client_email}</span>}
              </div>
            </div>

            {/* GST Number */}
            <div className="form-group">
              <label htmlFor="client-gst">GST Number</label>
              <input
                id="client-gst"
                type="text"
                value={formData.client_gst}
                onChange={(e) => setFormData((prev) => ({ ...prev, client_gst: e.target.value }))}
                readOnly={formData.has_gst_on_file}
                className={formData.has_gst_on_file ? 'read-only-input' : ''}
                placeholder="Optional GSTIN"
              />
            </div>
          </div>

          {/* Quotation Meta Section */}
          <div className="invoice-meta-section">
            <h3 className="section-title">Quotation Details</h3>

            <div className="form-group mb-12">
              <label htmlFor="qtn-no">
                Quotation Number <span className="required-star">*</span>
              </label>
              <input
                id="qtn-no"
                type="text"
                value={formData.quotation_number}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, quotation_number: e.target.value }));
                  if (fieldErrors.quotation_number) setFieldErrors((prev) => ({ ...prev, quotation_number: null }));
                }}
                placeholder="e.g. QTN-1001"
                className={fieldErrors.quotation_number ? 'input-error' : ''}
              />
              {fieldErrors.quotation_number && <span className="field-error-text">{fieldErrors.quotation_number}</span>}
            </div>

            <div className="form-group mb-12">
              <label htmlFor="qtn-date">
                Quotation Date <span className="required-star">*</span>
              </label>
              <CustomDatePicker
                id="qtn-date"
                value={formData.quotation_date}
                onChange={(val) => setFormData((prev) => ({ ...prev, quotation_date: val }))}
                error={!!fieldErrors.quotation_date}
              />
            </div>

            <div className="form-group">
              <label htmlFor="valid-till">Valid Till</label>
              <CustomDatePicker
                id="valid-till"
                value={formData.valid_till}
                onChange={(val) => setFormData((prev) => ({ ...prev, valid_till: val }))}
                placeholder="Select valid till date"
              />
            </div>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="line-items-section">
          <h3 className="section-title">Line Items</h3>
          
          <div className="items-table-wrapper">
            <table className="form-items-table">
              <thead>
                <tr>
                  <th style={{ width: '40px', minWidth: '40px' }} className="text-center">No.</th>
                  <th style={{ width: '280px', minWidth: '280px' }}>Item Description</th>
                  <th style={{ width: '90px', minWidth: '90px' }}>Qty</th>
                  <th style={{ width: '100px', minWidth: '100px' }}>Rate</th>
                  <th style={{ width: '60px', minWidth: '60px' }}>Unit</th>
                  <th style={{ width: '115px', minWidth: '115px' }}>Discount</th>
                  <th style={{ width: '140px', minWidth: '140px' }} className="text-right">Amount</th>
                  <th style={{ width: '45px', minWidth: '45px' }} className="text-center"></th>
                </tr>
              </thead>
              <tbody>
                {formData.items.map((row, idx) => {
                  const lineAmt = calculateLineAmount(row);
                  const selectedItemObj = finishedGoodItems.find((i) => String(i.id) === String(row.item_id));

                  return (
                    <tr key={idx}>
                      <td className="text-center font-mono">{idx + 1}</td>

                      {/* Item Dropdown & HSN Subrow */}
                      <td>
                        <CustomSelect
                          value={row.item_id}
                          onChange={(val) => handleItemChange(idx, 'item_id', val)}
                          options={finishedGoodItems.map((item) => {
                            const avail = stockMap[String(item.id)] !== undefined 
                              ? stockMap[String(item.id)] 
                              : (item.current_stock || 0);
                            return {
                              value: item.id,
                              label: `${item.name} (${item.item_code}) — ${avail} ${item.unit} in stock`,
                            };
                          })}
                          placeholder="-- Select Finished Good Item --"
                          error={!!fieldErrors[`item_${idx}_item_id`]}
                        />
                        {fieldErrors[`item_${idx}_item_id`] && (
                          <span className="field-error-text">{fieldErrors[`item_${idx}_item_id`]}</span>
                        )}

                        {/* HSN/SAC Input stacked underneath */}
                        <div className="hsn-subrow">
                          <span className="hsn-sublabel">HSN:</span>
                          <input
                            type="text"
                            placeholder="Code (optional)"
                            value={row.hsn_code}
                            onChange={(e) => handleItemChange(idx, 'hsn_code', e.target.value)}
                            className="hsn-subinput"
                          />
                        </div>
                      </td>

                      {/* Qty */}
                      <td className="text-center">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="1"
                          value={row.quantity}
                          onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                          className={fieldErrors[`item_${idx}_quantity`] ? 'input-error' : ''}
                        />
                        {fieldErrors[`item_${idx}_quantity`] && (
                          <span className="field-error-text">{fieldErrors[`item_${idx}_quantity`]}</span>
                        )}
                      </td>

                      {/* Rate */}
                      <td className="text-right">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          value={row.rate}
                          onChange={(e) => handleItemChange(idx, 'rate', e.target.value)}
                          className={fieldErrors[`item_${idx}_rate`] ? 'input-error' : ''}
                        />
                        {fieldErrors[`item_${idx}_rate`] && (
                          <span className="field-error-text">{fieldErrors[`item_${idx}_rate`]}</span>
                        )}
                      </td>

                      {/* Unit */}
                      <td>
                        <input
                          type="text"
                          value={selectedItemObj ? selectedItemObj.unit : row.unit || 'pcs'}
                          readOnly
                          className="read-only-input text-center"
                        />
                      </td>

                      {/* Line Discount & Type Toggle */}
                      <td>
                        <div className="input-toggle-group">
                          <input
                            type="number"
                            step="0.01"
                            value={row.discount_value}
                            onChange={(e) => handleItemChange(idx, 'discount_value', e.target.value)}
                            placeholder="0"
                            className="text-center"
                          />
                          <button
                            type="button"
                            className="toggle-type-btn"
                            onClick={() =>
                              handleItemChange(
                                idx,
                                'discount_type',
                                row.discount_type === 'percent' ? 'flat' : 'percent'
                              )
                            }
                          >
                            {row.discount_type === 'percent' ? '%' : '₹'}
                          </button>
                        </div>
                      </td>

                      {/* Calculated Amount */}
                      <td className="text-right font-mono font-semibold col-amount" title={formatIndianCurrency(lineAmt)}>
                        {formatIndianCurrency(lineAmt)}
                      </td>

                      {/* Remove Row Button */}
                      <td className="text-center col-action">
                        {formData.items.length > 1 && (
                          <button
                            type="button"
                            className="remove-row-btn"
                            onClick={() => handleRemoveRow(idx)}
                            title="Remove line item"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <button type="button" className="btn-add-row" onClick={handleAddRow}>
            <Plus size={16} />
            <span>Add another item</span>
          </button>
        </div>

        {/* Bottom Summary Waterfall */}
        <div className="waterfall-summary-container">
          <div className="toggles-column">
            <span className="toggles-title">Additional Options</span>
            <div className="toggles-buttons">
              {!formData.show_discount && (
                <button
                  type="button"
                  className="btn-toggle-option"
                  onClick={() => setFormData((prev) => ({ ...prev, show_discount: true }))}
                >
                  <Plus size={14} /> <span>Discount</span>
                </button>
              )}
              {!formData.show_tax && (
                <button
                  type="button"
                  className="btn-toggle-option"
                  onClick={() => setFormData((prev) => ({ ...prev, show_tax: true }))}
                >
                  <Plus size={14} /> <span>Tax / GST</span>
                </button>
              )}
              {!formData.show_shipping && (
                <button
                  type="button"
                  className="btn-toggle-option"
                  onClick={() => setFormData((prev) => ({ ...prev, show_shipping: true }))}
                >
                  <Plus size={14} /> <span>Shipping</span>
                </button>
              )}
            </div>
          </div>

          <div className="totals-column">
            {/* Subtotal */}
            <div className="summary-row">
              <span className="summary-row-label">Subtotal</span>
              <span className="summary-row-val font-mono" title={formatIndianCurrency(subtotal)}>
                {formatIndianCurrency(subtotal)}
              </span>
            </div>

            {/* Discount Option */}
            {formData.show_discount && (
              <div className="summary-row option-row">
                <div className="option-label-group">
                  <span>Discount</span>
                  <button
                    type="button"
                    className="toggle-type-btn"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        discount_type: prev.discount_type === 'percent' ? 'flat' : 'percent',
                      }))
                    }
                  >
                    {formData.discount_type === 'percent' ? '%' : '₹'}
                  </button>
                  <button
                    type="button"
                    className="btn-remove-option"
                    onClick={() => setFormData((prev) => ({ ...prev, show_discount: false, discount_value: '0' }))}
                    title="Remove discount"
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="input-toggle-val">
                  <input
                    type="number"
                    step="0.01"
                    value={formData.discount_value}
                    onChange={(e) => setFormData((prev) => ({ ...prev, discount_value: e.target.value }))}
                    placeholder="0"
                  />
                  <span className="summary-calculated-val text-danger font-mono" title={`- ${formatIndianCurrency(invDiscAmt)}`}>
                    - {formatIndianCurrency(invDiscAmt)}
                  </span>
                </div>
              </div>
            )}

            {/* Tax Option */}
            {formData.show_tax && (
              <div className="summary-row option-row">
                <div className="option-label-group">
                  <span>Tax / GST</span>
                  <button
                    type="button"
                    className="toggle-type-btn"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        tax_type: prev.tax_type === 'percent' ? 'flat' : 'percent',
                      }))
                    }
                  >
                    {formData.tax_type === 'percent' ? '%' : '₹'}
                  </button>
                  <button
                    type="button"
                    className="btn-remove-option"
                    onClick={() => setFormData((prev) => ({ ...prev, show_tax: false, tax_value: '0' }))}
                    title="Remove tax"
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="input-toggle-val">
                  <input
                    type="number"
                    step="0.01"
                    value={formData.tax_value}
                    onChange={(e) => setFormData((prev) => ({ ...prev, tax_value: e.target.value }))}
                    placeholder="0"
                  />
                  <span className="summary-calculated-val font-mono" title={`+ ${formatIndianCurrency(taxAmt)}`}>
                    + {formatIndianCurrency(taxAmt)}
                  </span>
                </div>
              </div>
            )}

            {/* Shipping Option */}
            {formData.show_shipping && (
              <div className="summary-row option-row">
                <div className="option-label-group">
                  <span>Shipping</span>
                  <button
                    type="button"
                    className="toggle-type-btn"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        shipping_type: prev.shipping_type === 'percent' ? 'flat' : 'percent',
                      }))
                    }
                  >
                    {formData.shipping_type === 'percent' ? '%' : '₹'}
                  </button>
                  <button
                    type="button"
                    className="btn-remove-option"
                    onClick={() => setFormData((prev) => ({ ...prev, show_shipping: false, shipping_value: '0' }))}
                    title="Remove shipping"
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="input-toggle-val">
                  <input
                    type="number"
                    step="0.01"
                    value={formData.shipping_value}
                    onChange={(e) => setFormData((prev) => ({ ...prev, shipping_value: e.target.value }))}
                    placeholder="0"
                  />
                  <span className="summary-calculated-val font-mono" title={`+ ${formatIndianCurrency(shipAmt)}`}>
                    + {formatIndianCurrency(shipAmt)}
                  </span>
                </div>
              </div>
            )}

            {/* Total Row */}
            <div className="summary-row total-grand-row">
              <span className="total-label">Total Amount</span>
              <span className="total-val font-mono" title={formatIndianCurrency(grandTotal)}>
                {formatIndianCurrency(grandTotal)}
              </span>
            </div>
          </div>
        </div>

        {/* Notes & Terms Textareas */}
        <div className="notes-terms-grid">
          <div className="form-group">
            <label htmlFor="qtn-notes">Notes (Optional)</label>
            <textarea
              id="qtn-notes"
              rows="3"
              placeholder="e.g. Thanks for considering our quotation!"
              value={formData.notes}
              onChange={(e) => setFormData((prev) => ({ ...prev, notes: e.target.value }))}
            />
          </div>

          <div className="form-group">
            <label htmlFor="qtn-terms">Terms & Conditions (Optional)</label>
            <textarea
              id="qtn-terms"
              rows="3"
              placeholder="e.g. Quotation valid for 30 days."
              value={formData.terms}
              onChange={(e) => setFormData((prev) => ({ ...prev, terms: e.target.value }))}
            />
          </div>
        </div>

        {/* Submit Actions */}
        <div className="form-submit-row">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => navigate('/quotations')}
            disabled={submitting}
          >
            Cancel
          </button>
          <button type="submit" className="btn-primary-save" disabled={submitting}>
            <FileText size={18} />
            <span>{submitting ? 'Saving Quotation...' : isEditMode ? 'Update Quotation' : 'Save Quotation'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export default QuotationFormPage;
