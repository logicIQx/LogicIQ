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
- Dark web intelligence dashboard (scam detection, breach monitoring, threat analysis)
- Various scanners for business/individual productivity and safety

## Architecture
- **Frontend**: React 19 + Tailwind CSS + Shadcn UI + Framer Motion + Lucide Icons
- **Backend**: FastAPI + Motor (async MongoDB)
- **Database**: MongoDB
- **AI**: GPT-5.2 via Emergent Integrations (plagiarism, crypto risk, bot detection, threat analysis)
- **Auth**: JWT (bcrypt password hashing)
- **Design**: Liquid Glass Morphism (dark void #02040A, cyan #00F0FF, violet #7000FF)
- **Extension**: Chrome Manifest V3 (side panel), Safari Web Extension

## User Personas
1. **Digital Marketer**: Validates emails, checks domains, detects fake influencer followers
2. **Content Creator**: AI plagiarism detection before publishing
3. **E-commerce Seller**: Supplier verification, price comparison, directory scanning
4. **Crypto Investor**: Wallet address verification, risk assessment
5. **Security Researcher**: Dark web monitoring, threat intelligence
6. **Online Consumer**: Website safety checks, scam detection

## Core Requirements
- [x] JWT authentication (register/login)
- [x] 11 scanning tools with real-time AI-powered results
- [x] Batch processing for domains and emails
- [x] Scan history with expandable results
- [x] Dashboard with stats and quick tool access
- [x] Dark web intelligence dashboard with tips and breach data
- [x] Browser extension (Chrome side panel)

## What's Been Implemented (Feb 2025)

### Backend Tools (11 Total)
1. **Domain Checker** (`/api/tools/domain-check`) - DNS, SSL, HTTP verification, batch up to 20
2. **Email Verifier** (`/api/tools/email-verify`) - Format, MX records, disposable detection, batch up to 50
3. **AI Plagiarism Checker** (`/api/tools/plagiarism-check`) - GPT-5.2 powered content analysis
4. **Social Media Scanner** (`/api/tools/social-scan`) - 10 platforms profile finder
5. **E-commerce Supplier Scanner** (`/api/tools/ecommerce-scan`) - Trust score, SSL, contact, payment checks
6. **Website Safety Scanner** (`/api/tools/website-safety`) - Security headers, HSTS, CSP analysis
7. **Crypto Address Checker** (`/api/tools/crypto-check`) - BTC/ETH/SOL validation, Etherscan API, AI risk
8. **Social Authenticity Checker** (`/api/tools/social-authenticity`) - Bot detection, fake follower analysis
9. **Commerce Price Checker** (`/api/tools/price-check`) - Multi-platform price scraping, AI market analysis
10. **Supplier Directory Scanner** (`/api/tools/supplier-directory`) - B2B directory verification (Alibaba, DHgate, etc.)
11. **Dark Web Intelligence** (`/api/tools/darkweb-check`) - Scam URL detection, threat analysis

### Dark Web Dashboard Sub-Endpoints
- `GET /api/darkweb/tips` - 8 security best practices
- `GET /api/darkweb/recent-breaches` - 4 major breach records
- `GET /api/darkweb/suspicious-forums` - 7 clearweb sites that should be dark
- `GET /api/darkweb/stats` - User scan stats and threat distribution

### Frontend Pages (13 Total)
1. Landing Page
2. Login / Register
3. Dashboard (11 tool cards, stats, recent activity)
4. Domain Checker
5. Email Verifier
6. Plagiarism Checker
7. Social Scanner
8. E-commerce Scanner
9. Website Safety
10. **Crypto Checker** (NEW)
11. **Social Authenticity / Bot Detector** (NEW)
12. **Price Checker** (NEW)
13. **Supplier Directory Scanner** (NEW)
14. **Dark Web Intelligence Dashboard** (NEW)
15. Scan History

### Browser Extension
- **Location**: `/app/extension/chrome/`
- **Type**: Chrome Manifest V3 with Side Panel
- **Features**: Quick scan, domain check, crypto verify, dark web scan
- **Safari**: Compatible files at `/app/extension/safari/`

### UI/UX
- Liquid Glass Morphism theme
- Organized sidebar with sections (Verification Tools, AI Analysis, Commerce & Safety, Intelligence)
- Responsive design
- Dark Web Dashboard highlighted with red accent

## Prioritized Backlog

### P0 (Next)
- Safari extension build with Xcode
- Extension store submissions (Chrome Web Store, Apple App Store)
- Rate limiting per user

### P1
- Bulk CSV import/export for batch operations
- Detailed PDF report generation per scan
- WebSocket real-time updates for long-running scans
- User settings/profile page

### P2
- Team/organization support
- Webhook notifications for batch scans
- Dark/light theme toggle
- Additional crypto chains (Polygon, Avalanche, etc.)

## Technical Notes
- All AI features use EMERGENT_LLM_KEY for GPT-5.2
- Price checker scrapes live e-commerce sites
- Crypto checker uses free Etherscan API (rate limited)
- Dark web tips/breaches/forums are curated static data
- All tool endpoints require JWT authentication

## Test Reports
- `/app/test_reports/iteration_1.json` - Initial build testing
- `/app/test_reports/iteration_2.json` - New tools testing (100% pass rate)
