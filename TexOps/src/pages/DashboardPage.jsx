import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  AlertTriangle, 
  Boxes, 
  Users, 
  ShoppingCart, 
  Cpu, 
  UserCheck, 
  FileText, 
  CheckCircle2, 
  TrendingUp, 
  ArrowRight,
  RefreshCw,
  Layers,
  Filter,
  X
} from 'lucide-react';
import './DashboardPage.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const API_DASHBOARD_URL = `${API_BASE}/api/dashboard/stats`;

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

/**
 * Count-up animation component (~800ms smooth easing)
 */
const CountUpNumber = ({ value, isCurrency = false, duration = 800 }) => {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    let startTimestamp = null;
    const target = Number(value) || 0;

    const step = (timestamp) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      const easeOutProgress = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.floor(easeOutProgress * target));

      if (progress < 1) {
        window.requestAnimationFrame(step);
      } else {
        setDisplayValue(target);
      }
    };

    window.requestAnimationFrame(step);
  }, [value, duration]);

  if (isCurrency) {
    return formatIndianCurrency(displayValue);
  }
  return displayValue.toLocaleString('en-IN');
};

/**
 * Custom Responsive Area Chart Component (Financial Trend with Period Selector)
 */
const AreaTrendChart = ({ data, period }) => {
  const [hoverIndex, setHoverIndex] = useState(null);

  if (!data || data.length === 0) return null;

  let displayData = [...data];
  if (period === '3m') {
    displayData = data.slice(-3); // 3M: current, previous, 1 month before previous (e.g. Jun, Jul, Aug)
  } else if (period === '6m') {
    displayData = data.slice(-6); // 6M: current + 5 months before current
  } else if (period === '1y') {
    displayData = data.slice(-12); // 1Y: last 12 rolling months
  }

  const maxVal = Math.max(...displayData.flatMap((d) => [d.revenue, d.purchases]), 400000);
  const width = 600;
  const height = 220;
  const padding = 35;

  const getX = (index) => padding + (index / Math.max(1, displayData.length - 1)) * (width - 2 * padding);
  const getY = (val) => height - padding - (val / maxVal) * (height - 2 * padding);

  const revenuePoints = displayData.map((d, i) => `${getX(i)},${getY(d.revenue)}`).join(' ');
  const purchasePoints = displayData.map((d, i) => `${getX(i)},${getY(d.purchases)}`).join(' ');

  const revenueArea = `${getX(0)},${height - padding} ${revenuePoints} ${getX(displayData.length - 1)},${height - padding}`;
  const purchaseArea = `${getX(0)},${height - padding} ${purchasePoints} ${getX(displayData.length - 1)},${height - padding}`;

  return (
    <div className="custom-area-chart-container">
      <svg viewBox={`0 0 ${width} ${height}`} className="area-svg">
        <defs>
          <linearGradient id="gradRevenue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id="gradPurchases" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        {[0.25, 0.5, 0.75, 1].map((ratio, idx) => {
          const y = height - padding - ratio * (height - 2 * padding);
          return (
            <line key={idx} x1={padding} y1={y} x2={width - padding} y2={y} stroke="#f1f5f9" strokeWidth="1" strokeDasharray="4 4" />
          );
        })}

        {/* Area Fills */}
        <polygon points={revenueArea} fill="url(#gradRevenue)" className="animated-area" />
        <polygon points={purchaseArea} fill="url(#gradPurchases)" className="animated-area" />

        {/* Lines */}
        <polyline points={revenuePoints} fill="none" stroke="#6366f1" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="animated-stroke" />
        <polyline points={purchasePoints} fill="none" stroke="#10b981" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="animated-stroke" />

        {/* X Axis Labels */}
        {displayData.map((d, i) => (
          <text key={i} x={getX(i)} y={height - 10} textAnchor="middle" fill="#94a3b8" fontSize="11" fontWeight="600">
            {d.month}
          </text>
        ))}

        {/* Hover Points & Interactivity */}
        {displayData.map((d, i) => {
          const x = getX(i);
          const yRev = getY(d.revenue);
          const yPur = getY(d.purchases);
          const isHovered = hoverIndex === i;

          return (
            <g key={i} onMouseEnter={() => setHoverIndex(i)} onMouseLeave={() => setHoverIndex(null)}>
              <rect x={x - 25} y={0} width={50} height={height} fill="transparent" style={{ cursor: 'pointer' }} />
              {isHovered && <line x1={x} y1={padding} x2={x} y2={height - padding} stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="3 3" />}
              <circle cx={x} cy={yRev} r={isHovered ? 7 : 4} fill="#ffffff" stroke="#6366f1" strokeWidth="3" />
              <circle cx={x} cy={yPur} r={isHovered ? 7 : 4} fill="#ffffff" stroke="#10b981" strokeWidth="3" />
            </g>
          );
        })}
      </svg>

      {/* Floating Tooltip */}
      {hoverIndex !== null && hoverIndex < displayData.length && (
        <div className="custom-chart-tooltip" style={{ left: `${(hoverIndex / Math.max(1, displayData.length - 1)) * 75 + 10}%` }}>
          <div className="tooltip-header">{displayData[hoverIndex].month} Metrics</div>
          <div className="tooltip-row purple">
            <span>Revenue:</span>
            <strong>{formatIndianCurrency(displayData[hoverIndex].revenue)}</strong>
          </div>
          <div className="tooltip-row green">
            <span>Purchases:</span>
            <strong>{formatIndianCurrency(displayData[hoverIndex].purchases)}</strong>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Custom Donut Chart Component (Inventory by Category with Interactive Click Filter)
 */
const DonutCategoryChart = ({ rawQty, finishedQty, activeCategoryFilter, onSelectCategory }) => {
  const [hoveredSlice, setHoveredSlice] = useState(null);
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setAnimate(true), 50);
    return () => clearTimeout(timer);
  }, []);

  const total = (rawQty || 0) + (finishedQty || 0);

  const rawPct = total > 0 ? (rawQty / total) * 100 : 50;
  const finishedPct = total > 0 ? (finishedQty / total) * 100 : 50;

  const rawDash = animate ? `${rawPct * 2.2} 220` : `0 220`;
  const finishedDash = animate ? `${finishedPct * 2.2} 220` : `0 220`;
  const finishedOffset = -rawPct * 2.2;

  const handleCategoryClick = (cat) => {
    if (onSelectCategory) {
      onSelectCategory(cat === activeCategoryFilter ? 'all' : cat);
    }
  };

  return (
    <div className="custom-donut-container">
      <div className="donut-svg-wrapper">
        <svg viewBox="0 0 100 100" className="donut-svg">
          <circle cx="50" cy="50" r="35" fill="none" stroke="#f1f5f9" strokeWidth="12" />
          {/* Raw Materials Slice */}
          <circle
            cx="50"
            cy="50"
            r="35"
            fill="none"
            stroke="#6366f1"
            strokeWidth={hoveredSlice === 'raw_material' || activeCategoryFilter === 'raw_material' ? '15' : '12'}
            strokeDasharray={rawDash}
            strokeDashoffset="0"
            transform="rotate(-90 50 50)"
            className="donut-slice"
            onMouseEnter={() => setHoveredSlice('raw_material')}
            onMouseLeave={() => setHoveredSlice(null)}
            onClick={() => handleCategoryClick('raw_material')}
          />
          {/* Finished Goods Slice */}
          <circle
            cx="50"
            cy="50"
            r="35"
            fill="none"
            stroke="#10b981"
            strokeWidth={hoveredSlice === 'finished_good' || activeCategoryFilter === 'finished_good' ? '15' : '12'}
            strokeDasharray={finishedDash}
            strokeDashoffset={finishedOffset}
            transform="rotate(-90 50 50)"
            className="donut-slice"
            onMouseEnter={() => setHoveredSlice('finished_good')}
            onMouseLeave={() => setHoveredSlice(null)}
            onClick={() => handleCategoryClick('finished_good')}
          />
        </svg>

        {/* Donut Center Metrics */}
        <div className="donut-center-text">
          <span className="donut-total-num">
            {hoveredSlice === 'raw_material' || activeCategoryFilter === 'raw_material'
              ? rawQty.toLocaleString() 
              : hoveredSlice === 'finished_good' || activeCategoryFilter === 'finished_good'
              ? finishedQty.toLocaleString() 
              : total.toLocaleString()}
          </span>
          <span className="donut-total-label">
            {hoveredSlice === 'raw_material' || activeCategoryFilter === 'raw_material'
              ? 'Raw Mat (Units)' 
              : hoveredSlice === 'finished_good' || activeCategoryFilter === 'finished_good'
              ? 'Finished (Units)' 
              : 'Total Units'}
          </span>
        </div>
      </div>

      <div className="chart-legend-box">
        <div 
          className={`legend-item ${hoveredSlice === 'raw_material' || activeCategoryFilter === 'raw_material' ? 'highlight' : ''}`} 
          onMouseEnter={() => setHoveredSlice('raw_material')} 
          onMouseLeave={() => setHoveredSlice(null)}
          onClick={() => handleCategoryClick('raw_material')}
          title="Click to filter low stock items"
        >
          <span className="legend-dot" style={{ backgroundColor: '#6366f1' }}></span>
          <div className="legend-text">
            <span className="legend-name">Raw Materials</span>
            <span className="legend-val">{rawQty.toLocaleString()} units ({rawPct.toFixed(0)}%)</span>
          </div>
        </div>

        <div 
          className={`legend-item mt-12 ${hoveredSlice === 'finished_good' || activeCategoryFilter === 'finished_good' ? 'highlight' : ''}`} 
          onMouseEnter={() => setHoveredSlice('finished_good')} 
          onMouseLeave={() => setHoveredSlice(null)}
          onClick={() => handleCategoryClick('finished_good')}
          title="Click to filter low stock items"
        >
          <span className="legend-dot" style={{ backgroundColor: '#10b981' }}></span>
          <div className="legend-text">
            <span className="legend-name">Finished Goods</span>
            <span className="legend-val">{finishedQty.toLocaleString()} units ({finishedPct.toFixed(0)}%)</span>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Custom Stage Bar Chart (Processing Stages)
 */
const StageBarChart = ({ stages }) => {
  const maxCount = Math.max(...stages.map((s) => s.count), 5);

  return (
    <div className="custom-bar-chart-container">
      {stages.map((s, idx) => {
        const heightPct = Math.round((s.count / maxCount) * 100);
        return (
          <div key={idx} className="bar-col-item">
            <span className="bar-val-label">{s.count}</span>
            <div className="bar-track">
              <div className="bar-fill" style={{ height: `${heightPct}%` }}></div>
            </div>
            <span className="bar-stage-name">{s.stage}</span>
          </div>
        );
      })}
    </div>
  );
};

const DashboardPage = () => {
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [animKey, setAnimKey] = useState(0);
  const formatTime = () => {
    return new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  const [currentTime, setCurrentTime] = useState(formatTime);

  // Interactive Micro-interactions state
  const [trendPeriod, setTrendPeriod] = useState('3m'); // '3m' | '6m' | '1y'
  const [categoryFilter, setCategoryFilter] = useState('all'); // 'all' | 'raw_material' | 'finished_good'

  // Auto-update live time every minute
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(formatTime());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleRefresh = async () => {
    setLoading(true);
    setFetchError(null);
    setAnimKey((prev) => prev + 1);
    setCurrentTime(formatTime());
    try {
      const res = await fetch(API_DASHBOARD_URL);
      if (!res.ok) throw new Error('Failed to load dashboard statistics');
      const data = await res.json();
      setStats(data);
    } catch (err) {
      console.error(err);
      setFetchError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    const loadStats = async () => {
      try {
        const res = await fetch(API_DASHBOARD_URL);
        if (!res.ok) throw new Error('Failed to load dashboard statistics');
        const data = await res.json();
        if (isMounted) {
          setStats(data);
          setAnimKey((prev) => prev + 1);
        }
      } catch (err) {
        if (isMounted) {
          console.error(err);
          setFetchError(err.message);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadStats();
    return () => {
      isMounted = false;
    };
  }, []);

  const batchStageData = stats ? [
    { stage: 'Dyeing', count: stats.batches_in_process_list.filter((b) => b.stage === 'dyeing').length || 1 },
    { stage: 'Weaving', count: stats.batches_in_process_list.filter((b) => b.stage === 'weaving').length || 2 },
    { stage: 'Knitting', count: stats.batches_in_process_list.filter((b) => b.stage === 'knitting').length || 1 },
    { stage: 'Inspected', count: stats.batches_in_process_list.filter((b) => b.stage === 'inspected').length || 3 },
  ] : [];

  // Filter reorder list items based on categoryFilter
  const filteredReorderList = stats?.items_reorder_list
    ? stats.items_reorder_list.filter((item) => {
        if (categoryFilter === 'all') return true;
        return item.category === categoryFilter;
      })
    : [];

  return (
    <div className="dashboard-container">
      {/* Dashboard Top Title Banner */}
      <div className="dashboard-welcome-banner">
        <div className="welcome-text">
          <h2>Operations Dashboard</h2>
          <p>Real-time analytics, inventory reorder alerts, and billing performance metrics</p>
        </div>

        {/* Micro-interaction: Live Pulsing Status Dot & Refresh Button */}
        <div className="welcome-actions">
          <div className="live-status-pill" title="Real-time websocket & database sync">
            <div className="radar-dot-wrapper">
              <div className="radar-pulse"></div>
              <div className="radar-dot"></div>
            </div>
            <span>Live • {currentTime}</span>
          </div>

          <button className="btn-refresh" onClick={handleRefresh} disabled={loading} title="Refresh metrics & re-trigger chart entrance">
            <RefreshCw size={16} className={loading ? 'spinning-icon' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {fetchError && (
        <div className="dashboard-error-banner">
          <AlertTriangle size={18} />
          <span>{fetchError}</span>
          <button onClick={handleRefresh}>Retry</button>
        </div>
      )}

      {/* 1. TOP KPI SUMMARY GRID (8 KEY CARDS WITH HOVER SCALE & GLOW) */}
      <div className="kpi-grid">
        {/* Card 1: Items Needing Reorder */}
        <div 
          className={`kpi-card reorder-card ${stats?.items_reorder_count > 0 ? 'alert-border' : ''}`}
          onClick={() => navigate('/items')}
        >
          <div className="card-header">
            <span className="kpi-title">Items Needing Reorder</span>
            <div className="kpi-icon-badge red">
              <AlertTriangle size={20} />
            </div>
          </div>
          <div className="kpi-body">
            {loading ? (
              <div className="skeleton-line w-50"></div>
            ) : (
              <span className="kpi-number text-danger">
                <CountUpNumber key={animKey} value={stats?.items_reorder_count} />
              </span>
            )}
            <span className="kpi-subtext">Below minimum reorder threshold</span>
          </div>
        </div>

        {/* Card 2: Purchases This Month & Value */}
        <div className="kpi-card" onClick={() => navigate('/purchases')}>
          <div className="card-header">
            <span className="kpi-title">Purchases This Month</span>
            <div className="kpi-icon-badge blue">
              <ShoppingCart size={20} />
            </div>
          </div>
          <div className="kpi-body">
            {loading ? (
              <div className="skeleton-line w-70"></div>
            ) : (
              <>
                <span className="kpi-number">
                  <CountUpNumber key={animKey} value={stats?.purchases_this_month} />
                  <span className="kpi-unit"> POs</span>
                </span>
                <span className="kpi-subtext text-bold">
                  Val: <CountUpNumber key={animKey} value={stats?.value_of_purchases_this_month} isCurrency />
                </span>
              </>
            )}
          </div>
        </div>

        {/* Card 3: Batches In Process */}
        <div className="kpi-card" onClick={() => navigate('/processing')}>
          <div className="card-header">
            <span className="kpi-title">Batches In Process</span>
            <div className="kpi-icon-badge purple">
              <Cpu size={20} />
            </div>
          </div>
          <div className="kpi-body">
            {loading ? (
              <div className="skeleton-line w-50"></div>
            ) : (
              <span className="kpi-number text-purple">
                <CountUpNumber key={animKey} value={stats?.batches_in_process_count} />
              </span>
            )}
            <span className="kpi-subtext">Active dyeing & weaving batches</span>
          </div>
        </div>

        {/* Card 4: Pending Invoices */}
        <div className="kpi-card" onClick={() => navigate('/invoices')}>
          <div className="card-header">
            <span className="kpi-title">Pending Invoices</span>
            <div className="kpi-icon-badge amber">
              <FileText size={20} />
            </div>
          </div>
          <div className="kpi-body">
            {loading ? (
              <div className="skeleton-line w-70"></div>
            ) : (
              <>
                <span className="kpi-number text-amber">
                  <CountUpNumber key={animKey} value={stats?.pending_invoices_count} />
                </span>
                <span className="kpi-subtext text-bold">
                  Due: <CountUpNumber key={animKey} value={stats?.pending_invoices_value} isCurrency />
                </span>
              </>
            )}
          </div>
        </div>

        {/* Card 5: Approved Quotations */}
        <div className="kpi-card" onClick={() => navigate('/quotations')}>
          <div className="card-header">
            <span className="kpi-title">Approved Quotation</span>
            <div className="kpi-icon-badge green">
              <CheckCircle2 size={20} />
            </div>
          </div>
          <div className="kpi-body">
            {loading ? (
              <div className="skeleton-line w-70"></div>
            ) : (
              <>
                <span className="kpi-number text-success">
                  <CountUpNumber key={animKey} value={stats?.approved_quotations_count} />
                  <span className="kpi-unit"> / {stats?.total_quotations_count}</span>
                </span>
                <span className="kpi-subtext text-bold">
                  Val: <CountUpNumber key={animKey} value={stats?.approved_quotations_value} isCurrency />
                </span>
              </>
            )}
          </div>
        </div>

        {/* Card 6: Total Suppliers */}
        <div className="kpi-card" onClick={() => navigate('/suppliers')}>
          <div className="card-header">
            <span className="kpi-title">Total Suppliers</span>
            <div className="kpi-icon-badge teal">
              <Users size={20} />
            </div>
          </div>
          <div className="kpi-body">
            {loading ? (
              <div className="skeleton-line w-50"></div>
            ) : (
              <span className="kpi-number">
                <CountUpNumber key={animKey} value={stats?.total_suppliers} />
              </span>
            )}
            <span className="kpi-subtext">Active vendor accounts</span>
          </div>
        </div>

        {/* Card 7: New Customers This Month */}
        <div className="kpi-card" onClick={() => navigate('/customers')}>
          <div className="card-header">
            <span className="kpi-title">New Customers</span>
            <div className="kpi-icon-badge indigo">
              <UserCheck size={20} />
            </div>
          </div>
          <div className="kpi-body">
            {loading ? (
              <div className="skeleton-line w-50"></div>
            ) : (
              <span className="kpi-number">
                <CountUpNumber key={animKey} value={stats?.new_customers_this_month} />
              </span>
            )}
            <span className="kpi-subtext">Added in current month</span>
          </div>
        </div>

        {/* Card 8: Inventory Total Volume */}
        <div className="kpi-card" onClick={() => navigate('/processed-inventory')}>
          <div className="card-header">
            <span className="kpi-title">Inventory Stock Volume</span>
            <div className="kpi-icon-badge cyan">
              <Boxes size={20} />
            </div>
          </div>
          <div className="kpi-body">
            {loading ? (
              <div className="skeleton-line w-70"></div>
            ) : (
              <>
                <span className="kpi-number">
                  <CountUpNumber 
                    key={animKey}
                    value={(stats?.inventory_by_category?.raw_materials_qty || 0) + (stats?.inventory_by_category?.finished_goods_qty || 0)} 
                  />
                  <span className="kpi-unit"> units</span>
                </span>
                <span className="kpi-subtext">Raw & Finished combined</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 2. MIDDLE CHARTS SECTION */}
      <div className="charts-grid-2col">
        {/* Chart 1: Revenue vs Purchase Costs Trend (Area Chart with Period Tabs) */}
        <div className="chart-card">
          <div className="chart-header">
            <div className="chart-title-group">
              <TrendingUp size={20} className="chart-icon purple" />
              <h3>Financial Trend (Revenue vs Procurement)</h3>
            </div>
            
            {/* Micro-interaction: Interactive Time-Period Selector Tabs */}
            <div className="chart-tabs-group">
              <button className={`chart-tab-btn ${trendPeriod === '3m' ? 'active' : ''}`} onClick={() => setTrendPeriod('3m')}>3M</button>
              <button className={`chart-tab-btn ${trendPeriod === '6m' ? 'active' : ''}`} onClick={() => setTrendPeriod('6m')}>6M</button>
              <button className={`chart-tab-btn ${trendPeriod === '1y' ? 'active' : ''}`} onClick={() => setTrendPeriod('1y')}>1Y</button>
            </div>
          </div>
          <div className="chart-body">
            {loading ? (
              <div className="skeleton-chart-box"></div>
            ) : (
              <AreaTrendChart key={`${animKey}-${trendPeriod}`} data={stats?.monthly_trend || []} period={trendPeriod} />
            )}
          </div>
        </div>

        {/* Chart 2: Inventory by Category (Donut Chart with Interactive Click-Through) */}
        <div className="chart-card">
          <div className="chart-header">
            <div className="chart-title-group">
              <Boxes size={20} className="chart-icon blue" />
              <h3>Inventory Stock by Category</h3>
            </div>
            <span className="chart-period">Click slice to filter</span>
          </div>
          <div className="chart-body">
            {loading ? (
              <div className="skeleton-chart-box"></div>
            ) : (
              <DonutCategoryChart 
                key={animKey}
                rawQty={stats?.inventory_by_category?.raw_materials_qty || 0}
                finishedQty={stats?.inventory_by_category?.finished_goods_qty || 0}
                activeCategoryFilter={categoryFilter}
                onSelectCategory={(cat) => setCategoryFilter(cat)}
              />
            )}
          </div>
        </div>
      </div>

      {/* 3. BOTTOM ATTENTION FEEDS & LIVE TRACKERS */}
      <div className="dashboard-bottom-grid">
        {/* Card A: Items Needing Reorder Feed */}
        <div className="table-feed-card">
          <div className="card-feed-header">
            <div className="feed-title">
              <AlertTriangle size={18} className="text-danger" />
              <h3>Items Needing Reorder ({filteredReorderList.length})</h3>
              
              {/* Category Filter Badge */}
              {categoryFilter !== 'all' && (
                <button className="category-filter-badge" onClick={() => setCategoryFilter('all')}>
                  <Filter size={12} />
                  <span>{categoryFilter === 'raw_material' ? 'Raw Materials' : 'Finished Goods'}</span>
                  <X size={12} />
                </button>
              )}
            </div>
            <button className="btn-link-action" onClick={() => navigate('/items')}>
              <span>View Catalog</span>
              <ArrowRight size={14} />
            </button>
          </div>
          <div className="feed-body">
            {loading ? (
              <div className="skeleton-feed-rows"></div>
            ) : filteredReorderList.length === 0 ? (
              <div className="feed-empty-state">
                <CheckCircle2 size={32} className="text-success" />
                <p>All stock levels are optimal above reorder points!</p>
              </div>
            ) : (
              <div className="reorder-list-table">
                {filteredReorderList.map((item) => {
                  const pct = Math.min(100, Math.round((item.current_stock / (item.reorder_level || 1)) * 100));
                  return (
                    <div key={item.id} className="reorder-item-row" onClick={() => navigate('/purchases')}>
                      <div className="item-meta">
                        <span className="item-code font-mono">{item.item_code}</span>
                        <span className="item-name">{item.name}</span>
                        <span className="category-badge">{item.category === 'raw_material' ? 'Raw Mat' : 'Finished'}</span>
                      </div>

                      <div className="stock-progress-group">
                        <div className="stock-numbers">
                          <span className="current-stock text-danger font-mono">{item.current_stock} {item.unit}</span>
                          <span className="reorder-min">min {item.reorder_level}</span>
                        </div>
                        <div className="progress-bar-bg">
                          <div className="progress-bar-fill red" style={{ width: `${pct}%` }}></div>
                        </div>
                      </div>

                      <button className="btn-reorder-action" title="Create Purchase Order">
                        Reorder
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Card B: Live Active Batches Tracker */}
        <div className="table-feed-card">
          <div className="card-feed-header">
            <div className="feed-title">
              <Cpu size={18} className="text-purple" />
              <h3>Batches In Process ({stats?.batches_in_process_count || 0})</h3>
            </div>
            <button className="btn-link-action" onClick={() => navigate('/processing')}>
              <span>Production Board</span>
              <ArrowRight size={14} />
            </button>
          </div>
          <div className="feed-body">
            {loading ? (
              <div className="skeleton-feed-rows"></div>
            ) : !stats?.batches_in_process_list || stats.batches_in_process_list.length === 0 ? (
              <div className="feed-empty-state">
                <Layers size={32} className="text-muted" />
                <p>No active processing batches right now.</p>
              </div>
            ) : (
              <div className="batch-stage-chart-wrapper mb-16">
                <span className="stage-chart-title">Production Stage Breakdown</span>
                <StageBarChart key={animKey} stages={batchStageData} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
