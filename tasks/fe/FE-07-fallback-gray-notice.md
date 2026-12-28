# FE-07: Nhãn cảnh báo khi raster chỉ hiển thị band 1 (CR-03)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 20m |
| Phụ thuộc | FE-02, FE-05, BE-02 |
| Spec | §4.5, §10 mục 8 (CR-03) |

## Mô tả

As a user, I want to see a clear notice when a raster is shown with only band 1, so that I do not think the image is broken or misread a gray image as the full data.

Bối cảnh: raster nhiều band không gắn nhãn R/G/B (ví dụ ảnh vệ tinh 4 band B, G, R, NIR) được backend hiển thị bằng band 1 dạng xám (`render.mode = fallback-gray`). Trước CR-03, giao diện không cho biết điều này.

## Phạm vi

**Làm:**
- Khi `render.mode === 'fallback-gray'`, hiện nhãn "Chỉ hiển thị band 1 / N band" (N = `bandCount`) trên thẻ raster ở gallery và trên trang detail.
- Giải thích dài hơn qua `title` (chuột) và text `sr-only` (trình đọc màn hình).

**Không làm:**
- Chọn band, false color, đổi quy tắc chọn band hay render.
- Thay đổi backend hoặc API contract (dùng `render.mode` và `bandCount` đã có).

## Yêu cầu kỹ thuật

- Hàm thuần `renderNotice(raster)` trong `src/lib/renderNotice.ts`: trả `{ label, description }` cho `fallback-gray`, `null` cho mode khác.
- Dùng trong `RasterCard.vue` (dưới dòng kích thước · số band) và `TileDetailView.vue` (dưới dòng Pixels).
- Style: nền `amber-100`, chữ `amber-900`, cỡ `text-xs`. Biểu tượng ⚠ đặt `aria-hidden`.

## Acceptance Criteria

- [x] AC1: Raster `fallback-gray` hiện nhãn "Chỉ hiển thị band 1 / N band" với N đúng số band, ở gallery và trang detail.
- [x] AC2: Raster `rgb`, `rgba`, `gray`, `palette` không hiện nhãn.
- [x] AC3: Trình đọc màn hình đọc được nhãn và lời giải thích; chuột di vào nhãn thấy lời giải thích.
- [x] AC4: Hover, click tile, khung nhìn detail không đổi; `npm run test`, `npm run build` pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE07-01 | Auto | AC1 | — | Vitest: `renderNotice` với `fallback-gray`, 4 và 13 band | Nhãn đúng số band |
| TC-FE07-02 | Auto | AC2 | — | Vitest: `renderNotice` với rgb, rgba, gray, palette | `null` |
| TC-FE07-03 | Manual | AC1, AC3 | Raster 4 band không nhãn RGB | Mở gallery và `/rasters/{id}/tiles/0/0` | Nhãn hiện ở cả hai trang; DOM có `title` và text `sr-only` |
| TC-FE07-04 | Manual | AC2 | Raster gray 1 band | Mở gallery và trang detail | Không có nhãn |

## Kết quả test

Ngày 2026-12-28. **Trạng thái: đạt.**

- Vitest: 71 test pass (thêm 3 test `renderNotice.spec.ts`). `npm run build` (vue-tsc + vite) pass. Chạy trong container `test-frontend-1`.
- Manual (Chrome headless, 1366×768 và 390×844, trên container dev đang chạy): `sentinel2_small.tif` (4 band, `fallback-gray`) hiện nhãn "Chỉ hiển thị band 1 / 4 band" ở gallery và trang detail; DOM có `title` và `sr-only`. Gallery chỉ có đúng 1 nhãn (các raster rgb/gray không có). `sample-dem.tif` (gray) trang detail không có nhãn. Đây là kiểm tra bằng script/ảnh chụp, chưa phải người dùng thao tác trực tiếp.
- pytest không chạy lại: không đổi backend.
