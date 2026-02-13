# Logic.IQ - Product Requirements Document

## Original Problem Statement
Build a browser extension / multi-tool platform called Logic.IQ for domain and email verification (batch + single), AI plagiarism checker, social media profile scanning, e-commerce supplier scanning, and website safety scanning.

## Architecture
- **Frontend**: React 19 + Tailwind CSS + Shadcn UI + Framer Motion
- **Backend**: FastAPI + Motor (async MongoDB)
- **Database**: MongoDB
- **AI**: GPT-5.2 via Emergent Integrations (plagiarism detection)
- **Auth**: JWT (bcrypt password hashing)
- **Design**: Liquid Glass Morphism (dark void #02040A, cyan #00F0FF, violet #7000FF)

## User Personas
1. **Digital Marketer**: Validates emails before campaigns, checks domain health
2. **Content Creator**: Detects AI/plagiarized content before publishing
3. **E-commerce Seller**: Verifies supplier legitimacy before purchasing
4. **Business Professional**: Scans social profiles for due diligence
5. **Online Shopper**: Checks website safety before entering payment info

## Core Requirements
- JWT authentication (register/login)
- 6 scanning tools with real-time results
- Batch processing for domains and emails
- Scan history with expandable results
- Dashboard with stats and quick tool access

## What's Been Implemented (Feb 2026)
- [x] Full JWT auth (register, login, profile)
- [x] Domain Checker (DNS, SSL, HTTP verification, batch up to 20)
- [x] Email Verifier (format, MX records, disposable detection, batch up to 50)
- [x] AI Plagiarism Checker (GPT-5.2 powered analysis)
- [x] Social Media Scanner (10 platforms: X, Instagram, GitHub, LinkedIn, TikTok, YouTube, Reddit, Pinterest, Facebook, Twitch)
- [x] E-commerce Supplier Scanner (trust score with SSL, contact, payment, return policy checks)
- [x] Website Safety Scanner (SSL, HSTS, CSP, X-Frame-Options, threat detection)
- [x] Dashboard with stats and quick launch grid
- [x] Scan History with filters and expandable results
- [x] Liquid Glass Morphism UI (dark theme, animated blobs, glass cards)
- [x] Responsive sidebar navigation

## Prioritized Backlog
### P0 (Next)
- Browser extension packaging (Chrome manifest v3, Safari Web Extension)
- WHOIS lookup integration for domain checker

### P1
- Password strength analyzer tool
- Bulk CSV import/export for batch operations
- Detailed PDF report generation per scan

### P2
- User settings/profile page
- Dark/light theme toggle
- Rate limiting per user
- Team/organization support
- Webhook notifications for batch scans
- Price comparison tool for e-commerce
