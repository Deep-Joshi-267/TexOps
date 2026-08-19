import { useState } from 'react';
import { 
  Package, 
  Users,
  ShoppingCart, 
  Boxes, 
  Cpu, 
  CheckCircle2, 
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
  const [activeItem, setActiveItem] = useState('Items');

  const navItems = [
    { id: 'Items', label: 'Items', icon: Package },
    { id: 'Supplier List', label: 'Supplier List', icon: Users },
    { id: 'Purchases', label: 'Purchases', icon: ShoppingCart },
    { id: 'Raw Inventory', label: 'Raw Inventory', icon: Boxes },
    { id: 'Processing', label: 'Processing', icon: Cpu },
    { id: 'Processed Inventory', label: 'Processed Inventory', icon: CheckCircle2 },
  ];

  const toggleSidebar = () => {
    setIsExpanded(!isExpanded);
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
          title={isExpanded ? "Collapse Sidebar" : "Expand Sidebar"}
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
            const isActive = activeItem === item.id;
            return (
              <li key={item.id}>
                <button
                  className={`nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => setActiveItem(item.id)}
                  title={!isExpanded ? item.label : undefined}
                >
                  <div className="nav-icon-wrapper">
                    <Icon size={20} />
                  </div>
                  {isExpanded && <span className="nav-label">{item.label}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Bottom Footer Section */}
      <div className="sidebar-footer">
        <div className="footer-nav">
          <button className="nav-item" title={!isExpanded ? "Settings" : undefined}>
            <div className="nav-icon-wrapper">
              <Settings size={20} />
            </div>
            {isExpanded && <span className="nav-label">Settings</span>}
          </button>
          <button className="nav-item" title={!isExpanded ? "Help Center" : undefined}>
            <div className="nav-icon-wrapper">
              <HelpCircle size={20} />
            </div>
            {isExpanded && <span className="nav-label">Help</span>}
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
          {isExpanded && (
            <button className="logout-btn" title="Logout">
              <LogOut size={16} />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
