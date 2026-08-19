import { useState } from 'react';
import Sidebar from './components/Sidebar';
import ItemsPage from './pages/ItemsPage';
import SuppliersPage from './pages/SuppliersPage';
import './App.css';

function App() {
  const [activeNav, setActiveNav] = useState('Items');

  const getHeaderInfo = () => {
    switch (activeNav) {
      case 'Supplier List':
        return {
          title: 'Supplier Management',
          subtitle: 'Manage yarn, fabric, and material vendor records and contact details',
        };
      case 'Items':
      default:
        return {
          title: 'Items Management',
          subtitle: 'Define master materials, yarn specs, and inventory reorder levels',
        };
    }
  };

  const headerInfo = getHeaderInfo();

  return (
    <div className="app-container">
      <Sidebar activeItem={activeNav} onSelectNav={setActiveNav} />
      <main className="main-content">
        <header className="top-header no-print">
          <div className="header-title">
            <h1>{headerInfo.title}</h1>
            <p>{headerInfo.subtitle}</p>
          </div>
        </header>
        <div className="content-body">
          {activeNav === 'Items' && <ItemsPage />}
          {activeNav === 'Supplier List' && <SuppliersPage />}
          {activeNav !== 'Items' && activeNav !== 'Supplier List' && (
            <div className="placeholder-page" style={{ padding: '40px', textAlign: 'center', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <h2 style={{ fontSize: '1.25rem', fontWeight: '700', color: '#1e293b', marginBottom: '8px' }}>{activeNav} Module</h2>
              <p style={{ color: '#64748b', fontSize: '0.9rem' }}>This feature is currently under active development.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
