import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { 
  Eye, Plus, Trash2, RefreshCw, Globe, Mail, Wallet, Link2,
  AlertTriangle, CheckCircle, Clock, Bell, BellOff
} from 'lucide-react';
import { toast } from 'sonner';

const typeIcons = {
  domain: Globe,
  email: Mail,
  crypto: Wallet,
  url: Link2,
};

const typeColors = {
  domain: '#00F0FF',
  email: '#7000FF',
  crypto: '#F7931A',
  url: '#00FF94',
};

const StatusBadge = ({ status }) => {
  if (!status) return <span className="text-xs text-white/30">Not checked</span>;
  
  const isOk = status.status === 'active' || status.accessible || status.valid;
  
  return (
    <span className={`flex items-center gap-1 text-xs ${isOk ? 'text-green-400' : 'text-red-400'}`}>
      {isOk ? <CheckCircle className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
      {isOk ? 'OK' : 'Issue'}
    </span>
  );
};

export default function Watchlist() {
  const { authAxios } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState({});
  const [showAddModal, setShowAddModal] = useState(false);
  const [newItem, setNewItem] = useState({ item_type: 'domain', value: '', name: '', alert_on_change: true });
  const [adding, setAdding] = useState(false);
  const [limit, setLimit] = useState(5);

  const fetchWatchlist = useCallback(async () => {
    try {
      const res = await authAxios('get', '/watchlist');
      setItems(res.data.items);
      setLimit(res.data.limit);
    } catch {
      toast.error('Failed to load watchlist');
    }
    setLoading(false);
  }, [authAxios]);

  useEffect(() => {
    fetchWatchlist();
  }, [fetchWatchlist]);

  const addItem = async () => {
    if (!newItem.value.trim()) {
      toast.error('Enter a value to watch');
      return;
    }
    setAdding(true);
    try {
      await authAxios('post', '/watchlist', newItem);
      toast.success('Added to watchlist');
      setShowAddModal(false);
      setNewItem({ item_type: 'domain', value: '', name: '', alert_on_change: true });
      fetchWatchlist();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to add item');
    }
    setAdding(false);
  };

  const deleteItem = async (itemId) => {
    if (!window.confirm('Remove this item from your watchlist?')) return;
    try {
      await authAxios('delete', `/watchlist/${itemId}`);
      setItems(items.filter(i => i.id !== itemId));
      toast.success('Removed from watchlist');
    } catch {
      toast.error('Failed to remove item');
    }
  };

  const checkItem = async (itemId) => {
    setChecking({ ...checking, [itemId]: true });
    try {
      const res = await authAxios('post', `/watchlist/${itemId}/check`);
      setItems(items.map(i => 
        i.id === itemId 
          ? { ...i, last_checked: new Date().toISOString(), last_status: res.data.result }
          : i
      ));
      toast.success('Check complete');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Check failed');
    }
    setChecking({ ...checking, [itemId]: false });
  };

  const toggleAlert = async (itemId, currentValue) => {
    try {
      await authAxios('patch', `/watchlist/${itemId}`, { alert_on_change: !currentValue });
      setItems(items.map(i => 
        i.id === itemId ? { ...i, alert_on_change: !currentValue } : i
      ));
    } catch {
      toast.error('Failed to update');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6" data-testid="watchlist-page">
      {/* Header */}
      <div className="animate-fade-in">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: 'rgba(0,240,255,0.1)', border: '1px solid rgba(0,240,255,0.2)' }}>
              <Eye className="w-5 h-5" style={{ color: '#00F0FF' }} />
            </div>
            <div>
              <h1 className="text-xl font-bold" style={{ fontFamily: 'Plus Jakarta Sans' }}>Watchlist</h1>
              <p className="text-xs text-white/40">
                Monitor domains, emails, crypto addresses & URLs • {items.length}/{limit === -1 ? '∞' : limit} items
              </p>
            </div>
          </div>
          <button 
            onClick={() => setShowAddModal(true)}
            className="btn-primary text-sm px-4 py-2"
            disabled={limit !== -1 && items.length >= limit}
            data-testid="add-watchlist-btn"
          >
            <Plus className="w-4 h-4" /> Add Item
          </button>
        </div>
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.8)' }}>
          <div className="glass-card-static p-6 w-full max-w-md animate-fade-in">
            <h2 className="text-lg font-semibold mb-4">Add to Watchlist</h2>
            
            <div className="space-y-4">
              <div>
                <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Type</label>
                <div className="grid grid-cols-4 gap-2">
                  {Object.entries(typeIcons).map(([type, Icon]) => (
                    <button
                      key={type}
                      onClick={() => setNewItem({ ...newItem, item_type: type })}
                      className={`p-3 rounded-xl flex flex-col items-center gap-1 transition-all ${
                        newItem.item_type === type ? 'ring-2' : ''
                      }`}
                      style={{ 
                        background: newItem.item_type === type ? `${typeColors[type]}15` : 'rgba(255,255,255,0.02)',
                        borderColor: typeColors[type],
                        ringColor: typeColors[type]
                      }}
                    >
                      <Icon className="w-5 h-5" style={{ color: typeColors[type] }} />
                      <span className="text-xs capitalize">{type}</span>
                    </button>
                  ))}
                </div>
              </div>
              
              <div>
                <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Value</label>
                <input
                  value={newItem.value}
                  onChange={(e) => setNewItem({ ...newItem, value: e.target.value })}
                  className="glass-input w-full"
                  placeholder={
                    newItem.item_type === 'domain' ? 'example.com' :
                    newItem.item_type === 'email' ? 'user@example.com' :
                    newItem.item_type === 'crypto' ? '0x...' :
                    'https://example.com/page'
                  }
                />
              </div>
              
              <div>
                <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Name (Optional)</label>
                <input
                  value={newItem.name}
                  onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                  className="glass-input w-full"
                  placeholder="Friendly name for this item"
                />
              </div>
              
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newItem.alert_on_change}
                  onChange={(e) => setNewItem({ ...newItem, alert_on_change: e.target.checked })}
                  className="w-4 h-4 rounded"
                />
                <span className="text-sm">Alert me on status changes</span>
              </label>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button 
                onClick={() => setShowAddModal(false)}
                className="flex-1 py-2 rounded-xl text-sm bg-white/5 hover:bg-white/10"
              >
                Cancel
              </button>
              <button 
                onClick={addItem}
                disabled={adding}
                className="flex-1 btn-primary py-2 text-sm"
              >
                {adding ? <div className="spinner" /> : 'Add to Watchlist'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Empty State */}
      {items.length === 0 ? (
        <div className="glass-card-static p-12 text-center animate-fade-in-delay-1">
          <Eye className="w-16 h-16 mx-auto mb-4" style={{ color: '#00F0FF', opacity: 0.3 }} />
          <h3 className="text-lg font-semibold mb-2">Your Watchlist is Empty</h3>
          <p className="text-sm text-white/50 mb-6 max-w-md mx-auto">
            Add domains, emails, crypto addresses, or URLs to monitor. Get alerts when something changes.
          </p>
          <button onClick={() => setShowAddModal(true)} className="btn-primary text-sm px-6">
            <Plus className="w-4 h-4" /> Add Your First Item
          </button>
        </div>
      ) : (
        /* Watchlist Items */
        <div className="space-y-3 animate-fade-in-delay-1">
          {items.map((item) => {
            const Icon = typeIcons[item.item_type] || Globe;
            const color = typeColors[item.item_type] || '#00F0FF';
            const isChecking = checking[item.id];
            
            return (
              <div 
                key={item.id}
                className="glass-card-static p-4 flex items-center gap-4"
                data-testid={`watchlist-item-${item.id}`}
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: `${color}15`, border: `1px solid ${color}30` }}>
                  <Icon className="w-5 h-5" style={{ color }} />
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-medium truncate">{item.name || item.value}</p>
                    <StatusBadge status={item.last_status} />
                  </div>
                  <p className="text-xs text-white/40 truncate font-mono">{item.value}</p>
                  {item.last_checked && (
                    <p className="text-xs text-white/30 flex items-center gap-1 mt-1">
                      <Clock className="w-3 h-3" />
                      Last checked: {new Date(item.last_checked).toLocaleString()}
                    </p>
                  )}
                </div>
                
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleAlert(item.id, item.alert_on_change)}
                    className={`p-2 rounded-lg transition-all ${
                      item.alert_on_change ? 'text-yellow-400 bg-yellow-500/10' : 'text-white/30 hover:text-white/50'
                    }`}
                    title={item.alert_on_change ? 'Alerts enabled' : 'Alerts disabled'}
                  >
                    {item.alert_on_change ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
                  </button>
                  
                  <button
                    onClick={() => checkItem(item.id)}
                    disabled={isChecking}
                    className="p-2 rounded-lg text-white/40 hover:text-cyan-400 hover:bg-cyan-500/10 transition-all"
                    title="Check now"
                  >
                    <RefreshCw className={`w-4 h-4 ${isChecking ? 'animate-spin' : ''}`} />
                  </button>
                  
                  <button
                    onClick={() => deleteItem(item.id)}
                    className="p-2 rounded-lg text-white/40 hover:text-red-400 hover:bg-red-500/10 transition-all"
                    title="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pro Tip */}
      {items.length > 0 && items.length < 3 && (
        <div className="glass-card p-4 animate-fade-in-delay-2" style={{ borderColor: 'rgba(112,0,255,0.15)' }}>
          <p className="text-xs text-white/60">
            <span className="font-semibold" style={{ color: '#7000FF' }}>Pro Tip:</span> Add multiple items to build a comprehensive monitoring dashboard. 
            Upgrade to Pro for up to 50 monitored items.
          </p>
        </div>
      )}
    </div>
  );
}
