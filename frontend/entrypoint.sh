#!/bin/sh
set -eu

LISTEN_PORT="${PORT:-80}"
API_UPSTREAM="${API_UPSTREAM:-}"
API_UPSTREAM="${API_UPSTREAM%/}"
RUNTIME_API_BASE_URL="${VITE_API_BASE_URL:-/api}"

DNS_RESOLVERS=$(awk '/^nameserver/ && $2 ~ /^[0-9.]+$/ {printf "%s ", $2}' /etc/resolv.conf | xargs || true)
if [ -z "$DNS_RESOLVERS" ]; then
  DNS_RESOLVERS="1.1.1.1 8.8.8.8"
fi

if [ -n "$API_UPSTREAM" ]; then
  UPSTREAM_HOST=$(printf '%s' "$API_UPSTREAM" | sed -E 's#^https?://([^/]+).*#\1#')
  RUNTIME_API_BASE_URL="/api"
  API_LOCATION_BLOCK="
    location /api/ {
        resolver ${DNS_RESOLVERS} valid=30s ipv6=off;
        set \$api_upstream \"${API_UPSTREAM}\";
        proxy_pass \$api_upstream\$request_uri;
        proxy_http_version 1.1;
        proxy_ssl_server_name on;
        proxy_set_header Host ${UPSTREAM_HOST};
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120s;
        proxy_connect_timeout 30s;
    }"
else
  API_LOCATION_BLOCK=""
fi

cat <<EOF > /usr/share/nginx/html/env-config.js
window.__ENV__ = {
  API_BASE_URL: "${RUNTIME_API_BASE_URL}"
};
EOF

cat <<EOF > /etc/nginx/conf.d/default.conf
server {
    listen ${LISTEN_PORT};
    server_name _;

    root /usr/share/nginx/html;
    index index.html;

    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml text/javascript;

    location = /healthz {
        access_log off;
        add_header Content-Type text/plain;
        return 200 "ok\n";
    }
${API_LOCATION_BLOCK}

    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
        try_files \$uri =404;
    }

    location = /env-config.js {
        expires -1;
        add_header Cache-Control "no-store, no-cache, must-revalidate";
        try_files \$uri =404;
    }

    location / {
        try_files \$uri \$uri/ /index.html;
    }
}
EOF

exec nginx -g 'daemon off;'
