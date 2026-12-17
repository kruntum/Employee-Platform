# คู่มือการติดตั้งระบบ Employee Platform บน Local Server (Production)

คู่มือฉบับนี้ออกแบบสำหรับการติดตั้งและดูแลระบบ **Employee Platform (Smart Attendance + Leave Management + Flexible Multi-Session OT + Export Error Reports)** บนเครื่อง **Local Server (Linux / Ubuntu Server หรือ Windows Server)** โดยใช้ **Docker Compose** ร่วมกับ **Cloudflare Tunnel** เพื่อให้พนักงานสแกนเข้า-ออกผ่าน HTTPS (`https://hr.asiathaishippingservice.com`) ได้จากทุกสาขาโดยไม่ต้องเปิด Port Forward บน Router

---

## 1. สถาปัตยกรรม Production (Docker Compose)

```text
[โทรศัพท์พนักงาน / คอมพิวเตอร์ HR]
        │  HTTPS (hr.asiathaishippingservice.com)
        ▼
[Cloudflare Edge + Cloudflare Tunnel (cloudflared)]
        │  HTTP (localhost:80)
        ▼
[Caddy Reverse Proxy + React PWA Static Build]  (Container: caddy)
        │  /api/* -> http://api:3000
        ▼
[Bun + Hono Backend API + Better Auth + Sharp]  (Container: api)
        ├──► [PostgreSQL 17.4]  (Container: postgres — Internal Network เท่านั้น)
        └──► [MinIO Private Storage] (Container: minio — Internal Network เท่านั้น)
```

> **จุดเด่นด้านความปลอดภัย:**
> - **PostgreSQL** และ **MinIO** ไม่เปิดพอร์ตสู่ภายนอก (สื่อสารผ่าน Internal Docker Network เท่านั้น)
> - รูปภาพยืนยันเข้า-ออกและใบรับรองแพทย์จัดเก็บแบบ Private ใน MinIO และผ่านการตรวจสอบสิทธิ์จาก Backend ทุกครั้ง
> - Cookies ใช้ `HttpOnly` + `Secure` (ต้องเข้าผ่าน HTTPS เสมอ)

---

## 2. ความต้องการขั้นต่ำของเครื่อง Local Server

- **OS**: Ubuntu Server 22.04 / 24.04 LTS *(แนะนำ)* หรือ Windows Server / Windows 10-11 Pro (WSL2 + Docker Desktop)
- **CPU / RAM / Disk**: อย่างน้อย 2 vCPU, RAM 4 GB (แนะนำ 8 GB), พื้นที่ว่าง SSD 50 GB+ (เผื่อรูปหลักฐาน WebP ย้อนหลัง 1 ปีและ Backup)
- **ซอฟต์แวร์ที่ต้องติดตั้งบนเครื่อง Server**:
  1. **Git**
  2. **Docker Engine + Docker Compose v2** (`docker compose version`)
  3. **Bun >= 1.4.5** (สำหรับรันคำสั่ง `db:migrate` และ `db:seed:prod` หรือรันผ่าน Docker container ก็ได้)
  4. **Cloudflare Tunnel (`cloudflared`)** (หากเครื่องไม่มี IP จริง / ไม่เปิด Port 80-443)

### ตัวอย่างการติดตั้งบน Ubuntu Server 24.04
```bash
# 1. อัปเดตระบบและติดตั้ง Git + curl + unzip
sudo apt update && sudo apt install -y git curl unzip ca-certificates

# 2. ติดตั้ง Docker Engine + Compose plugin
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
# (Logout แล้ว Login ใหม่เพื่อให้สิทธิ์กลุ่ม docker ทำงาน)

# 3. ติดตั้ง Bun (สำหรับรัน CLI / Migration / Seed)
curl -fsSL https://bun.sh/install | bash
source ~/.bashrc
bun --version
```

---

## 3. ขั้นตอนการติดตั้งครั้งแรก (First-Time Setup)

### ขั้นตอนที่ 1: ดึงซอร์สโค้ดจาก GitHub
```bash
sudo mkdir -p /opt/employee-platform
sudo chown -R $USER:$USER /opt/employee-platform
cd /opt/employee-platform

git clone https://github.com/kruntum/Employee-Platform.git .
```

### ขั้นตอนที่ 2: สร้างไฟล์ตั้งค่า `.env` สำหรับ Production
คัดลอกจาก `.env.example` แล้วแก้ไขค่าจริงทั้งหมด (**ห้ามใช้รหัสผ่านค่าเริ่มต้นเด็ดขาด**):
```bash
cp .env.example .env
nano .env
```

ตัวอย่างค่าใน `.env` สำหรับ **Local Server + Cloudflare Tunnel**:
```env
NODE_ENV=production

# โดเมนจริงที่เชื่อมผ่าน Cloudflare Tunnel
APP_DOMAIN=hr.asiathaishippingservice.com

# สำคัญมาก: เมื่ออยู่หลัง Cloudflare Tunnel ให้ตั้งเป็น :80 และผูกเฉพาะ localhost (127.0.0.1)
# (Cloudflare จะจัดการ HTTPS ให้เอง ส่วน Caddy รอรับเฉพาะจาก cloudflared ในเครื่อง ป้องกันคนในวง LAN ยิงข้าม Cloudflare)
# หากเซิร์ฟเวอร์มี Public IP และเปิด Port 80/443 ตรง ให้ตั้ง CADDY_BIND_HOST=0.0.0.0 และลบ CADDY_SITE_ADDRESS ออก
CADDY_BIND_HOST=127.0.0.1
CADDY_SITE_ADDRESS=:80
CADDY_EMAIL=admin@asiathaishippingservice.com

# Better Auth Secret (สร้างด้วยคำสั่ง: openssl rand -base64 32)
BETTER_AUTH_SECRET=ใส่คีย์สุ่มยาวอย่างน้อย32ตัวอักษรที่นี่

# PostgreSQL (ตั้งรหัสผ่านให้แข็งแรง)
POSTGRES_DB=employee_platform
POSTGRES_USER=emp_prod_user
POSTGRES_PASSWORD=ตั้งรหัสผ่านฐานข้อมูลที่ปลอดภัย

# MinIO Private Object Storage (ห้ามใช้ค่า dev เด็ดขาด)
MINIO_ROOT_USER=emp_minio_prod
MINIO_ROOT_PASSWORD=ตั้งรหัสผ่านMinIOอย่างน้อย12ตัวอักษร
MINIO_REGION=ap-southeast-1
MINIO_BUCKET=employee-private

# Session Policy (30 วัน) & อายุเก็บรูปหลักฐาน (1 ปี = 365 วัน)
SESSION_EXPIRES_IN_SECONDS=2592000
SESSION_UPDATE_AGE_SECONDS=86400
ATTENDANCE_RETENTION_DAYS=365
```

> **เคล็ดลับสร้างรหัสผ่าน/คีย์สุ่มปลอดภัยบน Linux:**
> ```bash
> openssl rand -base64 32
> ```

### ขั้นตอนที่ 3: คัดลอกไฟล์ข้อมูล Production Seed (`prod-snapshot.json`)
เนื่องจาก `drizzle/seed/prod-snapshot.json` ถูกป้องกันไม่ให้ขึ้น GitHub (`.gitignore`) ให้คัดลอกไฟล์จากเครื่อง Dev ไปวางบน Server แบบปลอดภัยด้วย SCP/SFTP:
```bash
# รันจากเครื่อง Dev (Windows PowerShell)
scp d:\work\employee-platform\drizzle\seed\prod-snapshot.json user@<SERVER_IP>:/opt/employee-platform/drizzle/seed/prod-snapshot.json
```

### ขั้นตอนที่ 4: Build และสตาร์ท Production Containers
```bash
cd /opt/employee-platform
docker compose -f compose.yaml -f compose.prod.yaml up -d --build
```

ตรวจสอบสถานะ Container ทุกตัวต้องเป็น `Up (healthy)`:
```bash
docker compose -f compose.yaml -f compose.prod.yaml ps
```

### ขั้นตอนที่ 5: รัน Database Migration และโหลดข้อมูล Production Seed
เนื่องจาก PostgreSQL อยู่ใน Internal Docker Network เราสามารถรัน Migration และ Seed ผ่าน Container `api` (หรือรันชั่วคราวผ่าน `docker compose run`) ได้อย่างปลอดภัยโดยไม่ต้องเปิดพอร์ต DB ออกภายนอก:

```bash
# 1. รัน Migration สร้างตารางทั้งหมด (0000 - 0006)
docker compose -f compose.yaml -f compose.prod.yaml run --rm \
  -v $(pwd)/drizzle:/app/drizzle \
  -v $(pwd)/drizzle.config.ts:/app/drizzle.config.ts \
  api bunx drizzle-kit migrate --config=drizzle.config.ts

# 2. โหลดข้อมูล Production Seed (พนักงาน, บัญชี, พิกัด 4 สาขา, สิทธิ์ RBAC, โควตาวันลา, export_jobs 8,005 รายการ)
docker compose -f compose.yaml -f compose.prod.yaml run --rm \
  -v $(pwd)/drizzle:/app/drizzle \
  api bun run drizzle/seed/prod-seed.ts
```

> **ตรวจสอบหลัง Seed เสร็จ:** เมื่อเสร็จสิ้นแล้ว แนะนำให้ลบหรือย้ายไฟล์ `drizzle/seed/prod-snapshot.json` ไปเก็บในที่ปลอดภัยแยกต่างหาก (หรือตั้งสิทธิ์ `chmod 600 drizzle/seed/prod-snapshot.json`)

---

## 4. การตั้งค่า Cloudflare Tunnel (`cloudflared`)

1. เข้า **Cloudflare Zero Trust Dashboard** → **Networks → Tunnels** → เลือก Tunnel ของบริษัท (หรือสร้างใหม่)
2. ไปที่แท็บ **Public Hostname** → กด **Add a public hostname**:
   - **Subdomain**: `hr`
   - **Domain**: `asiathaishippingservice.com`
   - **Type**: `HTTP`
   - **URL**: `localhost:80` *(ชี้ไปที่ Caddy Container พอร์ต 80)*
3. กด **Save hostname**
4. ตรวจสอบการเชื่อมต่อ:
   - เปิดเบราว์เซอร์ไปที่ `https://hr.asiathaishippingservice.com/api/health`
   - ต้องได้ JSON ตอบกลับ `{"success":true,"data":{"status":"ok",...}}`
5. **ตั้งค่าความปลอดภัยแนะนำใน Cloudflare Dashboard (ฟรี — ป้องกันบอทสุ่มรหัสผ่าน):**
   - **WAF Geo-Block เฉพาะประเทศไทย:** ไปที่ **Security → WAF → Custom rules → Create rule**
     - Field: `Country` | Operator: `does not equal` | Value: `Thailand` → Action: **`Block`**
   - **Rate Limiting:** ไปที่ **Security → WAF → Rate limiting rules** ตั้งจำกัดการเรียก `/api/auth/sign-in/` (ควบคู่กับ Rate Limit ใน Backend ที่จำกัด 10 ครั้ง/นาทีต่อ IP จริง `CF-Connecting-IP`)
   - **SSL/TLS Mode:** ตั้งเป็น `Full` หรือ `Flexible` (ตามการชี้ Tunnel ไป `http://localhost:80`) และเปิด **Always Use HTTPS**

---

## 5. รายการตรวจสอบก่อนเปิดใช้งานจริง (Go-Live Checklist)

- [ ] เปิด `https://hr.asiathaishippingservice.com` บนคอมพิวเตอร์ → ล็อกอินด้วยบัญชี `ADMIN` / `MANAGER` ได้ปกติ
- [ ] รีเฟรชหน้าเว็บ (F5) → เซสชันไม่หลุด (Cookie `HttpOnly` + `Secure` ทำงานปกติ)
- [ ] เปิดบน **iPhone (Safari)** และ **Android (Chrome)** → ทดสอบติดตั้ง PWA (Add to Home Screen) → ปิดแอปแล้วเปิดใหม่ต้องเข้าหน้า **ลงเวลา (`/m/attendance`)** ทันที
- [ ] ทดสอบสแกนเข้างานจริงในพื้นที่สำนักงาน → ตรวจจับสาขาอัตโนมัติ + บันทึกรูป WebP ลง MinIO + HR เปิดดูรูปได้ในหน้าประวัติลงเวลา
- [ ] ตรวจสอบโหมดพนักงานในหน้า **พนักงาน** ว่าทีมหน้างาน/Shipping ถูกตั้งค่าเป็น `FLEXIBLE (ยืดหยุ่น/หลายรอบ)` ตามต้องการ
- [ ] เปลี่ยนรหัสผ่านบัญชีทดสอบ (`admin`, `moss` ฯลฯ) ให้เป็นรหัสผ่านจริงที่ปลอดภัย

---

## 6. การอัปเดตเวอร์ชันใหม่ (Updating Production)

เมื่อมีการ push โค้ดเวอร์ชันใหม่ขึ้น GitHub ให้รันคำสั่งนี้บนเครื่อง Local Server:
```bash
cd /opt/employee-platform

# 1. Backup ฐานข้อมูลก่อนอัปเดตทุกครั้ง
mkdir -p backups
docker compose -f compose.yaml -f compose.prod.yaml exec -T postgres \
  sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' \
  > backups/pre_update_$(date +%Y%m%d_%H%M%S).dump

# 2. ดึงโค้ดล่าสุด
git pull origin main

# 3. Build และรีสตาร์ทเฉพาะ Container ที่เปลี่ยน
docker compose -f compose.yaml -f compose.prod.yaml up -d --build

# 4. รัน Migration เผื่อมีตาราง/คอลัมน์ใหม่ (ปลอดภัย รันซ้ำได้)
docker compose -f compose.yaml -f compose.prod.yaml run --rm \
  -v $(pwd)/drizzle:/app/drizzle \
  -v $(pwd)/drizzle.config.ts:/app/drizzle.config.ts \
  api bunx drizzle-kit migrate --config=drizzle.config.ts
```

---

## 7. การสำรองข้อมูลและกู้คืน (Backup & Restore)

### สำรองฐานข้อมูล PostgreSQL (แนะนำตั้ง Cron ทุกวันเวลา 02:00 น.)
```bash
mkdir -p /opt/employee-platform/backups
docker compose -f compose.yaml -f compose.prod.yaml exec -T postgres \
  sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' \
  > /opt/employee-platform/backups/db_$(date +%Y%m%d).dump
```

### สำรองไฟล์รูปหลักฐานใน MinIO
ใช้สคริปต์ที่มีอยู่แล้วในโปรเจกต์ `scripts/minio-backup.sh` หรือคัดลอก Volume `minio_data` ควบคู่กับไฟล์ `.dump` ของ PostgreSQL

### การกู้คืนฐานข้อมูล (Restore)
```bash
cat /opt/employee-platform/backups/db_YYYYMMDD.dump | \
  docker compose -f compose.yaml -f compose.prod.yaml exec -T postgres \
  sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists'
```

---

## 8. การดู Log และแก้ปัญหาเบื้องต้น (Troubleshooting)

```bash
# ดู Log ของ Backend API แบบเรียลไทม์
docker compose -f compose.yaml -f compose.prod.yaml logs -f api

# ดู Log ของ Caddy Reverse Proxy
docker compose -f compose.yaml -f compose.prod.yaml logs -f caddy

# รีสตาร์ทเฉพาะ API
docker compose -f compose.yaml -f compose.prod.yaml restart api
```

- **อาการ Login แล้วเด้งกลับหน้า Login (401):** ตรวจสอบ `APP_DOMAIN` ใน `.env` ต้องตรงกับโดเมนที่เปิดจริง (`hr.asiathaishippingservice.com`) และต้องเข้าผ่าน `https://` เท่านั้น
- **อาการกล้อง/GPS ไม่ทำงานบนมือถือ:** ตรวจสอบว่าเปิดผ่าน `https://` และไม่ได้เปิดผ่านแอป LINE/WeChat/Facebook (ให้กดเปิดใน Chrome หรือ Safari)
- **อาการ Caddy รีสตาร์ทวนเรื่อง SSL:** ตรวจสอบว่าได้ตั้ง `CADDY_SITE_ADDRESS=:80` ใน `.env` แล้ว (กรณีใช้ Cloudflare Tunnel)
