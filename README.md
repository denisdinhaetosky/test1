# Raster Viewer MVP

Ứng dụng web để upload, xem trước và xem chi tiết tile của file TIFF/GeoTIFF. Yêu cầu: [specs/raster-viewer-spec.md](specs/raster-viewer-spec.md). API: [docs/api-contract.md](docs/api-contract.md).

> README đầy đủ sẽ được hoàn thiện ở task INT-01.

## Chạy development

Yêu cầu: Docker Desktop đang chạy, Node.js (LTS).

```bash
# Backend (FastAPI trong Docker, tự reload khi sửa code) → http://localhost:8000
docker compose up backend

# Frontend (Vite trên máy host, proxy /api sang backend) → http://localhost:5173
cd frontend
npm install
npm run dev
```

## Chạy test

```bash
docker compose run --rm backend pytest -q
```

## File raster mẫu

Sinh file TIFF/GeoTIFF tổng hợp (RGB, GeoTIFF có overview, uint16 có NoData, file khoảng 100 MB, file hỏng) vào `storage/samples/`:

```bash
docker compose run --rm backend python scripts/make_samples.py
```
