# ============================================================================
# Dockerfile — Sekolah Binekas Backend (Laravel 13 + PHP 8.4 + Apache)
# Dirancang untuk Render Web Service (Root Directory: backend) & Koyeb
# ============================================================================

FROM php:8.4-apache

ENV COMPOSER_ALLOW_SUPERUSER=1

# 1. Dependensi sistem & ekstensi PHP (Supabase PostgreSQL, DomPDF, PhpSpreadsheet)
RUN apt-get update && apt-get install -y --no-install-recommends \
    git \
    unzip \
    zip \
    libpq-dev \
    libzip-dev \
    libpng-dev \
    libjpeg62-turbo-dev \
    libfreetype6-dev \
    libicu-dev \
    libonig-dev \
    libxml2-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install -j"$(nproc)" \
        pdo_pgsql \
        pgsql \
        gd \
        zip \
        intl \
        mbstring \
        xml \
        bcmath \
        opcache \
    && rm -rf /var/lib/apt/lists/*

# 2. Konfigurasi Apache agar mengarah ke /var/www/html/public dan dukung .htaccess
RUN a2enmod rewrite headers \
    && sed -ri -e 's!/var/www/html!/var/www/html/public!g' \
        /etc/apache2/sites-available/000-default.conf \
        /etc/apache2/apache2.conf \
    && sed -ri -e 's/AllowOverride None/AllowOverride All/g' \
        /etc/apache2/apache2.conf \
    && printf "ServerName localhost\n" >> /etc/apache2/apache2.conf

# 3. Pengaturan PHP produksi (memadai untuk ekspor PDF & impor Excel)
RUN { \
        echo "memory_limit=256M"; \
        echo "upload_max_filesize=20M"; \
        echo "post_max_size=25M"; \
        echo "max_execution_time=60"; \
        echo "opcache.enable=1"; \
        echo "opcache.validate_timestamps=0"; \
    } > /usr/local/etc/php/conf.d/laravel-production.ini

# 4. Pasang Composer
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

# 5. Instal dependensi PHP terlebih dahulu untuk memanfaatkan cache layer Docker
COPY composer.json composer.lock ./
RUN composer install \
    --no-dev \
    --no-interaction \
    --prefer-dist \
    --optimize-autoloader \
    --no-scripts

# 6. Salin seluruh kode aplikasi backend Laravel
COPY . .

# 7. Siapkan direktori storage, hak akses www-data, dan package discovery
RUN mkdir -p \
        storage/app/private \
        storage/app/public \
        storage/framework/cache/data \
        storage/framework/sessions \
        storage/framework/views \
        storage/logs \
        bootstrap/cache \
    && chown -R www-data:www-data storage bootstrap/cache \
    && chmod -R 775 storage bootstrap/cache \
    && APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= php artisan package:discover --ansi \
    && composer dump-autoload --optimize --no-dev --no-interaction

# 8. Entrypoint dinamis menyesuaikan $PORT dari Render/Koyeb (strip CRLF bila dari Windows)
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh \
    && chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 8000

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
