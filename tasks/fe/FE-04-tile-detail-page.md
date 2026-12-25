# FE-04: Tile detail page

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 20m |
| Phụ thuộc | FE-01, BE-04 |
| Spec | §3.3 |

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

_Điền khi hoàn thành._
