# syntax=docker/dockerfile:1

# Development image for the backend. Source code is bind-mounted by compose.yaml.
FROM python:3.13-slim AS backend-dev
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1
# rasterio wheels bundle GDAL but need libexpat from the OS.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libexpat1 \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app/backend
COPY backend/requirements.txt backend/requirements-dev.txt ./
RUN pip install -r requirements-dev.txt
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]

# Development image for the frontend (Vite dev server). Source code is bind-mounted by compose.yaml;
# node_modules stays in the image so it never mixes with a Windows or WSL install on the host.
FROM node:26-alpine AS frontend-dev
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

# Demo, stage 1: build the frontend. The basemap style is fixed at build time (VITE_BASEMAP_STYLE_URL); empty = OpenFreeMap Positron.
FROM frontend-dev AS frontend-build
ARG VITE_BASEMAP_STYLE_URL=
ENV VITE_BASEMAP_STYLE_URL=$VITE_BASEMAP_STYLE_URL
COPY frontend/ ./
RUN npm run build

# Demo, stage 2: one image where FastAPI serves both the API and the built frontend.
FROM python:3.13-slim AS demo
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    STORAGE_DIR=/app/storage \
    FRONTEND_DIST_DIR=/app/frontend/dist
RUN apt-get update \
    && apt-get install -y --no-install-recommends libexpat1 \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app/backend
COPY backend/requirements.txt ./
RUN pip install -r requirements.txt
COPY backend/app ./app
COPY --from=frontend-build /app/frontend/dist /app/frontend/dist
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=3)"]
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
