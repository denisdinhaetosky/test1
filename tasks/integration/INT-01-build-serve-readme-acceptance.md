# INT-01: Serve build, Docker demo, README, nghiệm thu

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Integration |
| Ước lượng | 45m |
| Phụ thuộc | SH-01, BE-01..BE-04, FE-01..FE-05 |
| Spec | §8, §10 |

## Mô tả

As a demo presenter, I want a single Docker image that serves both the API and the built frontend, plus a README, so that anyone can run the demo locally with one command.

## Phạm vi

**Làm:**
- FastAPI serve bản build frontend + SPA fallback (khi có `FRONTEND_DIST_DIR`).
- Hoàn thiện `Dockerfile` multi-stage (`frontend-build` → `demo`) và service `demo` trong `compose.yaml`.
- README đầy đủ.
- Chạy nghiệm thu toàn bộ §10 trên bản demo, ghi kết quả.

**Không làm:**
- Reverse proxy (nginx), HTTPS, CI/CD, triển khai lên cloud.

## Yêu cầu kỹ thuật

**Serve static (`app/main.py`):**
- Chỉ bật khi `FRONTEND_DIST_DIR` có giá trị và thư mục tồn tại.
- Mount `/assets` bằng `StaticFiles`.
- Route catch-all `GET /{full_path:path}` đăng ký **sau cùng**:
  - Bắt đầu bằng `api/` → 404 `{"detail": "Not Found", "code": "NOT_FOUND"}`.
  - Trùng file có thật trong dist (ví dụ `favicon.ico`) → trả file đó; chặn path traversal (đường dẫn sau khi resolve phải nằm trong dist).
  - Còn lại → `index.html`.

**Dockerfile:**
- `frontend-build`: `FROM node:<LTS>-alpine`, `npm ci`, `npm run build`.
- `demo`: `FROM python:3.13-slim`, cài `requirements.txt` (không cài dev), copy `backend/app` và `frontend/dist`, đặt `FRONTEND_DIST_DIR`, `STORAGE_DIR=/app/storage`, `CMD uvicorn app.main:app --host 0.0.0.0 --port 8000` (không `--reload`).
- `compose.yaml`: service `demo` với `profiles: ["demo"]`, `build.target: demo`, port `8000:8000`, volume `./storage:/app/storage`.
- Healthcheck: `GET /api/health`.

**README.md:**
- Giới thiệu ngắn, kiến trúc (link spec), cấu trúc thư mục.
- Yêu cầu: Docker Desktop, Node (LTS).
- Chạy dev: `docker compose up backend` + `cd frontend && npm install && npm run dev` → `http://localhost:5173`.
- Chạy test: `docker compose run --rm backend pytest`, `cd frontend && npm run test`.
- Chạy demo: `docker compose --profile demo up --build demo` → `http://localhost:8000`.
- Bảng biến môi trường (BE-01).
- Chạy backend không cần Docker: venv + `pip install -r backend/requirements-dev.txt` (cần Python có wheel rasterio, khuyến nghị 3.13).
- **Giới hạn đã biết:** chỉ hover bằng chuột (chưa hỗ trợ bàn phím/cảm ứng); trang detail chỉ có một mức zoom 1:1 (không xem toàn cảnh ảnh lớn trong viewer; màn hình HiDPI trông hơi mềm; chỉ đạt 1:1 khi `TILE_SIZE` có trong `TILE_OUTPUT_SIZES`); upload vượt giới hạn được nhận hết rồi mới trả 413; không có API xoá raster; upload và tạo thumbnail chạy đồng bộ (file lớn không có overview sẽ chậm); TIFF dạng strip lớn đọc tile chậm; không có auth; cache không có TTL; stretch P2–98 là xấp xỉ trên thumbnail.
- Rollback demo: dừng container (`docker compose --profile demo down`); dữ liệu nằm trong `./storage`, xoá thư mục này để reset.

## Acceptance Criteria

- [x] AC1: `docker compose --profile demo up --build demo` → `http://localhost:8000` hiện gallery; API hoạt động cùng origin.
- [x] AC2: Mở trực tiếp `http://localhost:8000/rasters/{id}/tiles/0/0` trả `index.html` và trang detail hoạt động.
- [x] AC3: `/api/khong-ton-tai` trả 404 JSON `NOT_FOUND`, không trả `index.html`.
- [x] AC4: Dữ liệu còn sau khi restart container.
- [x] AC5: README đủ các mục trên; làm theo README từ đầu chạy được.
- [x] AC6: Toàn bộ test tự động (pytest + Vitest) pass.
- [x] AC7: 13 tiêu chí §10 đã kiểm tra, kết quả ghi vào `integration/PROGRESS.md`.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-INT01-01 | Manual | AC1 | Docker Desktop chạy | `docker compose --profile demo up --build demo`; mở `localhost:8000` | Gallery hiện; healthcheck `healthy` |
| TC-INT01-02 | Manual | AC2 | Đã có raster | Mở trực tiếp URL detail ở tab mới | Trang detail hiển thị khung nhìn, tile đã chọn ở giữa và có viền; cuộn/kéo tải tiếp tile (CR-01) |
| TC-INT01-03 | Manual | AC1 | Bản demo | Upload TIFF RGB không CRS và một GeoTIFF qua UI, hover, View, cuộn trong trang detail | Cả hai hoạt động end-to-end |
| TC-INT01-04 | Manual | AC4 | Đã upload | `docker compose --profile demo restart demo`; reload trang | Gallery và thumbnail còn nguyên |
| TC-INT01-05 | Manual | AC5 | Clone repo vào thư mục mới | Làm theo README (dev + demo) | Chạy được, không cần bước ngoài README |
| TC-INT01-06 | Auto | AC2, AC3 | Thư mục dist tạm có `index.html` | pytest: `GET /rasters/x/tiles/0/0`, `GET /api/khong-ton-tai`, `GET /../../etc/passwd` | `index.html`; 404 `NOT_FOUND`; không lộ file ngoài dist |
| TC-INT01-07 | Auto | AC6 | — | `docker compose run --rm backend pytest -q`; `npm run test` | Tất cả pass |
| TC-INT01-08 | Manual | AC1 | Bản demo | Mở DevTools Network khi hover tile | Request cùng origin `localhost:8000`, không lỗi CORS |
| TC-INT01-09 | Manual | AC7 | Bản demo + bộ file mẫu (RGB, GeoTIFF, uint16 NoData, raster không chia hết 512) | Chạy checklist §10 trong `integration/PROGRESS.md` | 13/13 đạt hoặc ghi rõ mục chưa đạt |

## Ghi chú / Rủi ro

- Cần file GeoTIFF thật cho nghiệm thu; nếu không có, sinh bằng script từ fixture BE-01 (ghi vào README).
- Kiểm tra tag image `node:<LTS>-alpine` khi triển khai.

## Kết quả test

Ngày 2026-12-28. **Trạng thái: đạt** (một mục chưa kiểm tra được, xem cuối phần). Phần `Manual` chạy bằng script `playwright-core` điều khiển Chrome thật (headless, 1366×768) trên **bản sao sạch của dự án** (không có `node_modules`, `storage` hay image build sẵn), làm theo các lệnh trong README. Đây là kiểm tra bằng script, chưa phải người dùng thao tác trực tiếp. Script, bản sao và image build riêng đã xoá; không thêm gì vào repo.

| ID | Kết quả |
|---|---|
| TC-INT01-01 | Pass. `docker compose --profile demo up --build demo` trong bản sao sạch → container `healthy`; `/` trả `index.html`; gallery hiện trạng thái trống khi chưa có dữ liệu |
| TC-INT01-02 | Pass. Mở trực tiếp và reload `/rasters/{id}/tiles/{x}/{y}` → trang detail hiển thị đúng |
| TC-INT01-03 | Pass. Upload qua UI TIFF RGB không CRS (`crs` = null) và GeoTIFF (`EPSG:4326`), hover, View, cuộn trong trang detail |
| TC-INT01-04 | Pass. `docker compose --profile demo restart demo` → metadata và thumbnail giống hệt trước khi restart (so sánh JSON và sha256); thumbnail vẫn hiển thị sau khi reload |
| TC-INT01-05 | Pass một phần. Trên bản sao sạch đã chạy đúng README: demo, sinh file mẫu, `pytest`, `npm install` + `npm run test` + `npm run build`, dev (`docker compose up backend` + `npm run dev`; `/api/health` qua proxy 5173 trả `ok`). **Chưa kiểm tra:** cách chạy backend không cần Docker (venv + pip), vì máy này không có Python trong PATH và rasterio chưa xác nhận được trên Python hiện có |
| TC-INT01-06 | Pass. `backend/tests/test_frontend.py` (10 test): route SPA → `index.html`; `/api/khong-ton-tai`, `/api` → 404 JSON `NOT_FOUND`; route API thật không bị che; file trong dist được trả; asset không tồn tại → 404; 5 kiểu path traversal (`..%2f`, `%2e%2e`, ...) không lộ file nằm ngoài dist |
| TC-INT01-07 | Pass. pytest **103 passed** (93 cũ + 10 mới), Vitest **58 passed** |
| TC-INT01-08 | Pass. Mọi request cùng origin `http://127.0.0.1:8000`; không có lỗi CORS hay lỗi console (ngoài một lỗi 400 cố ý khi upload `corrupt.tif`) |
| TC-INT01-09 | Pass 13/13, xem `integration/PROGRESS.md` |

Đã làm:
- `backend/app/frontend.py` (mới): `mount_frontend` mount `/assets`, route catch-all đăng ký sau cùng; `main.py` chỉ gọi khi `FRONTEND_DIST_DIR` có giá trị và thư mục có `index.html` (nếu thiếu `index.html` thì ghi warning và không serve).
- `Dockerfile`: thêm stage `frontend-build` (`node:26-alpine`, `npm ci`) và `demo` (`python:3.13-slim`, không cài dev, không `--reload`). Đã kiểm tra tag `node:26-alpine` tồn tại và Node 26 là LTS ("Lithium", nodejs.org, 2026-12-17), cùng dòng với Node trên máy host.
- `compose.yaml`: service `demo` (profile `demo`, port 8000, mount `./storage`). Healthcheck định nghĩa trong Dockerfile, gọi `/api/health` bằng `python` (image slim không có `curl`).
- `README.md`: viết đầy đủ theo yêu cầu task.

Ghi chú:
- Khi chạy nghiệm thu, script ban đầu có 5 mục fail do chính script (điểm hover thứ hai nằm dưới popover đang mở; giả định sai là tile chưa có cache trong khi trang detail đã tải sẵn vòng tile xung quanh; lỗi console 400 cố ý khi upload file hỏng). Không có lỗi của ứng dụng. Script được sửa và chạy lại từ dữ liệu sạch: 14/14.
- Log của container demo, Vite và backend dev không có traceback; backend có `NotGeoreferencedWarning` của rasterio khi upload TIFF không có CRS (có từ trước, không đổi trong task này).
- `frontend/pnpm-lock.yaml` (của người dùng) không được đưa vào commit hay bản sao sạch.

### Sửa sau nghiệm thu (2026-12-28)

| Phát hiện | Sửa | Kiểm tra |
|---|---|---|
| `index.html` không có `Cache-Control`: sau khi build lại, trình duyệt có thể dùng bản cũ trỏ tới asset không còn tồn tại → trang trắng | `Cache-Control: no-cache` cho mọi phản hồi `index.html` | pytest; `curl` trên demo: `/` và route SPA trả `no-cache` |
| Bản demo trả 405 cho `POST/DELETE /api/<không tồn tại>` (bản dev trả 404); `HEAD` route SPA trả 405 | Route SPA không khớp đường dẫn `api` và `api/...` (URL convertor `spa`), nhận `GET` và `HEAD`. Mọi request `/api` được xử lý như khi không có frontend | pytest: 404 cho 5 method, `/api/health` sai method vẫn 405 giống bản dev, `HEAD` 200, `/apiary` vẫn là route SPA; `curl` trên demo |
| README không nói backend dev và demo dùng chung cổng 8000 | Thêm ghi chú trong mục "Chạy demo" | — |

pytest **111 passed** (thêm 8 test trong `test_frontend.py`; fixture dùng exception handler của `app.main`).
