# Logic.IQ - Product Requirements Document

## Original Problem Statement
Build a browser extension (panel-based) for Chrome and Safari called Logic.IQ, functioning as a multi-tool platform for:
- Batch/single domain and email verification
- AI plagiarism checker (GPT-5.2)
- Social media profile scanner
- E-commerce supplier scanner
- Crypto address checker
- Social authenticity checker (bot/fake follower detection)
- Commerce item price comparison tool
- Supplier directory scanner
- Dark web intelligence dashboard
- Community-driven scam reporting and threat feed

## Architecture
- **Frontend**: React 19 + Tailwind CSS + Shadcn UI + Framer Motion + Lucide Icons
- **Backend**: FastAPI + Motor (async MongoDB)
- **Database**: MongoDB
- **AI**: GPT-5.2 via Emergent Integrations
- **Auth**: JWT (bcrypt password hashing)
- **Design**: Liquid Glass Morphism
- **Extension**: Chrome Manifest V3 (side panel), Safari Web Extension

## Subscription Tiers
| Tier | Price | Scans/Month | Watchlist | API Access | PDF Reports |
|------|-------|-------------|-----------|------------|-------------|
| Free | $0 | 25 | 5 items | No | No |
| Pro | $19/mo | 500 | 50 items | Yes | Yes |
| Enterprise | $99/mo | Unlimited | Unlimited | Yes | Yes |

## What's Been Implemented (Feb 2025)

### Backend Tools (11 Scanning Tools)
1. **Domain Checker** - DNS, SSL, HTTP verification, batch up to 20
2. **Email Verifier** - Format, MX records, disposable detection, batch up to 50
3. **AI Plagiarism Checker** - GPT-5.2 powered content analysis
4. **Social Media Scanner** - 10 platforms profile finder
5. **E-commerce Supplier Scanner** - Trust score, SSL, contact, payment checks
6. **Website Safety Scanner** - Security headers, HSTS, CSP analysis
7. **Crypto Address Checker** - BTC/ETH/SOL validation, Etherscan API, AI risk
8. **Social Authenticity Checker** - Bot detection, fake follower analysis
9. **Commerce Price Checker** - Multi-platform price scraping, AI market analysis
10. **Supplier Directory Scanner** - B2B directory verification
11. **Dark Web Intelligence** - Scam URL detection, threat analysis

### Marketability Features
- **Subscription Tiers**: Free/Pro/Enterprise with usage limits
- **Usage Tracking**: Monthly scans, watchlist items, 6-month history
- **Watchlist Monitoring**: Track domains, emails, crypto, URLs with alerts
- **API Key Management**: Generate/revoke API keys (Pro+ only)
- **Community Scam Reports**: Submit & browse verified scam reports
- **Real-time Threat Feed**: Live breaches, tips, community reports
- **Leaderboard & Gamification**: Top reporters, badges (First Report, Watchdog, Guardian, Legend)

### Frontend Pages (16 Total)
1. Landing Page
2. Login / Register
3. Dashboard (11 tool cards)
4. Domain Checker
5. Email Verifier
6. Plagiarism Checker
7. Social Scanner
8. E-commerce Scanner
9. Website Safety
10. Crypto Checker
11. Social Authenticity / Bot Detector
12. Price Checker
13. Supplier Directory Scanner
14. Dark Web Intelligence Dashboard
15. Scan History
16. **Settings** (Account, Usage, API Keys, Billing)
17. **Watchlist** (Monitoring dashboard)
18. **Threat Feed** (Live feed, Community Reports, Leaderboard)

### Browser Extension
- **Location**: `/app/extension/chrome/`
- **Type**: Chrome Manifest V3 with Side Panel
- **Features**: Quick scan, domain check, crypto verify, dark web scan

## API Endpoints

### Auth
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/complete-onboarding`

### Tools (11)
- `POST /api/tools/domain-check`
- `POST /api/tools/email-verify`
- `POST /api/tools/plagiarism-check`
- `POST /api/tools/social-scan`
- `POST /api/tools/ecommerce-scan`
- `POST /api/tools/website-safety`
- `POST /api/tools/crypto-check`
- `POST /api/tools/social-authenticity`
- `POST /api/tools/price-check`
- `POST /api/tools/supplier-directory`
- `POST /api/tools/darkweb-check`

### Dark Web Dashboard
- `GET /api/darkweb/tips`
- `GET /api/darkweb/recent-breaches`
- `GET /api/darkweb/suspicious-forums`
- `GET /api/darkweb/stats`

### Marketability
- `GET /api/tiers` (public)
- `GET /api/usage`
- `GET /api/watchlist`
- `POST /api/watchlist`
- `PATCH /api/watchlist/{id}`
- `DELETE /api/watchlist/{id}`
- `POST /api/watchlist/{id}/check`
- `GET /api/api-keys` (Pro+)
- `POST /api/api-keys` (Pro+)
- `DELETE /api/api-keys/{id}` (Pro+)
- `POST /api/reports/scam`
- `GET /api/reports/scam/check`
- `GET /api/reports/scam/recent`
- `POST /api/feedback`
- `GET /api/threat-feed`
- `GET /api/leaderboard`
- `GET /api/scans/{id}/report` (Pro+ PDF)

## Prioritized Backlog

### P0 (Ready for Launch)
- [x] Core scanning tools (11)
- [x] Subscription tiers
- [x] Usage tracking
- [x] Watchlist monitoring
- [x] Community scam reports
- [x] Threat feed
- [x] Browser extension (Chrome)

### P1 (Next Sprint)
- [ ] Stripe integration for payments
- [ ] Safari extension build
- [ ] Email notifications for watchlist alerts
- [ ] Bulk CSV import/export
- [ ] PDF report generation (HTML implemented)

### P2 (Future)
- [ ] Team/organization workspaces
- [ ] Webhook notifications
- [ ] White-label options
- [ ] Mobile app

## Test Reports
- `/app/test_reports/iteration_1.json` - Initial build
- `/app/test_reports/iteration_2.json` - New tools
- `/app/test_reports/iteration_3.json` - Marketability features (100% pass)
