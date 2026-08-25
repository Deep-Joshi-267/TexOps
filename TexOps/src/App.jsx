import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import ItemsPage from './pages/ItemsPage';
import SuppliersPage from './pages/SuppliersPage';
import RawInventoryPage from './pages/RawInventoryPage';
import PurchasesPage from './pages/PurchasesPage';
import ProcessedInventoryPage from './pages/ProcessedInventoryPage';
import ProcessingPage from './pages/ProcessingPage';
import CustomersPage from './pages/CustomersPage';
import InvoiceListPage from './pages/InvoiceListPage';
import InvoiceFormPage from './pages/InvoiceFormPage';
import QuotationListPage from './pages/QuotationListPage';
import QuotationFormPage from './pages/QuotationFormPage';
import DashboardPage from './pages/DashboardPage';
import SettingsPage from './pages/SettingsPage';
import './App.css';

function App() {
  const location = useLocation();

  const getHeaderInfo = () => {
    if (location.pathname.startsWith('/dashboard')) {
      return {
        title: 'Dashboard',
        subtitle: 'Overview of business operations, sales metrics, and inventory health',
      };
    }
    if (location.pathname.startsWith('/suppliers')) {
      return {
        title: 'Supplier Management',
        subtitle: 'Manage yarn, fabric, and material vendor records and contact details',
      };
    }
    if (location.pathname.startsWith('/purchases')) {
      return {
        title: 'Purchases Management',
        subtitle: 'Manage raw material purchasing and purchase orders',
      };
    }
    if (location.pathname.startsWith('/raw-inventory')) {
      return {
        title: 'Raw Inventory',
        subtitle: 'Track incoming raw yarn and fabric stock levels',
      };
    }
    if (location.pathname.startsWith('/processing')) {
      return {
        title: 'Processing',
        subtitle: 'Dyeing, weaving, and knitting production tracking',
      };
    }
    if (location.pathname.startsWith('/processed-inventory')) {
      return {
        title: 'Processed Inventory',
        subtitle: 'Finished goods and quality-inspected stock',
      };
    }
    if (location.pathname.startsWith('/customers')) {
      return {
        title: 'Customer List',
        subtitle: 'Manage buyer accounts, billing addresses, and contact details',
      };
    }
    if (location.pathname.startsWith('/invoices')) {
      return {
        title: 'Invoice',
        subtitle: 'Manage billing, sales invoices, and customer payments',
      };
    }
    if (location.pathname.startsWith('/quotations')) {
      return {
        title: 'Quotation',
        subtitle: 'Create, send, and manage customer price quotes and estimates',
      };
    }
    if (location.pathname.startsWith('/settings')) {
      return {
        title: 'Company Settings',
        subtitle: 'Manage official business details, address, logo, and document preferences',
      };
    }
    return {
      title: 'Items Management',
      subtitle: 'Define master materials, yarn specs, and inventory reorder levels',
    };
  };

  const headerInfo = getHeaderInfo();

  return (
    <div className="app-container">
      <Sidebar />
      <main className="main-content">
        <header className="top-header no-print">
          <div className="header-title">
            <h1>{headerInfo.title}</h1>
            <p>{headerInfo.subtitle}</p>
          </div>
        </header>
        <div className="content-body">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/items" element={<ItemsPage />} />
            <Route path="/suppliers" element={<SuppliersPage />} />
            <Route path="/purchases" element={<PurchasesPage />} />
            <Route path="/raw-inventory" element={<RawInventoryPage />} />
            <Route path="/processing" element={<ProcessingPage />} />
            <Route path="/processed-inventory" element={<ProcessedInventoryPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/invoices" element={<InvoiceListPage />} />
            <Route path="/invoices/new" element={<InvoiceFormPage />} />
            <Route path="/invoices/:id/edit" element={<InvoiceFormPage />} />
            <Route path="/quotations" element={<QuotationListPage />} />
            <Route path="/quotations/new" element={<QuotationFormPage />} />
            <Route path="/quotations/:id/edit" element={<QuotationFormPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/items" replace />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}

export default App;
