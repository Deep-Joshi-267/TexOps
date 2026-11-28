import { useState, useEffect } from 'react';
import { 
  Building2, 
  Save, 
  CheckCircle2, 
  AlertTriangle,
  RefreshCw
} from 'lucide-react';
import './SettingsPage.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const API_SETTINGS_URL = `${API_BASE}/api/company-details`;

const SettingsPage = () => {
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    phone: '',
    email: '',
    logo_url: '',
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState('');
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    let isMounted = true;
    const loadSettings = async () => {
      setLoading(true);
      setApiError('');
      try {
        const res = await fetch(API_SETTINGS_URL);
        if (!res.ok) throw new Error('Failed to fetch company details');
        const data = await res.json();
        if (isMounted) {
          setFormData({
            name: data.name || '',
            address: data.address || '',
            phone: data.phone || '',
            email: data.email || '',
            logo_url: data.logo_url || '',
          });
        }
      } catch (err) {
        if (isMounted) {
          console.error(err);
          setApiError('Unable to load company settings.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadSettings();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
    if (successMessage) setSuccessMessage('');
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Company name is required';
    if (!formData.address.trim()) newErrors.address = 'Full address is required';
    if (!formData.phone.trim()) newErrors.phone = 'Phone number is required';
    if (!formData.email.trim()) {
      newErrors.email = 'Email address is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      newErrors.email = 'Invalid email address format';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    setSuccessMessage('');
    setApiError('');

    try {
      const res = await fetch(API_SETTINGS_URL, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!res.ok) {
        let errMsg = 'Failed to save company settings';
        try {
          const errData = await res.json();
          errMsg = errData.error || errMsg;
        } catch {
          errMsg = `Server returned status ${res.status}`;
        }
        throw new Error(errMsg);
      }

      const updated = await res.json();
      setFormData({
        name: updated.name || '',
        address: updated.address || '',
        phone: updated.phone || '',
        email: updated.email || '',
        logo_url: updated.logo_url || '',
      });

      setSuccessMessage('Company details saved successfully! All invoices and quotations will automatically use these details.');
      setTimeout(() => setSuccessMessage(''), 5000);
    } catch (err) {
      console.error(err);
      setApiError(err.message || 'Error updating settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="settings-container">
      {successMessage && (
        <div className="success-alert-banner">
          <CheckCircle2 size={18} />
          <span>{successMessage}</span>
        </div>
      )}

      {apiError && (
        <div className="dashboard-error-banner">
          <AlertTriangle size={18} />
          <span>{apiError}</span>
        </div>
      )}

      <div className="settings-card">
        <div className="settings-card-header">
          <div className="settings-header-icon">
            <Building2 size={22} />
          </div>
          <div>
            <h3>Company Profile & Details</h3>
            <p>Update your business information printed on invoices, quotations, and official PDFs.</p>
          </div>
        </div>

        {loading ? (
          <div className="feed-empty-state">
            <RefreshCw size={24} className="spinning-icon text-muted" />
            <p>Loading company settings...</p>
          </div>
        ) : (
          <form className="settings-form" onSubmit={handleSubmit}>
            <div className="form-grid-2col">
              {/* Company Name */}
              <div className="form-group">
                <label>Company Name *</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="e.g. TexOps Textiles"
                  className={`form-input ${errors.name ? 'has-error' : ''}`}
                />
                {errors.name && <span className="field-error-msg">{errors.name}</span>}
              </div>

              {/* Phone */}
              <div className="form-group">
                <label>Phone Number *</label>
                <input
                  type="text"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="e.g. 9191919191"
                  className={`form-input ${errors.phone ? 'has-error' : ''}`}
                />
                {errors.phone && <span className="field-error-msg">{errors.phone}</span>}
              </div>
            </div>

            <div className="form-grid-2col">
              {/* Email */}
              <div className="form-group">
                <label>Email Address *</label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="e.g. texops26@gmail.com"
                  className={`form-input ${errors.email ? 'has-error' : ''}`}
                />
                {errors.email && <span className="field-error-msg">{errors.email}</span>}
              </div>

              {/* Logo URL */}
              <div className="form-group">
                <label>Logo Image URL (Optional)</label>
                <input
                  type="text"
                  name="logo_url"
                  value={formData.logo_url}
                  onChange={handleChange}
                  placeholder="https://example.com/logo.png"
                  className="form-input"
                />
              </div>
            </div>

            {/* Address */}
            <div className="form-group">
              <label>Full Business Address *</label>
              <textarea
                name="address"
                value={formData.address}
                onChange={handleChange}
                placeholder="Plot No, Street, City, State, Pincode"
                className={`form-input form-textarea ${errors.address ? 'has-error' : ''}`}
              />
              {errors.address && <span className="field-error-msg">{errors.address}</span>}
            </div>

            {/* Live Company Header Preview Box */}
            <div className="form-group">
              <label>Live Header Preview (PDF & Forms)</label>
              <div className="company-preview-box">
                {formData.logo_url ? (
                  <img src={formData.logo_url} alt="Logo" style={{ width: 48, height: 48, objectFit: 'contain', borderRadius: 8 }} />
                ) : (
                  <div className="company-preview-icon">
                    {(formData.name || 'T').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="company-preview-details">
                  <h4>{formData.name || 'Company Name'}</h4>
                  <p>
                    {formData.address || 'Business Address'}<br />
                    Phone: {formData.phone || '—'} | Email: {formData.email || '—'}
                  </p>
                </div>
              </div>
            </div>

            {/* Submit Action */}
            <div className="settings-actions">
              <button type="submit" className="btn-save-settings" disabled={saving}>
                {saving ? (
                  <>
                    <RefreshCw size={16} className="spinning-icon" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save size={16} />
                    <span>Save Company Settings</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default SettingsPage;
