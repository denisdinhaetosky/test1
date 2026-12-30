# FE-23: State style của vector layer và áp lên map (CR-08)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 60m |
| Phụ thuộc | FE-18 (dòng layer), FE-21 (mẫu cập nhật definition khi đổi style) |
| Spec | `vector-style-control-spec.md` §3, §4, §5, §6.1 |

## Mô tả

As a map user, I want each vector layer to keep its own colour, line width, point size and fill opacity, so that the map shows my choice right away and keeps it when I switch basemap or reorder layers.

Bối cảnh: màu vector được tự gán bằng `nextVectorColor` và truyền vào `vectorDefinition`; độ dày, cỡ điểm, độ đục vùng tô là hằng trong `layerStyles.ts` (`VECTOR_FILL_RATIO`). `useLayers` chỉ đổi paint cho Opacity. Task này chỉ làm phần logic và đồng bộ map; giao diện ở FE-24.

## Phạm vi

**Làm:**
1. Module thuần `frontend/src/lib/vectorStyle.ts`: `VectorStyle`, `VECTOR_PALETTE` (8 mã + tên, spec §4.1), `defaultVectorStyle(color)`, `isDefaultVectorStyle(style, defaultColor)`, kẹp giá trị theo spec §4.2, `isHexColor`, `vectorStylePaint(layer)` → `PaintChange[]` (màu, độ dày, cỡ điểm, độ đục vùng tô × Opacity).
2. `layerStack.ts`: `LogicalLayer.vectorStyle?` và `defaultColor?`; `setVectorStyle(layers, id, patch)`; `VECTOR_COLORS` = mã của `VECTOR_PALETTE` (nếu quyết định spec §3 #5 được xác nhận); `nextVectorColor` tính theo màu hiện tại của layer.
3. `layerStyles.ts`: `vectorDefinition(meta, style)` dựng paint từ style; `opacityPaint` cho vector dùng `fillOpacity` của style.
4. `map/layerSync.ts`: hàm áp danh sách `PaintChange` (dùng lại cách áp Opacity hiện có nếu phù hợp).
5. `useLayers.ts`: `setVectorStyle(id, patch)` cập nhật layer, definition (để `flush` sau đổi basemap dùng style hiện tại) và paint trên map; `resetVectorStyle(id)`; `color` của layer (ô màu ở dòng) đi theo style.
6. Vitest cho mọi điểm trên.

**Không làm:**
- Giao diện (FE-24); ghi nhớ style; đổi raster.

## Yêu cầu kỹ thuật

- Style mặc định cho ra paint **giống hệt** hiện tại (line 2, viền 1,5, bán kính 5, tô 0,25 × Opacity, viền điểm trắng).
- Đổi style chỉ gọi `setPaintProperty`, không xoá/tạo lại source hay style-layer.
- Giá trị ngoài khoảng bị kẹp; màu không phải `#rrggbb` bị bỏ qua (giữ màu cũ).

## Acceptance Criteria

- [ ] AC1: Thêm vector với style mặc định: definition và paint giống trước CR-08 (so từng thuộc tính).
- [ ] AC2: `setVectorStyle` đổi màu áp lên cả 4 style-layer (fill, outline, line, circle) và ô màu của layer; độ dày, cỡ điểm, độ đục vùng tô áp đúng spec §4.2.
- [ ] AC3: Opacity của layer và độ đục vùng tô kết hợp đúng, đổi theo thứ tự nào cũng vậy.
- [ ] AC4: Sau đổi basemap (overlay thêm lại), paint dùng style hiện tại.
- [ ] AC5: Khôi phục về màu tự gán và giá trị mặc định; `isDefaultVectorStyle` đúng.
- [ ] AC6: 8 màu của bảng đạt ≥ 3:1 với 4 nền sáng và nền tối ở spec §4.1 (Vitest tính tương phản).
- [ ] AC7: Vitest và build pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE23-01 | Auto | AC1 | — | `vectorDefinition` với style mặc định | Paint giống bản trước CR-08 |
| TC-FE23-02 | Auto | AC2 | Map giả | `setVectorStyle({ color })` | 4 style-layer đổi màu; `layer.color` đổi; không `removeSource`/`addLayer` |
| TC-FE23-03 | Auto | AC2 | Map giả | Đổi `lineWidth` 4, `pointRadius` 8, `fillOpacity` 0,5 | `line-width` 4, viền 3, `circle-radius` 8, `fill-opacity` 0,5 × Opacity |
| TC-FE23-04 | Auto | AC2 | — | Giá trị ngoài khoảng; màu `red`, `#12345` | Kẹp; màu sai bị bỏ qua |
| TC-FE23-05 | Auto | AC3 | Map giả | Opacity 0,5 rồi tô 0,4; và ngược lại | `fill-opacity` 0,2 cả hai lần |
| TC-FE23-06 | Auto | AC4 | Map giả có đổi basemap (như test CR-05) | Đổi màu, đổi basemap | Overlay thêm lại với màu mới |
| TC-FE23-07 | Auto | AC5 | — | Đổi style rồi khôi phục | Về mặc định; `isDefaultVectorStyle` true |
| TC-FE23-08 | Auto | AC6 | — | Tương phản 8 màu với `#f2f3f0`, `#f8f4f0`, `#f2efe9`, `#f3f4f6`, `#0c0c0c` | Mọi cặp ≥ 3:1 |
| TC-FE23-09 | Auto | AC2 | — | `nextVectorColor` khi một layer đã đổi sang màu thứ 2 của bảng | Bỏ qua màu đang được dùng |
| TC-FE23-10 | Auto | AC7 | — | `npm run test`, `npm run build` | Pass |

## Ghi chú / Rủi ro

- Nếu quyết định spec §3 #5 không được xác nhận: giữ `VECTOR_COLORS` cũ cho màu tự gán, bảng 8 màu chỉ dùng trong ô chọn màu.

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
