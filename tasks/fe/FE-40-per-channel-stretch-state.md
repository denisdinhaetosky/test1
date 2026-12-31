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

- [ ] AC1: Preset trên RGB cho mỗi kênh khoảng theo band của kênh; band trùng nhau (R = G) cho cùng khoảng ban đầu nhưng chỉnh riêng được.
- [ ] AC2: Chỉnh tay một kênh chỉ đổi kênh đó, preset → Tùy chỉnh; `min < max` từng kênh; kẹp ±1e38.
- [ ] AC3: URL tile: RGB 3 số, mode 1 band 1 số, "Mặc định" vẫn đúng URL mặc định; style bằng nhau cho URL bằng nhau.
- [ ] AC4: Danh sách preset không có `none`; `custom` chỉ khi đang là `custom`.
- [ ] AC5: Thống kê tải theo band, đổi band liên tục chỉ giữ request cuối; lỗi một band → trạng thái lỗi, Thử lại chỉ tải band lỗi.
- [ ] AC6: Câu mô tả đúng preset, số kênh, 8-bit (Vitest).
- [ ] AC7: Đổi basemap/thứ tự/ẩn hiện giữ khoảng của mọi kênh; Vitest và build pass.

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

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
