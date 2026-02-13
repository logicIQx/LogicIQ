import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { DollarSign, Search, TrendingUp, TrendingDown, ExternalLink, Tag, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';

const platformColors = {
  Amazon: '#FF9900',
  eBay: '#E53238',
  Walmart: '#0071CE',
  AliExpress: '#FF4747',
};

const TrendBadge = ({ trend }) => {
  const configs = {
    rising: { color: '#FF2E2E', icon: TrendingUp, text: 'Rising' },
    stable: { color: '#00F0FF', icon: Tag, text: 'Stable' },
    falling: { color: '#00FF94', icon: TrendingDown, text: 'Falling' },
  };
  
  const config = configs[trend] || configs.stable;
  const Icon = config.icon;
  
  return (
    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium"
      style={{ background: `${config.color}15`, color: config.color, border: `1px solid ${config.color}30` }}>
      <Icon className="w-3 h-3" />
      {config.text}
    </span>
  );
};

const RecommendationBadge = ({ rec }) => {
  const configs = {
    buy_now: { color: '#00FF94', text: '✓ Buy Now' },
    wait: { color: '#FFB800', text: '⏳ Wait' },
    avoid: { color: '#FF2E2E', text: '✕ Avoid' },
  };
  
  const config = configs[rec] || configs.wait;
  
  return (
    <span className="px-3 py-1.5 rounded-lg text-sm font-semibold"
      style={{ background: `${config.color}15`, color: config.color, border: `1px solid ${config.color}30` }}>
      {config.text}
    </span>
  );
};

export default function PriceChecker() {
  const { authAxios } = useAuth();
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleCheck = async () => {
    if (!productName.trim()) {
      toast.error('Enter a product name');
      return;
    }
    setLoading(true);
    setResults(null);
    try {
      const res = await authAxios('post', '/tools/price-check', { 
        product_name: productName.trim(), 
        category: category.trim() || null 
      }, 60000);
      setResults(res.data.results);
      toast.success('Price analysis complete');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Analysis failed');
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6 max-w-4xl" data-testid="price-checker-page">
      <div className="animate-fade-in">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(0,255,148,0.1)', border: '1px solid rgba(0,255,148,0.2)' }}>
            <DollarSign className="w-5 h-5" style={{ color: '#00FF94' }} />
          </div>
          <div>
            <h1 className="text-xl font-bold" style={{ fontFamily: 'Plus Jakarta Sans' }}>Commerce Price Checker</h1>
            <p className="text-xs text-white/40">Compare prices across platforms and get market insights</p>
          </div>
        </div>
      </div>

      <div className="glass-card-static p-6 animate-fade-in-delay-1" data-testid="price-input-card">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div className="md:col-span-2">
            <label className="text-xs font-medium uppercase tracking-wider text-white/50 mb-2 block">Product Name</label>
            <input
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              className="glass-input w-full"
              placeholder="e.g., iPhone 15 Pro Max 256GB"
              onKeyDown={(e) => e.key === 'Enter' && handleCheck()}
              data-testid="price-product-input"
            />
          </div>
          <div>
            <label className="text-xs font-medium uppercase tracking-wider text-white/50 mb-2 block">Category (Optional)</label>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="glass-input w-full"
              placeholder="e.g., Electronics"
              data-testid="price-category-input"
            />
          </div>
        </div>
        <button onClick={handleCheck} disabled={loading} className="btn-primary w-full md:w-auto" data-testid="price-check-btn">
          {loading ? <><div className="spinner" /> Searching...</> : <><Search className="w-4 h-4" /> Compare Prices</>}
        </button>
      </div>

      {results && (
        <div className="space-y-4 animate-fade-in" data-testid="price-results">
          {/* Price Range Overview */}
          {results.price_range?.min && (
            <div className="glass-card-static p-6">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm text-white/40 mb-1">Price Range Found</h3>
                  <p className="text-3xl font-bold">
                    <span style={{ color: '#00FF94' }}>${results.price_range.min?.toFixed(2)}</span>
                    <span className="text-white/30 mx-2">—</span>
                    <span style={{ color: '#FF2E2E' }}>${results.price_range.max?.toFixed(2)}</span>
                  </p>
                  <p className="text-xs text-white/40 mt-1">
                    Average: ${results.price_range.avg?.toFixed(2)}
                  </p>
                </div>
                {results.market_analysis && (
                  <div className="flex items-center gap-3">
                    <TrendBadge trend={results.market_analysis.market_trend} />
                    <RecommendationBadge rec={results.market_analysis.buy_recommendation} />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Best Deal */}
          {results.best_deal && (
            <div className="glass-card p-5" style={{ borderColor: 'rgba(0,255,148,0.3)', background: 'rgba(0,255,148,0.05)' }}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                    style={{ background: 'rgba(0,255,148,0.15)' }}>
                    <Tag className="w-5 h-5" style={{ color: '#00FF94' }} />
                  </div>
                  <div>
                    <p className="text-xs text-white/40 uppercase tracking-wider">Best Deal Found</p>
                    <p className="font-semibold">{results.best_deal.platform}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold" style={{ color: '#00FF94' }}>${results.best_deal.price?.toFixed(2)}</p>
                  <a href={results.best_deal.url} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs hover:underline" style={{ color: '#00F0FF' }}>
                    View Deal <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Platform Results */}
          <div className="glass-card-static p-5">
            <h4 className="text-sm font-semibold mb-4" style={{ fontFamily: 'Plus Jakarta Sans' }}>Platform Comparison</h4>
            <div className="space-y-3">
              {results.price_data?.map((platform, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl"
                  style={{ background: 'rgba(255,255,255,0.02)' }} data-testid={`price-platform-${platform.platform}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                      style={{ background: `${platformColors[platform.platform] || '#00F0FF'}15` }}>
                      <ShoppingBag className="w-4 h-4" style={{ color: platformColors[platform.platform] || '#00F0FF' }} />
                    </div>
                    <div>
                      <p className="font-medium">{platform.platform}</p>
                      {platform.accessible ? (
                        platform.min_price ? (
                          <p className="text-xs text-white/40">{platform.sample_count} prices found</p>
                        ) : (
                          <p className="text-xs text-white/40">No prices extracted</p>
                        )
                      ) : (
                        <p className="text-xs" style={{ color: '#FF2E2E' }}>Not accessible</p>
                      )}
                    </div>
                  </div>
                  {platform.min_price && (
                    <div className="text-right">
                      <p className="font-bold mono">${platform.min_price?.toFixed(2)} - ${platform.max_price?.toFixed(2)}</p>
                      <a href={platform.search_url} target="_blank" rel="noopener noreferrer"
                        className="text-xs hover:underline" style={{ color: '#00F0FF' }}>
                        Search →
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* AI Market Analysis */}
          {results.market_analysis && (
            <div className="glass-card-static p-6">
              <h4 className="text-sm font-semibold mb-4" style={{ fontFamily: 'Plus Jakarta Sans' }}>AI Market Analysis</h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div className="p-4 rounded-xl" style={{ background: 'rgba(0,240,255,0.05)' }}>
                  <p className="text-xs text-white/40 mb-1">Fair Price Estimate</p>
                  <p className="font-semibold" style={{ color: '#00F0FF' }}>{results.market_analysis.fair_price_estimate || 'N/A'}</p>
                </div>
                <div className="p-4 rounded-xl" style={{ background: 'rgba(0,255,148,0.05)' }}>
                  <p className="text-xs text-white/40 mb-1">Best Time to Buy</p>
                  <p className="font-semibold" style={{ color: '#00FF94' }}>{results.market_analysis.best_time_to_buy || 'N/A'}</p>
                </div>
              </div>

              {results.market_analysis.price_insights?.length > 0 && (
                <div className="mb-4">
                  <p className="text-xs text-white/40 uppercase tracking-wider mb-2">Price Insights</p>
                  <ul className="space-y-2">
                    {results.market_analysis.price_insights.map((insight, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-white/60">
                        <span className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#00F0FF' }} />
                        {insight}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {results.market_analysis.negotiation_tips?.length > 0 && (
                <div className="mb-4">
                  <p className="text-xs text-white/40 uppercase tracking-wider mb-2">Negotiation Tips</p>
                  <ul className="space-y-2">
                    {results.market_analysis.negotiation_tips.map((tip, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-white/60">
                        <span className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#FFB800' }} />
                        {tip}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {results.market_analysis.alternatives_to_consider?.length > 0 && (
                <div>
                  <p className="text-xs text-white/40 uppercase tracking-wider mb-2">Alternatives to Consider</p>
                  <div className="flex flex-wrap gap-2">
                    {results.market_analysis.alternatives_to_consider.map((alt, i) => (
                      <span key={i} className="px-3 py-1 rounded-full text-xs"
                        style={{ background: 'rgba(112,0,255,0.1)', border: '1px solid rgba(112,0,255,0.2)', color: '#7000FF' }}>
                        {alt}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {results.market_analysis.summary && (
                <div className="mt-4 pt-4 border-t border-white/5">
                  <p className="text-sm text-white/60">{results.market_analysis.summary}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
