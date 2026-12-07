#!/usr/bin/env sh
set -eu

PORT="${PORT:-8000}"

# Sesuaikan port Apache secara dinamis mengikuti environment variable PORT dari Render
sed -ri "s/^Listen [0-9]+/Listen ${PORT}/g" /etc/apache2/ports.conf
sed -ri "s/<VirtualHost \*:[0-9]+>/<VirtualHost *:${PORT}>/g" /etc/apache2/sites-available/000-default.conf

# Pastikan direktori writable selalu tersedia saat container start
mkdir -p \
    /var/www/html/storage/app/private \
    /var/www/html/storage/app/public \
    /var/www/html/storage/framework/cache/data \
    /var/www/html/storage/framework/sessions \
    /var/www/html/storage/framework/views \
    /var/www/html/storage/logs \
    /var/www/html/bootstrap/cache

chown -R www-data:www-data /var/www/html/storage /var/www/html/bootstrap/cache

# Segarkan cache konfigurasi & route sesuai env runtime Render (jangan gagalkan boot bila ada var opsional kosong)
php /var/www/html/artisan config:clear --no-interaction || true
php /var/www/html/artisan route:cache --no-interaction || true
php /var/www/html/artisan view:cache --no-interaction || true

exec apache2-foreground
