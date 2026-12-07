# Billing Management System - Deployment Guide

## System Overview
- **Framework**: Next.js 16.4.6 (App Router)
- **Database**: PostgreSQL 18 (with Drizzle ORM)
- **Authentication**: JWT-based sessions (iron-session + jose)
- **Language**: JavaScript/JSX (no TypeScript)
- **Styling**: Custom CSS Modules

---

## Pre-Deployment Checklist

### 1. Database Setup
- [ ] PostgreSQL 16+ instance provisioned
- [ ] Database created: `billing_management`
- [ ] User with appropriate permissions created
- [ ] Connection string configured in `DATABASE_URL`

### 2. Environment Variables
- [ ] Copy `.env.production.example` to `.env.production`
- [ ] Generate `SESSION_SECRET`: `openssl rand -base64 32`
- [ ] Generate `SESSION_PASSWORD`: `openssl rand -base64 32`
- [ ] Set `NODE_ENV=production`
- [ ] Set `NEXT_PUBLIC_APP_URL` to your domain
- [ ] Configure `DATABASE_URL` with SSL

### 3. Secrets Management
- [ ] Never commit `.env.production` to git
- [ ] Store secrets in platform secret manager (Vercel, AWS, etc.)
- [ ] Rotate secrets periodically

---

## Deployment Options

### Option A: Vercel (Recommended)
```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel --prod
```
- Automatic HTTPS
- Edge functions for middleware
- Environment variables in dashboard
- Preview deployments for PRs

### Option B: Docker
```dockerfile
# Dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

```bash
# Build
docker build -t billing-management .

# Run
docker run -d \
  --name billing-app \
  -p 3000:3000 \
  --env-file .env.production \
  billing-management
```

### Option C: Traditional VM/VPS
```bash
# On server
git clone <repo>
cd billing-management
npm ci --only=production
npm run build
# Use PM2 or systemd for process management
pm2 start npm --name billing -- start
pm2 save
pm2 startup
```

---

## Database Migration

### Apply Migrations (Run Once)
```bash
# Using Drizzle Kit
npx drizzle-kit push

# Or manually apply migration files in order:
# 0000_*.sql → 0004_*.sql
```

### Verify Migration
```sql
-- Check tables exist
\d invoices
\d invoice_items
\d business_settings

-- Verify data integrity
SELECT count(*) FROM invoices;
SELECT count(*) FROM invoice_items;
SELECT count(*) FROM users;
```

---

## Production Security Checklist

### Authentication
- [ ] `SESSION_SECRET` ≥ 32 chars, randomly generated
- [ ] `SESSION_PASSWORD` ≥ 32 chars, randomly generated
- [ ] Secure cookies enabled (`NODE_ENV=production`)
- [ ] SameSite=Lax on session cookies
- [ ] JWT tokens signed with HS256

### Database
- [ ] SSL/TLS enabled on connection (`sslmode=require`)
- [ ] Dedicated DB user (not postgres/superuser)
- [ ] Connection pooling configured
- [ ] Regular backups scheduled

### Application
- [ ] `NODE_ENV=production`
- [ ] Error messages don't leak stack traces
- [ ] No `console.log` of sensitive data
- [ ] CSP headers configured (optional)
- [ ] Rate limiting on auth endpoints

### Network
- [ ] HTTPS enforced (TLS 1.2+)
- [ ] HSTS header enabled
- [ ] Reverse proxy (nginx) configured
- [ ] Firewall rules restrict DB access

---

## Post-Deployment Verification

### Functional Tests
- [ ] Login with admin credentials
- [ ] Create customer, product, category
- [ ] Create invoice with multiple items
- [ ] Verify GST calculations (CGST/SGST/IGST)
- [ ] Record payment against invoice
- [ ] Print invoice (auto-opens print dialog)
- [ ] Check reports dashboard
- [ ] Verify inventory stock deduction

### API Health Checks
- [ ] `GET /api/auth/me` returns user
- [ ] `GET /api/invoices` returns list
- [ ] `POST /api/invoices` creates invoice
- [ ] `GET /invoices/[id]/print` returns HTML

### Performance
- [ ] Page load < 2s
- [ ] API response < 500ms
- [ ] Database queries optimized
- [ ] Static assets cached

---

## Rollback Procedure

### Application Rollback
```bash
# Vercel
vercel rollback [deployment-url]

# Docker
docker tag billing-management:current billing-management:rollback
docker stop billing-app
docker run -d --name billing-app \
  -p 3000:3000 \
  --env-file .env.production \
  billing-management:rollback

# PM2
pm2 stop billing
# Deploy previous version
pm2 start billing
```

### Database Rollback (If Migration Failed)
```bash
# Restore from backup
pg_restore --host=localhost --port=5432 --username=postgres \
  --dbname=billing_management --clean --if-exists \
  backup_pre_phase9_20261205_232720.sql
```

---

## Monitoring & Maintenance

### Logs
- Application logs: `pm2 logs` or platform logs
- Database logs: PostgreSQL log directory
- Access logs: Reverse proxy (nginx)

### Scheduled Tasks
- [ ] Daily database backup
- [ ] Weekly log rotation
- [ ] Monthly security updates
- [ ] Quarterly secret rotation

### Health Endpoints
- `/api/auth/me` - Auth health
- Database connection pool status

---

## Support Contacts

| Component | Contact |
|-----------|---------|
| Application | Dev Team |
| Database | DBA Team |
| Infrastructure | DevOps Team |
| Security | Security Team |

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2026-12-05 | Phases 1-9 complete, production ready |