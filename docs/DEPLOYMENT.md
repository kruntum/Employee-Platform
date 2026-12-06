# Production Deployment & Operations Runbook

## 1. Server Prerequisites
- Linux server (Ubuntu 22.04/24.04 LTS or Debian 12 recommended) with >= 2 vCPU, 2 GB RAM, 20 GB disk
- Docker Engine (`>= 24`) & Docker Compose Plugin (`>= v2.20`)
- Domain name with DNS `A` record pointing to the server's public IP
- Ports `80/tcp` and `443/tcp` open for Caddy Automatic HTTPS (PostgreSQL port `5432` MUST remain closed to the internet)

## 2. Initial Configuration

1. Clone the repository on the server:
   ```bash
   git clone <repo-url> /opt/employee-platform
   cd /opt/employee-platform
   ```

2. Create `.env` from `.env.example`:
   ```bash
   cp .env.example .env
   chmod 600 .env
   ```

3. Edit `.env` with production values:
   ```env
   NODE_ENV=production
   APP_DOMAIN=employees.yourcompany.com
   CADDY_EMAIL=it-admin@yourcompany.com

   # Generate with: openssl rand -base64 32
   BETTER_AUTH_SECRET=<strong-random-32+-chars>

   POSTGRES_DB=employee_platform
   POSTGRES_USER=emp_user
   POSTGRES_PASSWORD=<strong-random-db-password>

   # Used only once for initial bootstrap
   INITIAL_ADMIN_USERNAME=admin
   INITIAL_ADMIN_PASSWORD=<strong-initial-admin-password>
   INITIAL_ADMIN_EMAIL=admin@yourcompany.com
   INITIAL_ADMIN_NAME=System Administrator
   ```

## 3. Build & Launch Production Stack

```bash
# Build non-root API image and Caddy + Static Frontend image
docker compose -f compose.yaml -f compose.prod.yaml build

# Start PostgreSQL first and wait until healthy
docker compose -f compose.yaml -f compose.prod.yaml up -d --wait postgres
```

## 4. Run Database Migrations, Seed & Bootstrap Admin

Run one-off initialization inside the internal Docker network (without exposing Postgres to the host):

```bash
# Apply Drizzle SQL migrations
docker compose -f compose.yaml -f compose.prod.yaml run --rm --no-deps \
  -e DATABASE_URL="postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}" \
  api sh -c "bun run db:migrate && bun run db:seed && bun run db:bootstrap-admin"
```

*(Alternatively, if running from a bastion/CI container on the same network, execute `bun run db:migrate`, `bun run db:seed`, and `bun run db:bootstrap-admin`.)*

Start the full production stack:

```bash
docker compose -f compose.yaml -f compose.prod.yaml up -d
```

Verify health:
```bash
curl -fsS https://employees.yourcompany.com/api/health
```

After verifying admin login, remove `INITIAL_ADMIN_PASSWORD` from `.env`.

## 5. Routine Backup & Restore

### Automated Daily Backup (Cron)
```bash
# Run daily at 02:00 AM
0 2 * * * cd /opt/employee-platform && ./scripts/db-backup.sh >> /var/log/emp-backup.log 2>&1
```

### Restore from Backup
```bash
# Stop API briefly to avoid concurrent writes
docker compose -f compose.yaml -f compose.prod.yaml stop api

# Restore compressed dump
./scripts/db-restore.sh ./backups/employee_platform_YYYYMMDD_HHMMSS.dump

# Restart API
docker compose -f compose.yaml -f compose.prod.yaml start api
```

## 6. Upgrading the Application

```bash
cd /opt/employee-platform
./scripts/db-backup.sh
git pull origin main
docker compose -f compose.yaml -f compose.prod.yaml build
# Run any new Drizzle migrations before restarting API
docker compose -f compose.yaml -f compose.prod.yaml up -d
```
