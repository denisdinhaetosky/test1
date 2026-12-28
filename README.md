# Raster Viewer MVP

Ứng dụng web để upload file TIFF/GeoTIFF, xem trước từng tile bằng cách di chuột lên thumbnail, và xem chi tiết ở độ phân giải gốc.

- Yêu cầu: [specs/raster-viewer-spec.md](specs/raster-viewer-spec.md)
- API: [docs/api-contract.md](docs/api-contract.md)
- Kế hoạch và kết quả nghiệm thu: [tasks/README.md](tasks/README.md)

## Cách hoạt động

```text
Trình duyệt (Vue 3 + Vite + Tailwind)  ──/api──▶  FastAPI + Rasterio  ──▶  storage/ (đĩa cục bộ)
```

1. **Upload:** backend lưu file gốc, đọc metadata, tạo thumbnail (cạnh dài nhất 512 px) và tính thang giá trị hiển thị (stretch P2–P98 từng band).
2. **Gallery:** hiển thị thumbnail. Di chuột lên thumbnail thì ảnh preview 128 px của tile dưới con trỏ hiện trong popover. Click vào tile trên thumbnail, click ảnh preview hoặc bấm nút **View** đều mở trang chi tiết của tile đó ở tab mới.
3. **View:** mở tab mới `/rasters/{id}/tiles/{x}/{y}`. Trang này là khung nhìn trên **toàn bộ raster ở tỷ lệ 1:1**: tile đã chọn nằm giữa và có viền vàng. Chỉ các tile trong khung nhìn (cộng 1 vòng xung quanh) được tải; cuộn, kéo chuột hoặc dùng phím mũi tên thì các tile mới lọt vào khung nhìn được tải tiếp.
4. **Tile:** backend đọc đúng cửa sổ pixel của tile từ file gốc, render PNG và lưu cache trên đĩa. Không bao giờ chuyển cả raster sang ảnh lớn.

## Cấu trúc thư mục

```text
backend/    FastAPI + Rasterio (app/, tests/, scripts/make_samples.py)
frontend/   Vue 3 + TypeScript + Vite + Tailwind CSS v4
docs/       API contract
specs/      Yêu cầu và kiến trúc
tasks/      Kế hoạch, tiến độ và kết quả test của từng task
storage/    Dữ liệu chạy thật (file gốc, metadata, thumbnail, cache); không commit
Dockerfile, compose.yaml
```

Mỗi raster nằm trong `storage/{id}/`: `original.tif`, `metadata.json`, `thumbnail.png`, `cache/tiles/v{renderVersion}/{x}_{y}/{size}.png`.

## Yêu cầu

- Docker Desktop (đang chạy).
- Node.js LTS (chỉ cần khi chạy frontend trên máy host hoặc chạy test frontend).

## Chạy demo (một lệnh)

Một image duy nhất: FastAPI phục vụ cả API lẫn bản build của frontend.

```bash
docker compose --profile demo up --build demo
```

Mở http://localhost:8000. Container có healthcheck gọi `GET /api/health`; kiểm tra bằng `docker compose --profile demo ps` (trạng thái `healthy`).

Dừng demo: `docker compose --profile demo down`. Dữ liệu nằm trong `./storage` nên vẫn còn khi dừng hoặc khởi động lại container.

Bản demo và backend development cùng dùng cổng 8000: dừng cái này trước khi chạy cái kia (`docker compose stop backend` hoặc `docker compose --profile demo down`).

## Chạy development

### Cách 1: tất cả trong Docker (khuyến nghị)

Backend và frontend đều chạy trong Docker và tự reload khi sửa code. Không cần cài Node.js trên máy.

```bash
docker compose up --build backend frontend
```

- Frontend: http://localhost:5173 (Vite proxy `/api` sang container `backend`).
- Backend: http://localhost:8000.
- `node_modules` của frontend nằm trong container, không dùng chung với `frontend/node_modules` trên máy host.
- Sau khi đổi `package.json` hoặc `package-lock.json`, build lại và tạo mới `node_modules` trong container: `docker compose up --build --renew-anon-volumes frontend`.
- Dừng: `docker compose down`.

### Cách 2: frontend chạy trên máy host

Backend chạy trong Docker; frontend chạy bằng Node.js trên máy host.

```bash
# Backend → http://localhost:8000
docker compose up backend

# Frontend → http://localhost:5173 (proxy /api sang backend)
cd frontend
npm install
npm run dev
```

Chỉ cài và chạy `npm` trong một môi trường (PowerShell **hoặc** WSL). `node_modules` có thư viện native riêng cho từng hệ điều hành, cài ở Windows rồi chạy trong WSL (hoặc ngược lại) sẽ lỗi `Cannot find native binding`.

Hai cách cùng dùng cổng 5173: dừng cái này trước khi chạy cái kia (`docker compose stop frontend`).

### Chạy backend không cần Docker

Cần Python có sẵn wheel của `rasterio` (khuyến nghị 3.13).

```bash
python -m venv .venv
.venv/Scripts/activate            # Linux/macOS: source .venv/bin/activate
pip install -r backend/requirements-dev.txt
cd backend
STORAGE_DIR=../storage uvicorn app.main:app --reload    # PowerShell: $env:STORAGE_DIR="../storage"
```

## Chạy test

```bash
docker compose run --rm backend pytest -q     # backend
cd frontend && npm run test                   # frontend (Vitest)
```

Giao diện được kiểm tra thủ công theo checklist trong từng task ở `tasks/fe/` (không có test E2E tự động trong repo).

## Cấu hình (biến môi trường)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `STORAGE_DIR` | `./storage` | Thư mục lưu dữ liệu |
| `TILE_SIZE` | `512` | Cạnh của một tile, tính bằng pixel của raster gốc |
| `THUMBNAIL_MAX_SIZE` | `512` | Cạnh dài nhất của thumbnail (px) |
| `TILE_OUTPUT_SIZES` | `128,512` | Các kích thước ảnh tile được phép yêu cầu (`size=`) |
| `MAX_UPLOAD_BYTES` | `786432000` (750 MB) | Dung lượng file upload tối đa. Frontend ghi cứng cùng giá trị trong `frontend/src/lib/config.ts` để chặn file quá lớn ngay trước khi gửi: nếu đổi biến này thì sửa cả hằng số đó, nếu không backend vẫn từ chối nhưng chỉ sau khi upload xong |
| `MAX_RASTER_DIMENSION` | `50000` | Số pixel tối đa mỗi chiều của raster |
| `FRONTEND_DIST_DIR` | trống | Thư mục bản build frontend. Có giá trị (và có `index.html`) thì FastAPI phục vụ frontend. Image demo đã đặt sẵn |

Trang detail hiển thị ở tỷ lệ 1:1 chỉ khi `TILE_SIZE` có trong `TILE_OUTPUT_SIZES` (mặc định 512). Nếu đặt `TILE_SIZE` lớn hơn kích thước tile lớn nhất, mỗi tile bị thu nhỏ và mất chi tiết, dù vị trí các tile vẫn khớp nhau.

## File raster mẫu

Sinh file TIFF/GeoTIFF tổng hợp (RGB, GeoTIFF có overview, uint16 có NoData, file khoảng 100 MB, file hỏng) vào `storage/samples/`:

```bash
docker compose run --rm backend python scripts/make_samples.py
```

Mỗi tile 512 px của file mẫu RGB có màu riêng và viền tối 3 px ở cạnh trên/trái, để dễ kiểm tra vị trí tile.

## Giới hạn đã biết

- Gallery chỉ hỗ trợ hover bằng chuột (chưa hỗ trợ bàn phím hoặc cảm ứng). Trang detail cuộn được bằng bàn phím khi khung nhìn có focus.
- Trang detail chỉ có một mức zoom 1:1. Không xem toàn cảnh ảnh lớn trong viewer (dùng thumbnail ở gallery). Màn hình độ phân giải cao trông hơi mềm vì một pixel gốc được vẽ bằng một điểm CSS.
- Không có API xoá hay đổi tên raster. Muốn xoá, dừng ứng dụng và xoá thư mục `storage/{id}/` tương ứng.
- Upload và tạo thumbnail chạy đồng bộ: file lớn không có overview sẽ xử lý chậm. Giao diện từ chối ngay file lớn hơn 750 MB trước khi gửi; nếu request vượt giới hạn mà không đi qua giao diện, backend nhận hết file rồi mới trả lỗi 413. File khoảng 900 MB (20 000 × 20 000, không có overview) mất khoảng 33 giây trên máy cục bộ.
- TIFF dạng strip lớn đọc từng tile chậm; lần đầu mở trang detail, backend phải render khoảng 20–30 tile chưa có cache.
- Không có xác thực hay phân quyền.
- Cache tile trên đĩa không có TTL (không tự xoá). Trình duyệt cache ảnh 1 ngày (`Cache-Control: max-age=86400`).
- Thang giá trị P2–P98 là xấp xỉ, tính trên thumbnail chứ không phải toàn bộ pixel.
- Raster có nhiều band không có thông tin R/G/B được hiển thị bằng band 1 ở dạng xám (`fallback-gray`); giao diện hiện nhãn "Chỉ hiển thị band 1 / N band". Chưa có cách chọn band khác.

## Rollback và reset

- Dừng demo: `docker compose --profile demo down`.
- Reset toàn bộ dữ liệu: dừng ứng dụng rồi xoá thư mục `storage/`.
- Chỉ xoá cache tile: xoá thư mục `storage/{id}/cache/`. Cache được tạo lại khi cần; file gốc không bị ảnh hưởng.
- Khi đổi quy tắc render trong code, tăng `RENDER_VERSION` (`backend/app/services/render.py`); cache cũ sẽ không còn được dùng, xem [tasks/README.md §3.1](tasks/README.md#31-render-version-trong-cache).
