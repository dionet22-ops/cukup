# Deploy the Cukup demo on your VPS (static files, no server process)

`cukup-demo-dist.zip` is the static **demo build** (`npm run build:demo`, verified 1 Dec: 27/27 Playwright on this build). It needs no backend, no database and no secrets. Every number comes from the engine output baked into `demo-bundle/`.

It must be served at the **root of a (sub)domain**, e.g. `https://cukup.yourdomain.id/`, because asset paths start with `/assets/...`. A sub-path like `yourdomain.id/cukup/` will not work without rebuilding.

## 1. DNS
Add an `A` record: `cukup` → your VPS IP. Wait until `ping cukup.yourdomain.id` resolves.

## 2. Upload and unzip (on the VPS)
```bash
sudo mkdir -p /var/www/cukup
# upload cukup-demo-dist.zip to the VPS first (scp, SFTP or your panel's file manager)
sudo unzip -o cukup-demo-dist.zip -d /var/www/cukup
ls /var/www/cukup        # index.html, assets/, demo-bundle/, icons/, manifest.webmanifest
```

## 3. nginx site
`/etc/nginx/sites-available/cukup`:
```nginx
server {
    listen 80;
    server_name cukup.yourdomain.id;
    root /var/www/cukup;
    index index.html;

    # React routes (/app, /app/dapur, ...) all load index.html
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Hashed JS/CSS can be cached for a long time
    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }

    # Engine output: short cache so a redeploy shows new numbers
    location /demo-bundle/ {
        add_header Cache-Control "public, max-age=300";
        try_files $uri =404;
    }

    gzip on;
    gzip_types application/json application/javascript text/css image/svg+xml application/manifest+json;
}
```
```bash
sudo ln -s /etc/nginx/sites-available/cukup /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

## 4. HTTPS
```bash
sudo certbot --nginx -d cukup.yourdomain.id
```

## 5. Check (2 minutes)
- `https://cukup.yourdomain.id/` shows the landing page.
- "Try the demo family" opens Beranda with "Hari demo: Senin, 2 November 2026".
- `https://cukup.yourdomain.id/app/dapur` loaded directly (refresh) still works: this checks the `try_files` rule.
- Dapur shows Anggaran Rp 1.300.000 and Estimasi rencana Rp 261.053.
- Tell Claude the URL; it runs the Playwright suite against the live site.

## Caddy instead of nginx (if that's what the VPS runs)
```
cukup.yourdomain.id {
    root * /var/www/cukup
    encode gzip
    try_files {path} /index.html
    file_server
}
```
