FROM node:22-alpine AS frontend-build

WORKDIR /frontend
COPY amic-frontend/package.json amic-frontend/package-lock.json ./
RUN npm ci
COPY amic-frontend/ ./
RUN npm run build

FROM python:3.12-slim AS production

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UPLOADS_DIR=/app/uploads

WORKDIR /app
COPY amic-backend/requirements.txt ./requirements.txt
RUN python -m pip install --no-cache-dir --upgrade pip \
    && python -m pip install --no-cache-dir -r requirements.txt

COPY amic-backend/app ./app
COPY amic-backend/alembic ./alembic
COPY amic-backend/alembic.ini ./alembic.ini
COPY amic-backend/scripts/create_admin.py ./scripts/create_admin.py
COPY amic-backend/scripts/bootstrap_admin_from_env.py ./scripts/bootstrap_admin_from_env.py
COPY --from=frontend-build /frontend/dist ./static
RUN mkdir -p /app/uploads/events /app/uploads/trainings /app/uploads/webinars /app/uploads/speakers

EXPOSE 10000
CMD ["/bin/sh", "-c", "alembic upgrade head && python -m scripts.bootstrap_admin_from_env && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-10000} --proxy-headers --forwarded-allow-ips='*'"]
