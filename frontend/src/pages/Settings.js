import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { 
  User, Key, CreditCard, Shield, Copy, Plus, Trash2,
  CheckCircle, AlertTriangle, Crown, Zap
} from 'lucide-react';
import { toast } from 'sonner';

const tierColors = {
  free: '#00F0FF',
  pro: '#7000FF',
  enterprise: '#FFB800'
};

const UsageBar = ({ used, limit, label }) => {
  const percentage = limit === -1 ? 10 : Math.min(100, (used / limit) * 100);
  const isUnlimited = limit === -1;
  const isNearLimit = !isUnlimited && percentage >= 80;
  
  return (
    <div className="mb-4">
      <div className="flex justify-between mb-2">
        <span className="text-xs text-white/50">{label}</span>
        <span className="text-xs font-mono">
          {used} / {isUnlimited ? '∞' : limit}
        </span>
      </div>
      <div className="h-2 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.05)' }}>
        <div 
          className="h-full rounded-full transition-all duration-500"
          style={{ 
            width: `${percentage}%`,
            background: isNearLimit ? '#FF6B00' : 'linear-gradient(90deg, #00F0FF, #7000FF)'
          }}
        />
      </div>
      {isNearLimit && (
        <p className="text-xs mt-1 flex items-center gap-1" style={{ color: '#FF6B00' }}>
          <AlertTriangle className="w-3 h-3" /> Approaching limit
        </p>
      )}
    </div>
  );
};

export default function Settings() {
  const { authAxios, user } = useAuth();
  const [activeTab, setActiveTab] = useState('account');
  const [usage, setUsage] = useState(null);
  const [apiKeys, setApiKeys] = useState([]);
  const [tiers, setTiers] = useState(null);
  const [loading, setLoading] = useState(true);
  const [newKeyName, setNewKeyName] = useState('');
  const [creatingKey, setCreatingKey] = useState(false);
  const [showNewKey, setShowNewKey] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      const [usageRes, tiersRes] = await Promise.all([
        authAxios('get', '/usage'),
        authAxios('get', '/tiers')
      ]);
      setUsage(usageRes.data);
      setTiers(tiersRes.data.tiers);
      
      // Only fetch API keys if user has access
      if (user?.tier_info?.api_access) {
        const keysRes = await authAxios('get', '/api-keys');
        setApiKeys(keysRes.data.keys);
      }
    } catch (err) {
      console.error('Failed to fetch settings data', err);
    }
    setLoading(false);
  }, [authAxios, user?.tier_info?.api_access]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const createApiKey = async () => {
    if (!newKeyName.trim()) {
      toast.error('Enter a name for the API key');
      return;
    }
    setCreatingKey(true);
    try {
      const res = await authAxios('post', '/api-keys', { name: newKeyName.trim() });
      setShowNewKey(res.data);
      setNewKeyName('');
      fetchData();
      toast.success('API key created');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to create API key');
    }
    setCreatingKey(false);
  };

  const revokeApiKey = async (keyId) => {
    if (!window.confirm('Are you sure you want to revoke this API key? This cannot be undone.')) return;
    try {
      await authAxios('delete', `/api-keys/${keyId}`);
      fetchData();
      toast.success('API key revoked');
    } catch {
      toast.error('Failed to revoke API key');
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6" data-testid="settings-page">
      {/* Header */}
      <div className="animate-fade-in">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(112,0,255,0.1)', border: '1px solid rgba(112,0,255,0.2)' }}>
            <User className="w-5 h-5" style={{ color: '#7000FF' }} />
          </div>
          <div>
            <h1 className="text-xl font-bold" style={{ fontFamily: 'Plus Jakarta Sans' }}>Account Settings</h1>
            <p className="text-xs text-white/40">Manage your account, usage, and API keys</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-white/5 pb-2 animate-fade-in-delay-1">
        {[
          { id: 'account', label: 'Account', icon: User },
          { id: 'usage', label: 'Usage', icon: Zap },
          { id: 'api', label: 'API Keys', icon: Key },
          { id: 'billing', label: 'Billing', icon: CreditCard },
        ].map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-all ${
                activeTab === tab.id 
                  ? 'bg-white/5 text-white' 
                  : 'text-white/40 hover:text-white/60 hover:bg-white/[0.02]'
              }`}
              data-testid={`settings-tab-${tab.id}`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Account Tab */}
      {activeTab === 'account' && (
        <div className="space-y-4 animate-fade-in">
          <div className="glass-card-static p-6">
            <h3 className="text-sm font-semibold mb-4">Profile Information</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-white/40 mb-1">Name</p>
                <p className="font-medium">{user?.name || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-white/40 mb-1">Email</p>
                <p className="font-medium">{user?.email || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-white/40 mb-1">Member Since</p>
                <p className="font-medium">
                  {user?.created_at ? new Date(user.created_at).toLocaleDateString() : '-'}
                </p>
              </div>
              <div>
                <p className="text-xs text-white/40 mb-1">Total Scans</p>
                <p className="font-medium">{user?.scans_count || 0}</p>
              </div>
            </div>
          </div>

          {/* Current Plan Card */}
          <div className="glass-card-static p-6" style={{ borderColor: `${tierColors[user?.tier || 'free']}30` }}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <Crown className="w-5 h-5" style={{ color: tierColors[user?.tier || 'free'] }} />
                <div>
                  <h3 className="font-semibold">{user?.tier_info?.name || 'Free'} Plan</h3>
                  <p className="text-xs text-white/40">
                    {user?.tier === 'free' ? 'Upgrade for more features' : 'Current subscription'}
                  </p>
                </div>
              </div>
              {user?.tier === 'free' && (
                <button 
                  onClick={() => setActiveTab('billing')}
                  className="btn-primary text-sm px-4 py-2"
                >
                  Upgrade
                </button>
              )}
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.02)' }}>
                <p className="text-xs text-white/40 mb-1">Scans/Month</p>
                <p className="font-bold">
                  {user?.tier_info?.scans_per_month === -1 ? 'Unlimited' : user?.tier_info?.scans_per_month}
                </p>
              </div>
              <div className="p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.02)' }}>
                <p className="text-xs text-white/40 mb-1">Watchlist Items</p>
                <p className="font-bold">
                  {user?.tier_info?.watchlist_items === -1 ? 'Unlimited' : user?.tier_info?.watchlist_items}
                </p>
              </div>
              <div className="p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.02)' }}>
                <p className="text-xs text-white/40 mb-1">API Access</p>
                <p className="font-bold" style={{ color: user?.tier_info?.api_access ? '#00FF94' : '#FF2E2E' }}>
                  {user?.tier_info?.api_access ? 'Yes' : 'No'}
                </p>
              </div>
              <div className="p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.02)' }}>
                <p className="text-xs text-white/40 mb-1">PDF Reports</p>
                <p className="font-bold" style={{ color: user?.tier_info?.pdf_reports ? '#00FF94' : '#FF2E2E' }}>
                  {user?.tier_info?.pdf_reports ? 'Yes' : 'No'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Usage Tab */}
      {activeTab === 'usage' && usage && (
        <div className="space-y-4 animate-fade-in">
          <div className="glass-card-static p-6">
            <h3 className="text-sm font-semibold mb-4">Current Month Usage</h3>
            <UsageBar 
              used={usage.scans_used} 
              limit={usage.scans_limit} 
              label="Scans Used" 
            />
            <UsageBar 
              used={usage.watchlist_count} 
              limit={usage.watchlist_limit} 
              label="Watchlist Items" 
            />
          </div>

          {/* Usage History */}
          <div className="glass-card-static p-6">
            <h3 className="text-sm font-semibold mb-4">Usage History</h3>
            <div className="space-y-2">
              {usage.history?.map((month, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl"
                  style={{ background: 'rgba(255,255,255,0.02)' }}>
                  <span className="text-sm font-mono">{month.month}</span>
                  <span className="text-sm">{month.scans} scans</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* API Keys Tab */}
      {activeTab === 'api' && (
        <div className="space-y-4 animate-fade-in">
          {!user?.tier_info?.api_access ? (
            <div className="glass-card-static p-8 text-center">
              <Key className="w-12 h-12 mx-auto mb-4" style={{ color: '#7000FF', opacity: 0.5 }} />
              <h3 className="font-semibold mb-2">API Access Requires Pro Plan</h3>
              <p className="text-sm text-white/50 mb-4">
                Upgrade to Pro or Enterprise to access the Logic.IQ API and integrate with your apps.
              </p>
              <button 
                onClick={() => setActiveTab('billing')}
                className="btn-primary text-sm px-6 py-2"
              >
                Upgrade Now
              </button>
            </div>
          ) : (
            <>
              {/* New Key Modal */}
              {showNewKey && (
                <div className="glass-card p-6" style={{ borderColor: 'rgba(0,255,148,0.3)', background: 'rgba(0,255,148,0.03)' }}>
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-5 h-5" style={{ color: '#00FF94' }} />
                      <h3 className="font-semibold">API Key Created</h3>
                    </div>
                    <button onClick={() => setShowNewKey(null)} className="text-white/40 hover:text-white">×</button>
                  </div>
                  <p className="text-xs text-white/50 mb-3">
                    Copy this key now. You won't be able to see it again!
                  </p>
                  <div className="flex items-center gap-2 p-3 rounded-lg font-mono text-sm"
                    style={{ background: 'rgba(0,0,0,0.3)' }}>
                    <code className="flex-1 break-all">{showNewKey.key}</code>
                    <button 
                      onClick={() => copyToClipboard(showNewKey.key)}
                      className="p-2 rounded-lg hover:bg-white/5"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Create New Key */}
              <div className="glass-card-static p-6">
                <h3 className="text-sm font-semibold mb-4">Create API Key</h3>
                <div className="flex gap-3">
                  <input
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    className="glass-input flex-1"
                    placeholder="Key name (e.g., Production, Testing)"
                    onKeyDown={(e) => e.key === 'Enter' && createApiKey()}
                  />
                  <button 
                    onClick={createApiKey}
                    disabled={creatingKey}
                    className="btn-primary px-4"
                  >
                    {creatingKey ? <div className="spinner" /> : <><Plus className="w-4 h-4" /> Create</>}
                  </button>
                </div>
              </div>

              {/* Existing Keys */}
              <div className="glass-card-static p-6">
                <h3 className="text-sm font-semibold mb-4">Your API Keys</h3>
                {apiKeys.length === 0 ? (
                  <p className="text-sm text-white/40 text-center py-4">No API keys yet</p>
                ) : (
                  <div className="space-y-3">
                    {apiKeys.map((key) => (
                      <div key={key.id} className="flex items-center justify-between p-4 rounded-xl"
                        style={{ background: 'rgba(255,255,255,0.02)' }}>
                        <div>
                          <p className="font-medium">{key.name}</p>
                          <p className="text-xs text-white/40 font-mono">{key.key_preview}</p>
                          <p className="text-xs text-white/30 mt-1">
                            Created: {new Date(key.created_at).toLocaleDateString()}
                            {key.last_used && ` • Last used: ${new Date(key.last_used).toLocaleDateString()}`}
                          </p>
                        </div>
                        <button 
                          onClick={() => revokeApiKey(key.id)}
                          className="p-2 rounded-lg text-white/40 hover:text-red-400 hover:bg-red-500/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* API Documentation Link */}
              <div className="glass-card p-4" style={{ borderColor: 'rgba(0,240,255,0.15)' }}>
                <div className="flex items-center gap-3">
                  <Shield className="w-5 h-5" style={{ color: '#00F0FF' }} />
                  <div>
                    <p className="text-sm font-medium">API Documentation</p>
                    <p className="text-xs text-white/40">
                      Use your API key in the Authorization header: <code className="text-cyan-400">Bearer liq_xxx</code>
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Billing Tab */}
      {activeTab === 'billing' && tiers && (
        <div className="space-y-4 animate-fade-in">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {Object.entries(tiers).map(([key, tier]) => {
              const isCurrentPlan = user?.tier === key;
              const color = tierColors[key];
              
              return (
                <div 
                  key={key}
                  className={`glass-card-static p-6 relative ${isCurrentPlan ? 'ring-2' : ''}`}
                  style={{ borderColor: `${color}30`, ringColor: color }}
                >
                  {isCurrentPlan && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-semibold"
                      style={{ background: color, color: '#02040A' }}>
                      Current Plan
                    </div>
                  )}
                  
                  <div className="text-center mb-6">
                    <h3 className="text-lg font-bold mb-1" style={{ color }}>{tier.name}</h3>
                    <p className="text-3xl font-bold">
                      ${tier.price}<span className="text-sm text-white/40">/mo</span>
                    </p>
                  </div>
                  
                  <ul className="space-y-3 mb-6">
                    <li className="flex items-center gap-2 text-sm">
                      <CheckCircle className="w-4 h-4 flex-shrink-0" style={{ color: '#00FF94' }} />
                      {tier.scans_per_month === -1 ? 'Unlimited' : tier.scans_per_month} scans/month
                    </li>
                    <li className="flex items-center gap-2 text-sm">
                      <CheckCircle className="w-4 h-4 flex-shrink-0" style={{ color: '#00FF94' }} />
                      {tier.watchlist_items === -1 ? 'Unlimited' : tier.watchlist_items} watchlist items
                    </li>
                    <li className="flex items-center gap-2 text-sm">
                      {tier.api_access ? (
                        <CheckCircle className="w-4 h-4 flex-shrink-0" style={{ color: '#00FF94' }} />
                      ) : (
                        <span className="w-4 h-4 flex-shrink-0 rounded-full border border-white/20" />
                      )}
                      <span className={tier.api_access ? '' : 'text-white/40'}>API Access</span>
                    </li>
                    <li className="flex items-center gap-2 text-sm">
                      {tier.pdf_reports ? (
                        <CheckCircle className="w-4 h-4 flex-shrink-0" style={{ color: '#00FF94' }} />
                      ) : (
                        <span className="w-4 h-4 flex-shrink-0 rounded-full border border-white/20" />
                      )}
                      <span className={tier.pdf_reports ? '' : 'text-white/40'}>PDF Reports</span>
                    </li>
                    <li className="flex items-center gap-2 text-sm">
                      {tier.priority_support ? (
                        <CheckCircle className="w-4 h-4 flex-shrink-0" style={{ color: '#00FF94' }} />
                      ) : (
                        <span className="w-4 h-4 flex-shrink-0 rounded-full border border-white/20" />
                      )}
                      <span className={tier.priority_support ? '' : 'text-white/40'}>Priority Support</span>
                    </li>
                  </ul>
                  
                  {!isCurrentPlan && tier.price > 0 && (
                    <button 
                      className="w-full py-2 rounded-xl font-semibold text-sm transition-all"
                      style={{ 
                        background: `${color}15`, 
                        border: `1px solid ${color}30`,
                        color 
                      }}
                    >
                      {tier.price > (tiers[user?.tier]?.price || 0) ? 'Upgrade' : 'Downgrade'}
                    </button>
                  )}
                  
                  {!isCurrentPlan && tier.price === 0 && user?.tier !== 'free' && (
                    <button className="w-full py-2 rounded-xl font-semibold text-sm bg-white/5 text-white/40">
                      Downgrade
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          
          <div className="glass-card p-4" style={{ borderColor: 'rgba(255,184,0,0.15)' }}>
            <div className="flex items-center gap-3">
              <CreditCard className="w-5 h-5" style={{ color: '#FFB800' }} />
              <div>
                <p className="text-sm font-medium">Paid plans are listed for reference</p>
                <p className="text-xs text-white/40">Checkout is not implemented. New accounts start on the Free tier.</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
