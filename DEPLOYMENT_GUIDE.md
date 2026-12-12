# راهنمای استقرار امن روی سرور واقعی (Production Deployment Guide)

این فروشگاه بر پایه **Next.js 16 (Standalone)** + **PostgreSQL** + **Prisma 7** ساخته شده و از نظر امنیت (OWASP)، سئو، عملکرد و چندفروشندگی برای انتشار رسمی آماده است.

---

## ۱. تنظیم متغیرهای محیطی (`.env`)
ابتدا یک نسخه از `.env.example` بسازید و مقادیر واقعی سرور را پر کنید:

```bash
cp .env.example .env
```

مقادیر ضروری قبل از بالا آوردن سایت:
- **`DATABASE_URL`**: رشته اتصال دیتابیس PostgreSQL واقعی سرور (ترجیحاً با کاربر اختصاصی و رمز قوی).
- **`AUTH_SECRET`**: یک کلید تصادفی حداقل ۴۸ بایتی:
  ```bash
  openssl rand -base64 48
  ```
- **`STORE_URL`**: دامنه اصلی با `https://` بدون اسلش انتهایی (مثلاً `https://hadino.ir`) — برای `sitemap.xml`، `robots.txt`، درگاه زرین‌پال و ورود با گوگل.
- **`NODE_ENV="production"`**

> **نکته امنیتی:** در حالت `NODE_ENV=production`، حالت آزمایشی OTP (نمایش کد تایید روی صفحه) به‌صورت خودکار و سخت‌گیرانه **مسدود** است. همچنین در پنل ادمین (`/admin/settings#payment`) مطمئن شوید گزینه **«اجازه پرداخت آزمایشی لوکال»** خاموش باشد.

---

## ۲. راه‌اندازی دیتابیس و بیلد نهایی

```bash
npm ci
npx prisma generate
npx prisma db push
npm run build
```

*(در صورت استفاده از حالت `output: "standalone"`، پوشه‌های `.next/static` و `public` را داخل `.next/standalone` کپی یا لینک کنید و پوشه `public/uploads` را روی Volume دائمی مانت کنید تا تصاویر آپلودی با آپدیت کد پاک نشوند.)*

---

## ۳. اجرا با PM2 و Nginx (همراه با HTTPS / Let's Encrypt)

### اجرای برنامه با PM2:
```bash
pm2 start npm --name "hadino-shop" -- start
pm2 save
pm2 startup
```

### نمونه تنظیمات Nginx (Reverse Proxy + فایل‌های آپلودی + هدر IP واقعی):
```nginx
server {
    listen 80;
    server_name your-domain.ir www.your-domain.ir;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.ir www.your-domain.ir;

    # گواهی SSL (توسط certbot --nginx ساخته می‌شود)
    ssl_certificate /etc/letsencrypt/live/your-domain.ir/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.ir/privkey.pem;

    client_max_body_size 12M;

    # سرو سریع تصاویر آپلودی با کش ۱ ساله و ایزوله‌سازی CSP
    location /uploads/ {
        alias /var/www/shop/public/uploads/;
        expires 365d;
        add_header Cache-Control "public, max-age=31536000, immutable";
        add_header X-Content-Type-Options "nosniff";
        add_header Content-Security-Policy "default-src 'none'; sandbox";
        try_files $uri =404;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

---

## ۴. چک‌لیست نهایی قبل از انتشار رسمی
- [ ] تغییر رمز عبور حساب ادمین پیش‌فرض (`admin@shop.ir`) از پنل کاربری به یک رمز قوی ۱۲+ کاراکتری.
- [ ] حذف یا ویرایش حساب‌ها و محصولات نمونه در صورت نیاز.
- [ ] وارد کردن **Merchant ID زرین‌پال** (یا اطلاعات کارت‌به‌کارت) در `/admin/settings#payment` و اطمینان از خاموش بودن `allow_test_payment` و `zarinpal_sandbox`.
- [ ] تنظیم دامنه واقعی در `/admin/settings` و تست آدرس‌های:
  - `https://your-domain.ir/api/health` (باید `{"status":"ok","database":"connected"}` برگرداند)
  - `https://your-domain.ir/robots.txt`
  - `https://your-domain.ir/sitemap.xml`
- [ ] ثبت `https://your-domain.ir/sitemap.xml` در **Google Search Console**.
- [ ] تنظیم بکاپ خودکار روزانه PostgreSQL (`pg_dump`) و پوشه `public/uploads` با Cron.
