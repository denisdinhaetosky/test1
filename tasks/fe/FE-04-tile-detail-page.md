# FE-04: Tile detail page

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 20m |
| Phụ thuộc | FE-01, BE-04 |
| Spec | §3.3 |

> **CR-01 (2026-12-28):** phần hiển thị 1 ảnh tile được thay bởi khung nhìn trên toàn raster trong [FE-05](FE-05-detail-viewer-neighbor-tiles.md). Route, kiểm tra tham số, trạng thái lỗi và tiêu đề tab của task này vẫn giữ nguyên.

## Mô tả

As a user, I want the View link to open a page showing the selected tile at original resolution, so that I can inspect that area in detail.

## Phạm vi

**Làm:**
- `src/views/TileDetailView.vue` cho route `/rasters/:id/tiles/:x/:y`.

**Không làm:**
- Zoom/pan, điều hướng sang tile lân cận, tải toàn bộ raster (spec §3.3).

## Yêu cầu kỹ thuật

- Đọc `id`, `x`, `y` từ route; `x`, `y` phải là số nguyên ≥ 0, nếu không → báo lỗi, không gọi API ảnh.
- Gọi `getRaster(id)` → kiểm tra `isTileInRange(x, y, tileColumns, tileRows)` → `tileWindow(...)`.
- Ảnh: `<img :src="tileUrl(id, x, y, DETAIL_SIZE)" :alt="…">` hiển thị kích thước tự nhiên (không CSS phóng to; nếu màn hình hẹp hơn thì cho phép cuộn ngang).
- Thông tin: tên file, "Tile (x, y)", "Pixels: colOff, rowOff – width × height", link "← Gallery" về `/`.
- Tiêu đề tab: `{filename} — Tile (x, y)`.

**Trạng thái:**

| Trạng thái | Hiển thị |
|---|---|
| Loading metadata | "Đang tải…" |
| Raster không tồn tại (`RASTER_NOT_FOUND`) | "Không tìm thấy raster." + link về gallery |
| Tile ngoài phạm vi / tham số sai | "Tile không hợp lệ cho raster này." + link về gallery |
| Ảnh lỗi (`@error` trên `<img>`) | "Không tải được ảnh tile." |
| Success | Ảnh + thông tin |

## Acceptance Criteria

- [ ] AC1: Mở từ View hiển thị đúng vùng đã preview, ở độ phân giải gốc (tile đầy đủ 512×512, tile biên đúng kích thước thật).
- [ ] AC2: Mở trực tiếp URL (paste hoặc reload) hoạt động.
- [ ] AC3: ID sai, tile ngoài phạm vi, tham số không phải số → thông báo lỗi rõ ràng, không crash.
- [ ] AC4: Ảnh không bị phóng to hoặc kéo giãn bằng CSS.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE04-01 | Manual | AC1 | Raster 4096×4096 | Hover tile (4, 2), click View | Tab mới; ảnh 512×512 cùng nội dung với preview (sắc nét hơn); "Pixels: 2048, 1024 – 512 × 512" |
| TC-FE04-02 | Manual | AC1, AC4 | Raster 1000×700 | Mở tile (1, 1) | Ảnh hiển thị 488×188 (kiểm tra bằng DevTools), không kéo giãn |
| TC-FE04-03 | Manual | AC2 | Đang ở trang detail | Reload; paste URL vào tab mới | Trang hiển thị bình thường |
| TC-FE04-04 | Manual | AC3 | — | Mở `/rasters/00000000-0000-0000-0000-000000000000/tiles/0/0` | "Không tìm thấy raster." |
| TC-FE04-05 | Manual | AC3 | Raster 1000×700 | Mở `/tiles/5/5` và `/tiles/a/0` | "Tile không hợp lệ cho raster này."; Network không có request ảnh tile |
| TC-FE04-06 | Manual | AC3 | Trang detail đã tải metadata | Dừng backend, reload ảnh (hoặc chặn URL ảnh trong DevTools) | "Không tải được ảnh tile." |

## Ghi chú / Rủi ro

- Ở bản demo (INT-01), mở URL trực tiếp cần SPA fallback của FastAPI; kiểm tra lại trong TC-INT01-02.

## Kết quả test

Ngày 2026-12-28. **Trạng thái: đạt.** Chạy ngày 2026-12-28 bằng script điều khiển Chrome thật (headless, viewport 1366×768, chuột mô phỏng bằng tọa độ), backend thật trong Docker. Đây là kiểm tra bằng script, chưa phải người dùng thao tác trực tiếp.

Đã chạy (không cần trình duyệt):
- `npm run test` → 5 file, 38 test pass (`parseTileCoordinate` được test với `a`, rỗng, `-1`, `1.5`, `1e2`, số quá lớn, mảng, `undefined`).
- `npm run build` (gồm `vue-tsc`) → pass, không warning.
- Dữ liệu mà trang dùng, qua proxy Vite với backend thật (raster RGB 1000×700): metadata `tileSize=512, tileColumns=2, tileRows=2`; tile (1, 1) size 512 → PNG **488×188**, size 128 → 128×49; raster ID không tồn tại → 404 `RASTER_NOT_FOUND`; tile (5, 5) → 404 `TILE_OUT_OF_RANGE`; mở trực tiếp `/rasters/{id}/tiles/1/1` và `/rasters/x/tiles/a/0` trên dev server → 200 `text/html` (SPA fallback). Đã xoá dữ liệu test.

| ID | Kết quả |
|---|---|
| TC-FE04-01 | Pass | Từ popover bấm View → tab mới; ảnh 512×512 hiển thị đúng 512×512, "Pixels: 2048, 1024 – 512 × 512", tiêu đề tab "rgb_4096x4096.tif — Tile (4, 2)"; ảnh chụp cho thấy cùng nội dung với preview |
| TC-FE04-02 | Pass | Tile (1, 1) của 1000×700: ảnh 488×188, hiển thị 488×188; cửa sổ hẹp 400 px vẫn 488×188 và cuộn ngang được |
| TC-FE04-03 | Pass | Reload và mở URL ở tab mới đều hiển thị đúng |
| TC-FE04-04 | Pass | "Không tìm thấy raster." |
| TC-FE04-05 | Pass | `/tiles/5/5`: "Tile không hợp lệ cho raster này.", 0 request ảnh; `/tiles/a/0`: cùng thông báo, 0 request nào (kể cả API) |
| TC-FE04-06 | Pass | Chặn request ảnh → "Không tải được ảnh tile." |

Ghi chú triển khai:
- Ảnh dùng `max-w-none`: preflight của Tailwind đặt `img { max-width: 100% }`, sẽ thu nhỏ ảnh bằng CSS trên màn hình hẹp (vi phạm AC4). Màn hình hẹp cuộn ngang trong khung `overflow-x-auto`.
- Tham số `x`, `y` không phải số nguyên không âm → hiện "Tile không hợp lệ cho raster này." **mà không gọi `getRaster`**. Tile ngoài lưới được phát hiện từ metadata (`isTileInRange`) trước khi tạo URL ảnh, nên không có request ảnh nào.
- Thêm trạng thái ngoài bảng task: metadata tải lỗi vì lý do khác (ví dụ backend tắt) → "Không tải được thông tin raster." (task chỉ liệt kê "không tìm thấy").
- Trang tải lại khi tham số route đổi (cùng component); request cũ bị bỏ qua bằng token. Tiêu đề tab đặt theo `{filename} — Tile (x, y)` và trả về mặc định khi rời trang.
