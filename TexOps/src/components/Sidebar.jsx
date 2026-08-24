import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { 
  Package, 
  Users,
  ShoppingCart, 
  Boxes, 
  Cpu, 
  CheckCircle2, 
  UserCheck,
  FileText,
  FileSpreadsheet,
  ChevronLeft, 
  ChevronRight,
  Layers,
  Settings,
  HelpCircle,
  LogOut
} from 'lucide-react';
import './Sidebar.css';

const Sidebar = () => {
  const [isExpanded, setIsExpanded] = useState(true);
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = [
    { id: 'Items', label: 'Items', icon: Package, path: '/items' },
    { id: 'Supplier List', label: 'Supplier List', icon: Users, path: '/suppliers' },
    { id: 'Purchases', label: 'Purchases', icon: ShoppingCart, path: '/purchases' },
    { id: 'Raw Inventory', label: 'Raw Inventory', icon: Boxes, path: '/raw-inventory' },
    { id: 'Processing', label: 'Processing', icon: Cpu, path: '/processing' },
    { id: 'Processed Inventory', label: 'Processed Inventory', icon: CheckCircle2, path: '/processed-inventory' },
    { id: 'Customer List', label: 'Customer List', icon: UserCheck, path: '/customers' },
    { id: 'Invoice', label: 'Invoice', icon: FileText, path: '/invoices' },
    { id: 'Quotation', label: 'Quotation', icon: FileSpreadsheet, path: '/quotations' },
  ];

  const toggleSidebar = () => {
    setIsExpanded(!isExpanded);
  };

  const isItemActive = (item) => {
    if (item.path === '/items') {
      return location.pathname === '/' || location.pathname === '/items';
    }
    return location.pathname.startsWith(item.path);
  };

  return (
    <aside className={`sidebar ${isExpanded ? 'expanded' : 'collapsed'}`}>
      {/* Header with Logo and Brand */}
      <div className="sidebar-header">
        <div className="logo-container">
          <div className="logo-badge">
            <Layers className="logo-icon" size={22} />
          </div>
          {isExpanded && <span className="brand-name">TexOps</span>}
        </div>
        <button 
          className="toggle-btn" 
          onClick={toggleSidebar}
          aria-label={isExpanded ? "Collapse Sidebar" : "Expand Sidebar"}
        >
          {isExpanded ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
        </button>
      </div>

      {/* Main Navigation Items */}
      <nav className="sidebar-nav">
        <div className="nav-section-title">
          {isExpanded ? 'MAIN MENU' : '•'}
        </div>
        <ul className="nav-list">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item);
            return (
              <li key={item.id}>
                <button
                  className={`nav-item ${active ? 'active' : ''}`}
                  onClick={() => navigate(item.path)}
                >
                  <div className="nav-icon-wrapper">
                    <Icon size={20} />
                  </div>
                  {isExpanded && <span className="nav-label">{item.label}</span>}
                  {!isExpanded && (
                    <span className="sidebar-tooltip">{item.label}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Bottom Footer Section */}
      <div className="sidebar-footer">
        <div className="footer-nav">
          <button className="nav-item">
            <div className="nav-icon-wrapper">
              <Settings size={20} />
            </div>
            {isExpanded && <span className="nav-label">Settings</span>}
            {!isExpanded && <span className="sidebar-tooltip">Settings</span>}
          </button>
          <button className="nav-item">
            <div className="nav-icon-wrapper">
              <HelpCircle size={20} />
            </div>
            {isExpanded && <span className="nav-label">Help</span>}
            {!isExpanded && <span className="sidebar-tooltip">Help</span>}
          </button>
        </div>

        {/* User Profile Card */}
        <div className="user-profile">
          <div className="avatar">
            <span>TJ</span>
          </div>
          {isExpanded && (
            <div className="user-info">
              <span className="user-name">TexOps Admin</span>
              <span className="user-role">Operations Mgr</span>
            </div>
          )}
          {!isExpanded && <span className="sidebar-tooltip">TexOps Admin</span>}
          {isExpanded && (
            <button className="logout-btn">
              <LogOut size={16} />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
