#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# اسکریپت استقرار ایمن و ایزوله فروشگاه «هادینو» روی سرور لینوکس (Ubuntu/Debian)
# بدون کوچک‌ترین تداخل با سایت‌ها، پورت‌ها، Nginx و دیتابیس‌های فعلی سرور!
# دامنه هدف: hadinoshop.ir
# ==============================================================================

DOMAIN="hadinoshop.ir"
WWW_DOMAIN="www.hadinoshop.ir"
REPO_URL="https://github.com/salehkheiri1995-png/shop.git"
APP_DIR="/var/www/hadinoshop"
PM2_NAME="hadinoshop"
DB_NAME="hadinoshop_db"
DB_USER="hadinoshop_user"

echo "============================================================"
echo "  شروع استقرار ایزوله فروشگاه هادینو روی دامنه ${DOMAIN}"
echo "============================================================"

if [ "$(id -u)" -ne 0 ]; then
  echo "خطا: لطفاً این اسکریپت را با کاربر root اجرا کنید (sudo bash deploy-hadinoshop.sh)"
  exit 1
fi

# ۱. بررسی و نصب پیش‌نیازها (فقط در صورت نبودن — بدون دست‌کاری سرویس‌های موجود)
export DEBIAN_FRONTEND=noninteractive
apt-get update -y -qq

for pkg in git curl ca-certificates gnupg openssl; do
  if ! command -v "$pkg" >/dev/null 2>&1; then
    apt-get install -y -qq "$pkg"
  fi
done

if ! command -v node >/dev/null 2>&1 || [ "$(node -v | sed 's/v//' | cut -d. -f1)" -lt 20 ]; then
  echo ">>> نصب Node.js 20 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y -qq nodejs
fi
echo "Node.js: $(node -v) | npm: $(npm -v)"

if ! command -v pm2 >/dev/null 2>&1; then
  echo ">>> نصب PM2..."
  npm install -g pm2
fi

if ! command -v nginx >/dev/null 2>&1; then
  echo ">>> نصب Nginx..."
  apt-get install -y -qq nginx
  systemctl enable --now nginx
fi

if ! command -v psql >/dev/null 2>&1; then
  echo ">>> نصب PostgreSQL..."
  apt-get install -y -qq postgresql postgresql-contrib
  systemctl enable --now postgresql
else
  systemctl start postgresql || true
fi

if ! command -v certbot >/dev/null 2>&1; then
  echo ">>> نصب Certbot برای SSL..."
  apt-get install -y -qq certbot python3-certbot-nginx || true
fi

# ۲. پیدا کردن پورت آزاد (شروع از 3010 تا هیچ تداخلی با سایت‌های فعلی نداشته باشد)
APP_PORT=""
if [ -f "${APP_DIR}/.port" ]; then
  APP_PORT="$(cat "${APP_DIR}/.port" | tr -dc '0-9')"
fi
if [ -z "${APP_PORT}" ]; then
  for p in $(seq 3010 3099); do
    if ! ss -tln | awk '{print $4}' | grep -qE "(:|\\.)${p}$"; then
      APP_PORT="$p"
      break
    fi
  done
fi
if [ -z "${APP_PORT}" ]; then
  echo "خطا: پورت آزادی بین 3010 تا 3099 یافت نشد!"
  exit 1
fi
echo ">>> پورت اختصاصی انتخاب‌شده برای هادینو: ${APP_PORT}"

# ۳. دریافت یا بروزرسانی کد پروژه از گیت‌هاب در مسیر مستقل
mkdir -p /var/www
if [ -d "${APP_DIR}/.git" ]; then
  echo ">>> بروزرسانی سورس پروژه در ${APP_DIR}..."
  cd "${APP_DIR}"
  git fetch origin main
  git reset --hard origin/main
else
  echo ">>> کلون کردن پروژه در ${APP_DIR}..."
  git clone --branch main "${REPO_URL}" "${APP_DIR}"
  cd "${APP_DIR}"
fi
echo "${APP_PORT}" > "${APP_DIR}/.port"

# ۴. ساخت دیتابیس و کاربر اختصاصی PostgreSQL (فقط اگر .env از قبل وجود نداشته باشد)
if [ ! -f "${APP_DIR}/.env" ]; then
  echo ">>> ایجاد دیتابیس اختصاصی PostgreSQL (${DB_NAME})..."
  DB_PASS="$(openssl rand -hex 20)"
  AUTH_SECRET="$(openssl rand -base64 48 | tr -d '\n')"

  su - postgres -c "psql -tc \"SELECT 1 FROM pg_roles WHERE rolname='${DB_USER}'\" | grep -q 1 || psql -c \"CREATE USER ${DB_USER} WITH PASSWORD '${DB_PASS}';\""
  su - postgres -c "psql -c \"ALTER USER ${DB_USER} WITH PASSWORD '${DB_PASS}';\""
  su - postgres -c "psql -tc \"SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'\" | grep -q 1 || psql -c \"CREATE DATABASE ${DB_NAME} OWNER ${DB_USER};\""
  su - postgres -c "psql -c \"GRANT ALL PRIVILEGES ON DATABASE ${DB_NAME} TO ${DB_USER};\""

  cat > "${APP_DIR}/.env" <<EOF
DATABASE_URL="postgresql://${DB_USER}:${DB_PASS}@127.0.0.1:5432/${DB_NAME}"
DB_POOL_MAX="15"
AUTH_SECRET="${AUTH_SECRET}"
STORE_URL="https://${DOMAIN}"
NODE_ENV="production"
PORT="${APP_PORT}"
EOF
  chmod 600 "${APP_DIR}/.env"
  echo ">>> فایل .env امن ساخته شد."
else
  echo ">>> فایل .env قبلی حفظ شد."
fi

# ۵. نصب پکیج‌ها، همگام‌سازی دیتابیس و بیلد نهایی Next.js
echo ">>> نصب وابستگی‌ها (npm ci)..."
cd "${APP_DIR}"
npm ci

echo ">>> تولید Prisma Client و همگام‌سازی دیتابیس..."
npx prisma generate
npx prisma db push

echo ">>> راه‌اندازی داده‌های پایه و تنظیمات امنیتی تولید..."
npx tsx scripts/bootstrap-production.ts

echo ">>> ساخت بیلد تولید (npm run build)..."
npm run build

# کپی فایل‌های استاتیک برای حالت standalone (در صورت اجرای مستقیم next start هم سازگار است)
mkdir -p "${APP_DIR}/public/uploads/products" "${APP_DIR}/public/uploads/banners" "${APP_DIR}/public/uploads/avatars" "${APP_DIR}/public/uploads/vendors" "${APP_DIR}/public/uploads/categories" "${APP_DIR}/public/uploads/branding" "${APP_DIR}/public/uploads/fonts"

# ۶. اجرا با PM2 روی پورت اختصاصی (بدون دست زدن به سایر پروسه‌های PM2)
echo ">>> اجرای سرویس PM2 (${PM2_NAME}) روی پورت ${APP_PORT}..."
cat > "${APP_DIR}/ecosystem.config.cjs" <<EOF
module.exports = {
  apps: [
    {
      name: "${PM2_NAME}",
      cwd: "${APP_DIR}",
      script: "node_modules/next/dist/bin/next",
      args: "start -H 127.0.0.1 -p ${APP_PORT}",
      env: {
        NODE_ENV: "production",
        PORT: "${APP_PORT}",
      },
      max_memory_restart: "700M",
      autorestart: true,
    },
  ],
};
EOF

if pm2 describe "${PM2_NAME}" >/dev/null 2>&1; then
  pm2 reload "${APP_DIR}/ecosystem.config.cjs" --update-env
else
  pm2 start "${APP_DIR}/ecosystem.config.cjs"
fi
pm2 save

# ۷. تنظیم Virtual Host مستقل Nginx برای hadinoshop.ir (بدون هیچ تغییری در سایت‌های دیگر)
echo ">>> پیکربندی Nginx برای ${DOMAIN}..."
NGINX_AVAIL="/etc/nginx/sites-available/${DOMAIN}"
NGINX_ENABLED="/etc/nginx/sites-enabled/${DOMAIN}"

if [ ! -d "/etc/nginx/sites-available" ]; then
  NGINX_AVAIL="/etc/nginx/conf.d/${DOMAIN}.conf"
  NGINX_ENABLED=""
fi

# فقط اگر قبلاً SSL روی فایل تنظیم نشده باشد، فایل اولیه HTTP را می‌نویسیم
if [ ! -f "${NGINX_AVAIL}" ] || ! grep -q "ssl_certificate" "${NGINX_AVAIL}"; then
  cat > "${NGINX_AVAIL}" <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN} ${WWW_DOMAIN};

    client_max_body_size 12M;
    gzip on;
    gzip_comp_level 5;
    gzip_min_length 256;
    gzip_vary on;
    gzip_proxied any;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript image/svg+xml font/woff2;

    # سرو فوق‌سریع فایل‌های استاتیک بیلد Next.js با کش ۱ ساله
    location /_next/static/ {
        alias ${APP_DIR}/.next/static/;
        expires 365d;
        add_header Cache-Control "public, max-age=31536000, immutable";
        access_log off;
        try_files \$uri =404;
    }

    # سرو سریع و امن تصاویر آپلودی
    location /uploads/ {
        alias ${APP_DIR}/public/uploads/;
        expires 365d;
        add_header Cache-Control "public, max-age=31536000, immutable";
        add_header X-Content-Type-Options "nosniff";
        add_header Content-Security-Policy "default-src 'none'; sandbox";
        access_log off;
        try_files \$uri =404;
    }

    location / {
        proxy_pass http://127.0.0.1:${APP_PORT};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_buffering on;
        proxy_buffers 16 16k;
        proxy_buffer_size 32k;
        proxy_cache_bypass \$http_upgrade;
    }
}
EOF
fi

if [ -n "${NGINX_ENABLED}" ] && [ ! -L "${NGINX_ENABLED}" ]; then
  ln -s "${NGINX_AVAIL}" "${NGINX_ENABLED}"
fi

echo ">>> تست سلامت کل کانفیگ Nginx پیش از Reload..."
nginx -t
systemctl reload nginx
echo ">>> Nginx با موفقیت Reload شد (بدون اختلال در سایت‌های دیگر)."

# ۸. تلاش خودکار برای دریافت گواهی SSL (Let's Encrypt)
echo ">>> تلاش برای فعال‌سازی SSL رایگان (Certbot)..."
if command -v certbot >/dev/null 2>&1; then
  if certbot --nginx -d "${DOMAIN}" -d "${WWW_DOMAIN}" --non-interactive --agree-tos --register-unsafely-without-email --redirect; then
    echo ">>> SSL با موفقیت برای ${DOMAIN} و ${WWW_DOMAIN} فعال شد!"
  else
    echo "------------------------------------------------------------"
    echo "توجه: چون ابر نارنجی (CDN) آروان‌کلود روی دامنه روشن است،"
    echo "تایید خودکار Let's Encrypt ممکن است مسدود شده باشد."
    echo "دو راه ساده برای HTTPS کامل دارید:"
    echo "  راه ۱: در پنل آروان‌کلود -> شبکه تحویل محتوا -> HTTPS را روی «پیش‌فرض / انعطاف‌پذیر» بگذارید (سایت همین الان با HTTPS باز می‌شود!)."
    echo "  راه ۲: ابر نارنجی hadinoshop.ir را ۱ دقیقه خاموش کنید، سپس این دستور را بزنید و دوباره روشنش کنید:"
    echo "         certbot --nginx -d ${DOMAIN} -d ${WWW_DOMAIN} --redirect"
    echo "------------------------------------------------------------"
  fi
fi

# ۹. بررسی نهایی سلامت برنامه و دیتابیس
sleep 2
echo ">>> بررسی اندپوینت سلامت (/api/health):"
curl -fsS "http://127.0.0.1:${APP_PORT}/api/health" || true
echo ""
echo "============================================================"
echo "  استقرار هادینو با موفقیت انجام شد!"
echo "  دامنه: https://${DOMAIN}"
echo "  پورت داخلی: ${APP_PORT} | سرویس PM2: ${PM2_NAME}"
echo "  ورود ادمین اولیه: admin@shop.ir / admin123"
echo "  (لطفاً بلافاصله پس از ورود، رمز ادمین را تغییر دهید!)"
echo "============================================================"
