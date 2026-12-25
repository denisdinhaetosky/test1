# SH-01: Repo, khung dự án, Docker dev, API contract

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Setup |
| Ước lượng | 30m |
| Phụ thuộc | — |
| Spec | §2, §5, §8 |

## Mô tả

As a developer, I want a runnable project skeleton with a Docker-based backend and a written API contract, so that BE and FE can be built against one agreed interface.

## Phạm vi

**Làm:**
- `git init`, `.gitignore`, `.gitattributes`, `.dockerignore`.
- Khung backend: FastAPI app với `GET /api/health` → `{"status": "ok"}`.
- `requirements.txt`, `requirements-dev.txt`.
- `Dockerfile` (stage `backend-dev`) + `compose.yaml` cho dev.
- Khung frontend: Vue 3 + Vite + TypeScript. Chỉ cần scaffold chạy được; router và API client làm ở FE-01.
- `docs/api-contract.md` theo nội dung mục "API contract" bên dưới.

**Không làm:**
- Stage build demo (multi-stage đầy đủ) → INT-01.
- Logic raster, storage → BE-01 trở đi.
- README đầy đủ → INT-01. Chỉ cần README ngắn ghi lệnh chạy dev.

## Yêu cầu kỹ thuật

Cấu trúc dự kiến:

```text
.
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   └── main.py
│   ├── tests/
│   ├── requirements.txt       # fastapi, uvicorn[standard], rasterio, numpy, pillow, python-multipart
│   └── requirements-dev.txt   # -r requirements.txt, pytest, httpx
├── frontend/                  # npm create vite (vue-ts)
├── docs/api-contract.md
├── storage/                   # gitignored, mount vào container
├── Dockerfile
├── compose.yaml
├── .dockerignore
├── .gitattributes             # * text=auto eol=lf; *.tif binary; *.png binary
└── .gitignore                 # storage/, node_modules/, dist/, __pycache__/, .venv/
```

- `Dockerfile` stage `backend-dev`: `FROM python:3.13-slim`, cài `requirements-dev.txt`, `WORKDIR /app/backend`.
- `compose.yaml` service `backend`:
  - `build.target: backend-dev`
  - `ports: "8000:8000"`
  - volumes: `./backend:/app/backend`, `./storage:/app/storage`
  - env: `STORAGE_DIR=/app/storage`, `WATCHFILES_FORCE_POLLING=true`
  - command: `uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload`
- Ghim version chính (minor) trong `requirements.txt`.
- Frontend `vite.config.ts`: proxy `/api` → `http://localhost:8000`.

### API contract (nội dung cho `docs/api-contract.md`)

Base prefix `/api`. JSON dùng camelCase.

| Method | Endpoint | Thành công | Lỗi có thể có |
|---|---|---|---|
| GET | `/api/health` | 200 `{"status":"ok"}` | — |
| POST | `/api/rasters` (multipart, field `file`) | 201 `RasterMetadata` | 400, 413, 422 |
| GET | `/api/rasters` | 200 `{"items": RasterMetadata[]}` (mới nhất trước) | — |
| GET | `/api/rasters/{id}` | 200 `RasterMetadata` | 404 |
| GET | `/api/rasters/{id}/thumbnail.png` | 200 `image/png` | 404 |
| GET | `/api/rasters/{id}/tiles/{x}/{y}.png?size=128\|512` | 200 `image/png` | 404, 422 |

`RasterMetadata`:

```json
{
  "id": "3f2b...uuid",
  "filename": "satellite.tif",
  "sizeBytes": 12345678,
  "createdAt": "2026-12-25T08:00:00Z",
  "width": 4096,
  "height": 4096,
  "bandCount": 3,
  "dtypes": ["uint16", "uint16", "uint16"],
  "crs": "EPSG:4326",
  "transform": [0.0001, 0, 103.6, 0, -0.0001, 1.47],
  "nodata": null,
  "colorInterp": ["red", "green", "blue"],
  "blockShapes": [[256, 256], [256, 256], [256, 256]],
  "overviews": [2, 4, 8],
  "tileSize": 512,
  "tileColumns": 8,
  "tileRows": 8,
  "outputSizes": [128, 512],
  "render": {
    "version": 1,
    "mode": "rgb",
    "bands": [1, 2, 3],
    "stretch": [{"min": 112, "max": 3051}, {"min": 98, "max": 2877}, {"min": 85, "max": 2650}]
  },
  "thumbnailUrl": "/api/rasters/3f2b.../thumbnail.png",
  "thumbnailWidth": 512,
  "thumbnailHeight": 512
}
```

- `crs`, `transform`, `nodata` có thể là `null` (TIFF thường).
- `render.mode` ∈ `rgb | rgba | gray | fallback-gray | palette`.
- `render.stretch` là `null` khi không stretch (uint8 hoặc palette).

Định dạng lỗi (mọi lỗi, kể cả lỗi validation của FastAPI):

```json
{ "detail": "Tile (9, 0) is outside the raster grid (8 x 8).", "code": "TILE_OUT_OF_RANGE" }
```

| Code | HTTP | Khi nào |
|---|---|---|
| `INVALID_FILE_TYPE` | 400 | Đuôi file không phải `.tif`/`.tiff` |
| `INVALID_RASTER` | 400 | GDAL không mở được, hoặc driver khác `GTiff` |
| `FILE_TOO_LARGE` | 413 | Vượt `MAX_UPLOAD_BYTES` |
| `RASTER_TOO_LARGE` | 413 | Width hoặc height vượt `MAX_RASTER_DIMENSION` |
| `UNSUPPORTED_RASTER` | 422 | Mở được nhưng không render được (ví dụ dtype complex) |
| `INVALID_REQUEST` | 422 | Thiếu field `file`, tham số sai kiểu |
| `UNSUPPORTED_SIZE` | 422 | `size` không thuộc `outputSizes` |
| `RASTER_NOT_FOUND` | 404 | ID không tồn tại hoặc sai định dạng UUID |
| `TILE_OUT_OF_RANGE` | 404 | `x`/`y` âm hoặc ngoài lưới tile |
| `NOT_FOUND` | 404 | Đường dẫn `/api/*` không tồn tại (không trả `index.html`) |
| `INTERNAL_ERROR` | 500 | Lỗi không lường trước; không trả stack trace |

Header ảnh: `Content-Type: image/png`, `Cache-Control: public, max-age=86400`, có `ETag`.

## Acceptance Criteria

- [ ] AC1: `docker compose up backend` khởi động được; `GET http://localhost:8000/api/health` trả 200 `{"status":"ok"}`.
- [ ] AC2: Sửa file trong `backend/app/` → uvicorn tự reload trong container.
- [ ] AC3: `npm run dev` trong `frontend/` chạy ở port 5173; `GET http://localhost:5173/api/health` qua proxy trả 200.
- [ ] AC4: `python -c "import rasterio; print(rasterio.__gdal_version__)"` chạy được trong container.
- [ ] AC5: `docs/api-contract.md` có đủ endpoint, schema `RasterMetadata`, bảng mã lỗi như trên.
- [ ] AC6: `git status` không hiện `storage/`, `node_modules/`, `dist/`. Commit đầu tiên đã tạo.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-SH01-01 | Manual | AC1 | Docker Desktop đang chạy | `docker compose up -d backend`; `curl localhost:8000/api/health` | 200, `{"status":"ok"}` |
| TC-SH01-02 | Manual | AC2 | Backend đang chạy | Sửa nội dung trả về của `/api/health`, lưu file | Log hiện reload; curl trả nội dung mới (hoàn tác sau đó) |
| TC-SH01-03 | Manual | AC3 | Backend đang chạy | `npm install && npm run dev`; `curl localhost:5173/api/health` | 200 qua proxy |
| TC-SH01-04 | Manual | AC4 | Image đã build | `docker compose run --rm backend python -c "import rasterio; print(rasterio.__gdal_version__)"` | In ra version GDAL, không lỗi |
| TC-SH01-05 | Auto | AC1 | — | `tests/test_health.py`: TestClient gọi `/api/health` | 200, body đúng |
| TC-SH01-06 | Manual | AC6 | Đã tạo `storage/x.txt` | `git status` | Không thấy `storage/` |

## Ghi chú / Rủi ro

- Docker Desktop hiện chưa chạy trên máy; cần mở trước.
- Nếu polling reload gây tốn CPU, chấp nhận được cho dev.

## Kết quả test

Ngày 2026-12-25, Docker 29.10.2, Node 26.15.1.

| ID | Kết quả | Ghi chú |
|---|---|---|
| TC-SH01-01 | Pass | `curl localhost:8000/api/health` → 200 `{"status":"ok"}` |
| TC-SH01-02 | Pass | Sửa `main.py` → log `WatchFiles detected changes ... Reloading`, curl trả nội dung mới; đã hoàn tác |
| TC-SH01-03 | Pass | `curl localhost:5173/api/health` qua proxy → 200 |
| TC-SH01-04 | Pass | In ra GDAL `3.12.2` |
| TC-SH01-05 | Pass | `pytest -q` → 1 passed, không warning |
| TC-SH01-06 | Pass | Xem `git status` khi tạo commit đầu tiên |

Thay đổi so với mô tả task:
- `Dockerfile` cài thêm `libexpat1`: wheel rasterio cần thư viện này mà `python:3.13-slim` không có.
- `requirements-dev.txt` dùng `httpx2` thay `httpx`: Starlette báo `httpx` đã deprecated cho `TestClient`.
- Vite proxy trỏ `http://127.0.0.1:8000` (Node có thể phân giải `localhost` sang `::1`).
- `docs/api-contract.md` có thêm mã `METHOD_NOT_ALLOWED` (405), theo quyết định đã chốt; handler làm ở BE-03.
