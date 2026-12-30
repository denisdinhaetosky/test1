# FE-33: Tách maplibre-gl và terra-draw khỏi chunk Map Viewer (CR-09, kỹ thuật)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Frontend |
| Ước lượng | 15m |
| Phụ thuộc | — |
| Spec | — (cấu hình build) |

## Mô tả

As a returning map user, I want the map libraries to stay in the browser cache when only the app code changes, so that the Map Viewer loads faster after an update.

Bối cảnh: chunk Map Viewer là 1.270 kB, sát giới hạn cảnh báo 1.300 kB (đã nâng ở FE-25). Người dùng đồng ý tách ngày 30/12/2026.

## Phạm vi

**Làm:** `vite.config.ts`: `build.rolldownOptions.output.codeSplitting.groups` tách `maplibre-gl` và `terra-draw` thành chunk riêng; hạ `chunkSizeWarningLimit` từ 1300 xuống 1024 (maplibre-gl một mình khoảng 990 kB).

**Không làm:** tải terra-draw muộn (chỉ khi mở tab Phân tích); đổi dependency.

## Acceptance Criteria

- [x] AC1: Build không còn cảnh báo kích thước chunk.
- [x] AC2: Trang legacy không tải chunk nào của map; trang Map Viewer tải `maplibre`, `terra-draw`, `MapView` riêng và chạy bình thường (thêm layer, vẽ vùng, tính NDVI).
- [x] AC3: Build trong Docker (`--target frontend-build`) thành công.

## Kết quả test

**Ngày 2026-12-30. Đạt.** `npm run build`: không cảnh báo. Chunk: `maplibre` 992,46 kB (gzip 263,01), `terra-draw` 142,93 kB (gzip 33,36), `MapView` 135,23 kB (gzip 46,64), `index` 121,81 kB (không đổi). Tổng gần như không đổi so với trước (1.269,78 kB một file). CSS của maplibre cũng thành file riêng (`maplibre-*.css`, 71,20 kB). Chrome trên bản build (`vite preview` cổng 15173, backend cổng 18000): **4/4** (legacy chỉ tải `index`; Map Viewer tải 3 chunk riêng; thêm raster, vẽ vùng, tính NDVI; không lỗi console). `docker build --target frontend-build`: thành công, cùng kích thước chunk; image đã xoá. Vitest 532 pass.

**Rollback:** `git revert` commit FE-33 (chỉ đổi `vite.config.ts`).
