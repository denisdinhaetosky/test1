# Map Viewer — Đặc tả layer kết quả phân tích (CR-10)

**Ngày:** 31/12/2026  
**Trạng thái:** đã tách task, chưa làm. Làm trên nhánh `sprint4`, sau CR-09.  
**Bối cảnh:** CR-09 tính NDVI trong vùng và chỉ hiện số liệu trong tab "Phân tích". Kết quả không có gì trên map; vùng vẽ chỉ là đồ hoạ của terra-draw, không phải layer. Spec CR-09 §11 chỉ ghi "lớp màu NDVI" dạng raster để sau, không có layer vector kết quả.  
**Yêu cầu (người dùng, 31/12/2026):** mỗi lần tính (NDVI bây giờ, chỉ số khác sau này), ngoài số liệu còn phải tạo một layer vector phủ vùng đã tính để thể hiện kết quả trên map.  
**Phạm vi:** Map Viewer (route `/`). Raster Viewer cũ không đổi.

Tài liệu này bổ sung [`region-index-analysis-spec.md`](region-index-analysis-spec.md) (CR-09) và dùng lại mô hình layer của CR-04 ([`map-viewer-upgrade-spec.md`](map-viewer-upgrade-spec.md)), style vector của CR-08 ([`vector-style-control-spec.md`](vector-style-control-spec.md)).

## 1. Mục tiêu

1. Mỗi lần tính thành công tự tạo một layer vector kết quả: một polygon đúng bằng vùng đã tính, thuộc tính là kết quả, màu tô theo giá trị mean.
2. Layer kết quả dùng được như layer vector khác: bật/tắt, độ mờ, thứ tự, style, phóng tới, gỡ khỏi map, giữ khi đổi basemap.
3. Click vào layer kết quả trên map mở popup hiện giá trị; cùng nội dung đọc được bằng bàn phím trong dòng layer.

## 2. Phạm vi

**Làm:**
- Backend: response `POST /api/rasters/{id}/analysis/index` trả thêm geometry của vùng đã tính.
- Frontend: layer kết quả (source GeoJSON trong bộ nhớ), tự tạo sau khi tính, đặt tên và màu; popup khi click; bản tóm tắt trong dòng layer mở rộng.
- Mockup: dòng layer kết quả, popup, bản tóm tắt.

**Không làm:**
- Lưu layer kết quả lên server, tải lại sau khi tải lại trang, xuất file.
- Popup thuộc tính cho layer vector thường (dataset đã upload).
- Chia vùng thành nhiều polygon theo ngưỡng (polygon hoá raster chỉ số).
- Lớp màu raster NDVI (vẫn là mục để sau của CR-09 §11).
- Tô màu theo dữ liệu (data-driven) hay chú giải (legend) riêng cho layer kết quả.
- Màu viền riêng khác màu tô cho vector style.

## 3. Quyết định đã chốt (31/12/2026)

| # | Chủ đề | Quyết định |
|---|---|---|
| 1 | Layer thể hiện gì | Một polygon đúng bằng vùng đã tính (Polygon hoặc MultiPolygon, giữ lỗ). Thuộc tính là kết quả (mục 5). Màu tô lấy từ ramp của chỉ số tại giá trị mean (mục 6). Không chia theo ngưỡng |
| 2 | Lưu trữ | Chỉ trong phiên, không lưu lên server. Tải lại trang thì mất (như vùng vẽ, style CR-07/CR-08). Đổi basemap thì giữ |
| 3 | Khi nào tạo | Tự động sau **mỗi** lần tính thành công; là một phần bắt buộc của việc tính. Không có nút riêng. Lỗi, huỷ, request bị thay bằng request mới → không tạo |
| 4 | Popup | Có. Click vào layer kết quả mở popup hiện giá trị |
| 5 | Tính lại cùng đầu vào | Cùng `analysisKey` (raster, band, scale/offset, vùng) với một layer kết quả **còn trên map** → cập nhật layer đó (dữ liệu, thời điểm tính), giữ vị trí, hiện/ẩn, độ mờ, style. Đầu vào khác hoặc layer cũ đã bị gỡ → tạo layer mới |
| 6 | Phạm vi popup | Chỉ layer kết quả. Layer vector thường không có popup |
| 7 | Tương phản màu | Màu theo ramp có thể dưới 3:1 trên basemap (ví dụ màu vàng của NDVI 0–0,2 trên nền sáng). Chấp nhận, ghi là giới hạn; người dùng đổi màu được ở khối Style |
| 8 | Geometry | Backend trả geometry của vùng đã tính cho cả hai nguồn vùng (mục 4). Frontend không dùng geometry của MapLibre |
| 9 | Quy trình | Spec + task trước, mockup SH-06 duyệt trước FE-35. BE-15, FE-34 không chờ mockup |

## 4. Geometry của vùng (BE-15)

- Response `POST /api/rasters/{id}/analysis/index` thêm `region.geometry`: GeoJSON `Polygon` hoặc `MultiPolygon`, WGS84, **cùng kiểu với vùng nhận được**, toạ độ 2 chiều (bỏ toạ độ thứ ba), **trước** khi densify.
- Nguồn `geometry`: trả lại geometry đã kiểm tra từ request. Nguồn `vectorFeature`: geometry gốc của feature trong `data.geojson`.
- Các trường khác của response không đổi. Request không đổi.
- Payload lớn nhất bị chặn bởi `MAX_ANALYSIS_VERTICES` (100 000 đỉnh) đã có.

## 5. Layer kết quả (FE-34)

### 5.1. Mô hình

- `LogicalLayer` vẫn `kind: 'vector'`, thêm trường `result` (chỉ có ở layer kết quả) chứa `analysisKey`, chỉ số, bản tóm tắt cho dòng layer và popup. Không thêm `LayerKind` mới (mọi chỗ rẽ nhánh theo `kind` giữ nguyên).
- `datasetId` = `result-{n}` (n tăng dần trong phiên). Không bao giờ gửi lên API. Không trùng id dataset thật (UUID).
- Source: `{ type: 'geojson', data: FeatureCollection }` trong bộ nhớ, một feature, `id = 0`. Style layer như vector thường (`vectorDefinition` nhận thêm dữ liệu trong bộ nhớ thay cho URL), nên đổi basemap tự thêm lại như mọi overlay.
- `bounds` = khung bao của geometry. `geometryTypes` = `[geometry.type]`.
- Layer mới nằm trên cùng các overlay (như layer mới khác); vùng vẽ và lớp tô feature đang chọn vẫn nằm trên nó (quy tắc CR-09 §7.1).

### 5.2. Tên

`{Tên chỉ số} · {nhãn vùng} · {tên raster}`, ví dụ `NDVI · Vùng 1 · sentinel2_small.tif`. Nhãn vùng như thẻ kết quả CR-09 ("Vùng 2", nhãn feature hoặc "Feature 5"). Trùng tên với layer kết quả khác đang có → thêm ` (2)`, ` (3)`…

### 5.3. Thuộc tính của feature

Phẳng (không lồng), để popup và dữ liệu đọc dễ; tên trường không phụ thuộc chỉ số:

| Nhóm | Trường |
|---|---|
| Chỉ số | `index`, `indexName` |
| Đầu vào | `rasterId`, `rasterName`, `bandRed`, `bandNir` (theo vai trò của chỉ số), `scaleRed`, `offsetRed`, `scaleSourceRed`… |
| Vùng | `regionLabel`, `regionSource` (`drawn` \| `feature`), `vectorId`, `fid` (khi nguồn là feature) |
| Kết quả | `mean`, `median`, `min`, `max`, `std`, `p10`, `p90`, `pixelsValid`, `pixelsInRegion`, `regionAreaM2`, `validAreaM2`, `coverage`, `outOfRange`, `estimated`, `class_{id}` (% theo lớp ngưỡng) |
| Thời điểm | `computedAt` (ISO 8601) |

### 5.4. Những nơi phải loại layer kết quả

- Chọn feature từ vector layer (CR-09 §7.3, `featurePick.ts`): layer kết quả không có dataset trên server, `GET /features` và `vectorFeature` sẽ lỗi.
- Trạng thái "đã thêm" của tab Dataset và mọi nơi gọi API theo `datasetId`.
- Phân tích không lấy layer kết quả làm nguồn vùng. Muốn tính lại thì dùng vùng gốc.

### 5.5. Vòng đời

- Layer kết quả là **ảnh chụp lúc tính**. Sửa/xoá vùng vẽ, bỏ chọn feature, gỡ raster, đổi band hay scale/offset đều không đổi layer kết quả và không đánh dấu "đã cũ".
- Gỡ bằng menu ⋯ → mất hẳn (không có dataset để thêm lại); không hỏi xác nhận, như layer khác.
- Không giới hạn số layer kết quả.

## 6. Màu

- Bảng hiển thị theo chỉ số ở frontend (module thuần): `ndvi → { ramp: 'rdylgn', min: −1, max: 1 }`. Chỉ số mới thêm một dòng.
- Màu tô = `colorAt(stops, (mean − min) / (max − min))` kẹp trong [0, 1], ramp lấy từ `GET /api/render/ramps` (`useRamps`, như histogram của CR-09).
- Ramp chưa tải được → màu kế tiếp trong bảng 8 màu CR-08 (`nextVectorColor`).
- Màu này là `color` và `defaultColor` của layer: khối Style đổi được, "Khôi phục mặc định" về màu theo ramp.
- Tính lại cùng đầu vào (§3 #5) không đổi màu người dùng đã chọn.

## 7. Giao diện (FE-35, theo mockup SH-06)

### 7.1. Dòng layer

- Dòng phụ: `Kết quả NDVI · mean 0,54` thay cho "Vector"; thêm "ước lượng" khi `estimated`.
- Dòng mở rộng: khối **Kết quả** (cùng nội dung popup, mục 7.2) đặt trên khối Style. Đây là đường bàn phím để đọc giá trị.

### 7.2. Popup

- **Mở:** click chuột trên map khi không ở chế độ vẽ, sửa vùng hay chọn feature. Lấy mọi layer kết quả **đang hiện** dưới điểm click (`queryRenderedFeatures` trên lớp tô), theo thứ tự layer từ trên xuống. Không có layer kết quả dưới điểm click → không mở (popup đang mở thì đóng).
- Con trỏ đổi thành `pointer` khi rê trên layer kết quả (chỉ khi không ở chế độ khác).
- **Nội dung mỗi kết quả:** tên layer; chỉ số; raster; band Red/NIR; mean, median, min, max; pixel hợp lệ / pixel trong vùng; diện tích hợp lệ (ha); tỷ lệ theo lớp; nhãn "ước lượng", cảnh báo `outOfRange`, cảnh báo `coverage < 0,95` như thẻ kết quả CR-09. Định dạng số `vi-VN`, `tabular-nums`, dùng lại hàm định dạng của `lib/analysis.ts`.
- Nhiều kết quả → danh sách, giới hạn chiều cao, cuộn được.
- **Đóng:** nút × (có nhãn), Esc, click chỗ trống trên map, bật chế độ vẽ/chọn feature, đổi basemap. Layer trong popup bị gỡ hoặc ẩn → bỏ mục đó; hết mục thì đóng.
- **Vị trí:** neo vào điểm click, đi theo khi kéo/zoom map; dùng `popoverPlacement` có sẵn để không tràn màn hình; giao diện `mv-float`, hai theme. Không thêm dependency.
- Không lấy focus khi mở (mở bằng chuột). Popup là vùng có nhãn (`role="dialog"`, không modal, `aria-labelledby`).

## 8. Không đổi

- Request của API tính chỉ số; các trường đang có của response.
- Tab Phân tích CR-09: thẻ kết quả, quy tắc "đã cũ", chọn raster/band/vùng.
- Layer vector thường (không popup, dòng phụ "Vector"), layer raster, đổi basemap, style CR-07/CR-08, storage.

## 9. Rủi ro và cách giảm

| Rủi ro | Cách giảm |
|---|---|
| Layer kết quả lọt vào nơi gọi API theo `datasetId` | Mục 5.4; test Vitest cho bộ lọc; kiểm trên Chrome danh sách chọn feature |
| Click popup xung đột chế độ vẽ/chọn feature | Popup chỉ chạy khi không ở chế độ nào khác (một chế độ tương tác tại một thời điểm, CR-09 §9) |
| Geometry lớn làm response và layer nặng | Đã chặn ở `MAX_ANALYSIS_VERTICES`; đo với feature nhiều đỉnh nhất trong mẫu |
| Màu ramp tương phản thấp | Quyết định #7: ghi giới hạn; đổi màu ở khối Style |
| Đổi basemap mất layer kết quả | Source trong bộ nhớ nằm trong `definitions` của `useLayers`, được thêm lại như overlay khác; test với map giả |
| Nhiều layer chồng nhau khó đọc | Popup liệt kê mọi kết quả tại điểm click |

**Rollback:** revert các commit CR-10. Không có dữ liệu lưu trên server; trường `region.geometry` mới trong response bị client cũ bỏ qua.

## 10. Tiêu chí nghiệm thu CR-10

- [ ] 1. Tính thành công (vùng vẽ và feature vector) → có layer kết quả trên cùng các overlay, đúng hình vùng (kể cả lỗ, MultiPolygon), dưới vùng vẽ; lỗi/huỷ không tạo layer.
- [ ] 2. Tên, màu theo mean trên ramp, thuộc tính đúng mục 5.2, 5.3, 6.
- [ ] 3. Tính lại cùng đầu vào cập nhật layer cũ (giữ thứ tự, hiện/ẩn, độ mờ, style); đầu vào khác tạo layer mới.
- [ ] 4. Bật/tắt, độ mờ, thứ tự, style, phóng tới, gỡ chạy như layer vector; đổi basemap qua mọi nền giữ layer kết quả; tải lại trang thì mất.
- [ ] 5. Layer kết quả không có trong danh sách chọn feature, không gây request API theo `datasetId` giả.
- [ ] 6. Popup mở, liệt kê nhiều kết quả, đóng đúng mục 7.2; không mở khi đang vẽ/chọn feature.
- [ ] 7. Bàn phím: khối Kết quả trong dòng layer mở rộng; nhãn và focus đúng; axe không có lỗi `serious`/`critical` trên dòng layer kết quả và popup; hai theme; viewport 1366×768 và 1920×1080.
- [ ] 8. pytest, Vitest, build pass; CR-09 (tab Phân tích), layer vector/raster thường, đổi basemap không đổi.
- [ ] 9. README có mục layer kết quả và giới hạn (chỉ trong phiên, tương phản màu).

## 11. Task (thứ tự chung ở `tasks/README.md` §2 và §7.9)

| # | ID | Task | Ước lượng | Phụ thuộc |
|---|---|---|---|---|
| 1 | BE-15 | `region.geometry` trong response tính chỉ số | 45m | BE-13 |
| 2 | SH-06 | Mockup dòng layer kết quả, popup, khối Kết quả | 75m | — |
| 3 | FE-34 | Layer kết quả: source trong bộ nhớ, tự tạo, tên, màu, thuộc tính, loại khỏi chọn feature | 150m | BE-15 |
| 4 | FE-35 | Popup khi click và khối Kết quả trong dòng layer | 150m | FE-34, mockup SH-06 duyệt |
| 5 | INT-06 | Regression, README, nghiệm thu CR-10 | 90m | tất cả |

Tổng ~510 phút ≈ 8,5 giờ, chưa tính thời gian chờ duyệt mockup. BE-15 và SH-06 làm song song; FE-34 không chờ mockup.
