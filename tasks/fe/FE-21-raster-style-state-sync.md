# FE-21: State style của raster layer và đồng bộ URL tile (CR-07)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 120m |
| Phụ thuộc | BE-09, BE-10 (làm được trong lúc chờ duyệt mockup SH-03; không cần giao diện CR-06) |
| Spec | `raster-style-control-spec.md` §4, §5, §8.1 |

## Mô tả

As a map user, I want each raster layer to remember the style I chose and the map to load tiles for that style, so that my changes show up and survive basemap switches without extra steps.

Bối cảnh: `rasterDefinition` (`layerStyles.ts`) dựng source với `map.tileUrlTemplate` cố định; `useLayers.flush` thêm lại overlay từ definition sau khi đổi basemap (CR-05). Task này chỉ làm logic và đồng bộ map; giao diện ở FE-22.

## Phạm vi

**Làm:**
1. `frontend/src/lib/rasterStyle.ts` (thuần, không Vue/MapLibre):
   - Kiểu `RasterStyle`, `StretchPreset` (`default`, `minmax`, `p2_98`, `mean_std2`, `none`, `custom`), `RasterMode`.
   - `defaultStyle(meta)` theo spec §4.1 (ánh xạ mode upload).
   - `isUploadCombination(meta, style)`, `isDefaultStyle(meta, style)`.
   - `availablePresets(meta, style)` (có `default` chỉ khi trùng lúc upload).
   - `withMode`, `withBands`, `withRamp`, `withPreset(stats)`, `withMin`/`withMax` theo quy tắc spec §5.2–5.4 (giữ `min < max`, chuyển Custom).
   - `effectiveRequest(meta, style, stats)`: Palette trên file không colormap → Gray band 1 + P2–98 (spec §4.1).
   - `styledTileUrl(meta, style)`: style mặc định → đúng `map.tileUrlTemplate`; ngược lại thêm tham số theo thứ tự cố định `mode, bands, min, max, ramp`.
   - Định dạng số theo dtype (spec §8.2).
2. `api.ts`: kiểu `RasterStats`, `Ramp`; `getRasterStats(id, bands, signal)`, `getRamps()`.
3. `layerStack.ts`: `LogicalLayer.style?: RasterStyle`; `setStyle(layers, id, style)`.
4. `layerSync.ts`: `applyStyle(map, layer, url)` gọi `setTiles([url])` khi URL khác URL hiện tại của source. Mở rộng `MapLike` (source có `setTiles`) và fake map trong test.
5. `useLayers.ts`: hàm `setStyle(id, style)` có debounce 300 ms + `commitStyle(id)` gửi ngay (dùng cho `change` của slider); `flush` sau đổi basemap dùng URL theo style hiện tại.
6. Vitest cho mọi hàm trên; `useLayers.spec.ts` có ca đổi basemap giữ style.
7. Kiểm tra nháy khi `setTiles` (Chrome thật qua `playwright-core`, gọi `setStyle` từ console/test hook tạm, không commit hook): ghi kết quả; nếu nháy rõ, đề xuất cách giữ tile cũ và hỏi trước khi làm (spec §10).

**Không làm:**
- Giao diện khối Style (FE-22).
- Ghi nhớ style vào `localStorage`.

## Yêu cầu kỹ thuật

- Mọi hàm của `rasterStyle.ts` trả object mới, giống `layerStack.ts`.
- Debounce dùng timer truyền vào được để test với fake timers; gỡ layer thì huỷ timer đang chờ.
- `getRasterStats` dùng `AbortController`; request cũ bị huỷ khi band đổi.

## Acceptance Criteria

- [x] AC1: `defaultStyle` đúng cho `rgb`, `rgba`, `gray`, `palette`, `fallback-gray`; `styledTileUrl(defaultStyle)` bằng đúng `map.tileUrlTemplate`.
- [x] AC2: Quy tắc đổi mode/band/ramp/preset/min/max đúng spec §5 (gồm `min < max`, Custom, "Mặc định" chỉ khi trùng upload).
- [x] AC3: Palette trên file không colormap → request Gray band 1 + P2–98, có cờ để UI hiện thông báo.
- [x] AC4: `applyStyle` chỉ gọi `setTiles` khi URL đổi; debounce 300 ms, `commitStyle` gửi ngay.
- [x] AC5: Đổi basemap: overlay thêm lại với URL theo style hiện tại.
- [x] AC6: Vitest và build pass; kết quả kiểm tra nháy được ghi lại.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE21-01 | Auto | AC1 | Metadata mẫu 5 mode | `defaultStyle`, `styledTileUrl` | Mode/band đúng; URL bằng template |
| TC-FE21-02 | Auto | AC2 | — | Đổi mode từ mặc định sang khác và quay lại | P2–98 rồi "Mặc định" |
| TC-FE21-03 | Auto | AC2 | Custom | Đổi band | Về P2–98 của band mới |
| TC-FE21-04 | Auto | AC2 | — | Gray → Color ramp cùng band; đổi ramp | Giữ min/max |
| TC-FE21-05 | Auto | AC2 | — | `withMin` > max; `withMax` < min | Kẹp `max − bước` / `min + bước`; preset Custom |
| TC-FE21-06 | Auto | AC3 | Stats `hasColormap: false` | Chọn Palette | Request gray band 1 P2–98, cờ thông báo bật |
| TC-FE21-07 | Auto | AC4 | Fake map, fake timers | `setStyle` 5 lần trong 200 ms; chờ 300 ms; `commitStyle` | 1 lần `setTiles` sau 300 ms; commit gọi ngay; URL không đổi → không gọi |
| TC-FE21-08 | Auto | AC5 | Fake map trong `useLayers.spec.ts` | Đặt style, mô phỏng đổi basemap (`style.load`) | Source mới có URL theo style |
| TC-FE21-09 | Auto | AC6 | — | `npm run test`, `npm run build` | Pass |
| TC-FE21-10 | Manual | AC6 | Chrome thật, raster lớn ở zoom 12 | Đổi style 3 lần, chụp màn hình liên tục | Ghi có/không nháy và thời gian tải lại |

## Ghi chú / Rủi ro

- Nếu MapLibre 6.23.1 `setTiles` gây nháy rõ, phương án hai source luân phiên làm `styleLayerIds` của layer thay đổi; cần kiểm lại `applyOrder` và hỏi người dùng trước khi mở rộng.

## Kết quả test

Ngày: 2026-12-30.

| Lệnh / kiểm tra | Kết quả |
|---|---|
| `npx vitest run` (frontend) | Pass: 21 file, 241 test (trước FE-21: 195 test). Mới: `rasterStyle.spec.ts` 34 test (TC-FE21-01..06), `layerSync.spec.ts` 3 test `applyStyle`, `useLayers.spec.ts` 9 test (TC-FE21-07, 08) |
| `npx vue-tsc --noEmit` | Không lỗi |
| `npm run build` | Pass |
| TC-FE21-10 (Chrome thật, `playwright-core`, backend cổng 18000, Vite cổng 15173; hook tạm đã gỡ, không commit) | Xem dưới |

TC-FE21-10, đo trên Chrome thật 1366 × 768, nền đã ẩn để canvas trong suốt, lấy mẫu độ phủ của canvas ở mọi sự kiện `render` sau khi đổi style:
- `sample-dem.tif` (float32, 1024 × 1024, zoom 12) và `Map250k-full-georef.tif` (RGB, 11516 × 8268, zoom 12). Mỗi file đổi style 3 lần (Color ramp inferno, Gray inverted, Color ramp spectral).
- Độ phủ canvas luôn bằng 1 ở mọi frame (nhỏ nhất = 1, 0 frame thấp hơn), tức là tile cũ vẫn hiện cho tới khi tile mới tải xong. **Không có nháy trắng**, nên không cần phương án hai source luân phiên.
- Tile mới tải xong sau khoảng 0,1 s (DEM nhỏ) và khoảng 0,25 s (ảnh RGB lớn).
- Debounce: gọi `setStyle` 5 lần liên tiếp không commit → 0 request tile trong 150 ms đầu, request đầu tiên ở +305 ms và là URL của lần gọi cuối (`min=-60`); 12 tile của style mới, không tile nào của style trung gian. Ảnh chụp cho thấy dải Viridis đúng.
- Lưu ý: `MapLibre 6.23.1 setTiles` cập nhật `source.tiles`, nên `applyStyle` so sánh URL hiện tại là đúng.
- Thử trên `USGS_one_meter...` (dữ liệu chỉ là dải hẹp) cho thấy tile ở nơi không có dữ liệu trong suốt (206 byte); không ảnh hưởng tới kết luận.

Ghi chú triển khai:
- `useLayers.setStyle(id, style, stats?)`: `stats` (tuỳ chọn) là thống kê band 1 để dựng URL khi chọn Palette trên file không có colormap. Truyền `null` để xoá thống kê đã lưu.
- Layer chỉ có `style` khi là raster; `setStyle` bỏ qua layer vector hoặc id không có.
- Đã bật Docker Desktop để chạy kiểm tra; container `fe21-backend` (của tôi) đã dừng, hai container của bạn không bị đụng tới.
