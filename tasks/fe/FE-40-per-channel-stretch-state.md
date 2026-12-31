# FE-40: Style raster có khoảng stretch theo từng kênh (CR-11)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 120m |
| Phụ thuộc | BE-18 |
| Spec | `map-viewer-refinements-spec.md` §6.2, §6.3, §6.4, §6.5 |

## Mô tả

As a map user, I want every RGB channel to keep its own stretch range, so that presets and manual edits work band by band.

Bối cảnh: `RasterStyle` (`frontend/src/lib/rasterStyle.ts`) có một cặp `min`/`max` chung; `RasterStylePanel.vue` tải thống kê gộp các band (`statsBands`). Task này đổi phần logic thuần và luồng thống kê; giao diện mới ở FE-41.

## Phạm vi

**Làm:**
1. `lib/rasterStyle.ts`:
   - Khoảng theo kênh (một mỗi kênh, RGB 3, mode khác 1; `null` khi chưa biết) thay cho `min`/`max` chung.
   - `withPreset` nhận thống kê theo band và đặt khoảng cho mọi kênh từ thống kê của band của kênh đó; `applyStats` tương tự.
   - `withMin`/`withMax` nhận chỉ số kênh, chỉ đổi kênh đó, preset → `custom`, `min < max` riêng từng kênh.
   - `availablePresets`: bỏ `none`; `custom` chỉ có khi preset hiện tại là `custom` (spec §6.5). Giữ `none` trong kiểu và `withPreset` để bật lại sau.
   - `styledTileUrl`: `min=a,b,c&max=x,y,z` (một số mỗi kênh), thứ tự tham số giữ nguyên.
   - `effectiveRequest` (Palette không có bảng màu → Gray band 1 P2–98) dùng thống kê band 1.
2. `lib/rasterStyleView.ts`: khoảng hiển thị theo kênh (kể cả "Mặc định" lấy từ `metadata.render.stretch`, 8-bit → 0–255), histogram/miền slider/dtype theo band của kênh.
3. Câu mô tả preset (spec §6.5) trong `lib/rasterStyleMessages.ts`, theo preset, số kênh, và "Mặc định" 8-bit hay không.
4. Thống kê theo band: một request `/stats?bands=N` cho mỗi band khác nhau đang dùng, song song, mỗi request có `AbortController`, chỉ giữ lần cuối; trạng thái tải/lỗi gộp; "Thử lại" tải lại band lỗi. Đặt logic gộp trạng thái trong module thuần để test.
5. `RasterStylePanel.vue`: dùng API mới với kênh đang chọn cố định là kênh đầu (chưa có hàng "Chỉnh"; FE-41 thêm). Giao diện còn lại không đổi.
6. `useLayers.spec.ts`: đổi basemap giữ style nhiều khoảng; debounce và `commitStyle` như cũ.
7. Đo và ghi: trên tổ hợp lúc upload của 1–2 raster mẫu, khoảng P2–98 từng band so với `metadata.render.stretch` (spec §9 #5).

**Không làm:**
- Hàng "Chỉnh", câu mô tả trên giao diện, nhãn truy cập mới (FE-41).

## Acceptance Criteria

- [x] AC1: Preset trên RGB cho mỗi kênh khoảng theo band của kênh; band trùng nhau (R = G) cho cùng khoảng ban đầu nhưng chỉnh riêng được. — Vitest TC-FE40-01 (`rasterStyle.spec.ts`): mỗi kênh lấy khoảng của band mình; `[2,2,2]` cho ba khoảng bằng nhau nhưng là ba đối tượng riêng.
- [x] AC2: Chỉnh tay một kênh chỉ đổi kênh đó, preset → Tùy chỉnh; `min < max` từng kênh; kẹp ±1e38. — Vitest TC-FE40-02/03: chỉ kênh được sửa đổi, preset `custom`, `min < max` từng kênh, kẹp ±1e38. Chrome: gõ Min 600 → `min=600,500,500`.
- [x] AC3: URL tile: RGB 3 số, mode 1 band 1 số, "Mặc định" vẫn đúng URL mặc định; style bằng nhau cho URL bằng nhau. — Vitest: `min=300,400,500&max=…` (RGB), 1 số (Gray), "Mặc định" = URL mặc định, kênh chưa có khoảng thì không có `min`/`max`. Chrome: URL khớp.
- [x] AC4: Danh sách preset không có `none`; `custom` chỉ khi đang là `custom`. — Vitest TC-FE40-04; Chrome: danh sách `Mặc định, Min–Max, P2–98, Mean ± 2σ`, thêm `Tùy chỉnh` sau khi gõ tay.
- [x] AC5: Thống kê tải theo band, đổi band liên tục chỉ giữ request cuối; lỗi một band → trạng thái lỗi, Thử lại chỉ tải band lỗi. — Vitest `statsLoad.spec.ts`; Chrome: mở panel → 3 request `/stats?bands=1|2|3`, đổi R sang band 4 → chỉ `bands=4`; chặn `bands=2` → lỗi + "Thử lại", bấm chỉ tải `bands=2`.
- [x] AC6: Câu mô tả đúng preset, số kênh, 8-bit (Vitest). — Vitest `presetDescription` (mọi preset × RGB/1 band × 8-bit).
- [x] AC7: Đổi basemap/thứ tự/ẩn hiện giữ khoảng của mọi kênh; Vitest và build pass. — Vitest TC-FE40-07 (3 khoảng giữ nguyên sau đổi basemap); `npm run test` 637/637, `npm run build` pass, không cảnh báo kích thước.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE40-01 | Auto | AC1 | Metadata RGB, thống kê giả 3 band | `withPreset('p2_98')`; bands `[1,1,2]` | Khoảng theo band; R và G bằng nhau ban đầu |
| TC-FE40-02 | Auto | AC2 | Style RGB P2–98 | `withMin(kênh 1, …)`; kéo vượt max | Chỉ kênh 1 đổi; preset `custom`; `min < max` |
| TC-FE40-03 | Auto | AC3 | — | `styledTileUrl` cho RGB, Gray, Mặc định | Tham số đúng thứ tự; 3/1 số; URL mặc định không đổi |
| TC-FE40-04 | Auto | AC4 | — | `availablePresets` khi preset `p2_98` và `custom` | Không có `none`; `custom` chỉ ở ca sau |
| TC-FE40-05 | Auto | AC5 | Hàm gộp trạng thái thống kê | Một band lỗi, một band tải xong | Trạng thái `error`; danh sách band cần tải lại đúng |
| TC-FE40-06 | Auto | AC6 | — | Câu mô tả cho mọi preset × (RGB, 1 band) × (8-bit, khác) | Đúng spec §6.5 |
| TC-FE40-07 | Auto | AC7 | Map giả | Đổi basemap khi style có 3 khoảng | Source thêm lại với URL 3 khoảng |
| TC-FE40-08 | Manual | AC3, AC5 | Chrome, raster RGB uint16 | Chọn P2–98, đổi band R, xem request | 1 request `/stats` mỗi band mới; URL tile 3 số; ảnh đổi đúng |

## Ghi chú / Rủi ro

- Kiểu `RasterStyle` đổi nên mọi chỗ dùng `min`/`max` cũ phải sửa cùng lúc (`rasterStyleView.ts`, `RasterStylePanel.vue`, test). `vue-tsc` bắt chỗ sót.

## Kết quả test

**2026-12-31.**

- `npm run test` (frontend): 48 file, **637 passed**. `npm run build`: pass, không cảnh báo kích thước chunk. `vue-tsc` không lỗi.
- Test mới: `rasterStyle.spec.ts` (khối "stretch per channel", TC-FE40-01..06), `statsLoad.spec.ts` (TC-FE40-05), `rasterStyleMessages.spec.ts` (câu mô tả), `useLayers.spec.ts` (TC-FE40-07); các test cũ đổi sang `ranges`.
- **Đo P2–98 từng band so với `metadata.render.stretch`** (mục 7, spec §9 #5), backend dev cổng 18000, storage tạm, `geotiff_4band_scaled.tif` và `geotiff_4band_ndvi_known.tif` (uint16, 4 band). Upload chọn `rgb`, bands `[3,2,1]`, `source: description`; `stretch[i]` ứng với `render.bands[i]`:

  | Raster | Band | `/stats` P2–98 | `render.stretch` |
  |---|---|---|---|
  | scaled | 3 | 0–4000 | 0–4000 (kênh R) |
  | scaled | 2 | 500–501 | 500–501 (kênh G) |
  | scaled | 1 | 500–501 | 500–501 (kênh B) |
  | ndvi_known | 3 | 0–3000 | 0–3000 (kênh R) |
  | ndvi_known | 2 / 1 | 500–501 | 500–501 |

  Khớp từng kênh, nên "Mặc định" và P2–98 trên đúng tổ hợp upload cho cùng khoảng.
- **TC-FE40-08 (Chrome thật, `launchPersistentContext`, backend 18000, Vite 15173, `geotiff_4band_scaled.tif`): đạt.** Mở panel → 3 request `/stats` (band 1, 2, 3). Chọn P2–98 → tile `bands=3,2,1&min=0,500,500&max=4000,501,501`. Đổi R sang 1 → `bands=1,2,1&min=500,500,500&max=501,501,501`, không request mới (cache). Đổi R sang 4 → chỉ `/stats?bands=4`, URL `min=0,500,500&max=5500,501,501`. Gõ Min 600 → `min=600,500,500`, preset thành "Tùy chỉnh". Chặn `bands=2`: panel báo "Không tải được thống kê." kèm "Thử lại", ô Stretch bị khóa; bấm Thử lại chỉ gửi `bands=2`, lỗi biến mất.
- **Lỗi tìm được khi kiểm Chrome, đã sửa:** đổi band sang band đã có thống kê trong cache thì không có request nào kết thúc để điền khoảng, style kẹt ở `ranges: null` (URL không có `min/max`, thanh trượt khóa). `RasterStylePanel.vue` giờ có watcher điền từ cache khi style đang chờ thống kê mà các band của nó đã đủ.
- Chưa làm (đúng phạm vi): hàng "Chỉnh", câu mô tả và nhãn truy cập mới là FE-41. Panel hiện sửa kênh đầu (R trong RGB). Danh sách preset ẩn "Không stretch" và chỉ có "Tùy chỉnh" khi đang chỉnh tay; ghi chú thêm: style cũ đang ở `none` hiện là "Tùy chỉnh".
- Đã dọn: container `claude-fe40-backend`, tiến trình Vite 15173, storage và thư mục `playwright-core` trong `%TEMP%`; cổng 18000/15173 trống. Profile Chrome cố định `%LOCALAPPDATA%\claude-chrome\test-fe40` giữ lại.
