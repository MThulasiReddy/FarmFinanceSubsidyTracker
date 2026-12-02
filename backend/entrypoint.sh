#!/bin/sh
set -eu

echo "Applying database migrations..."
python manage.py migrate --noinput

if [ "${RUN_DEMO_SEED:-false}" = "true" ]; then
  echo "Seeding development demo data..."
  python manage.py seed_demo_data
fi

echo "Starting Gunicorn on port ${PORT:-8000}..."
exec gunicorn config.wsgi:application \
  --bind "0.0.0.0:${PORT:-8000}" \
  --workers "${WEB_CONCURRENCY:-2}" \
  --threads 2 \
  --timeout 120 \
  --access-logfile - \
  --error-logfile -
