# Frontend — Progress

Thứ tự thực hiện. Đánh dấu `[x]` khi task đạt Definition of Done ([tasks/README.md §4](../README.md#4-definition-of-done-áp-dụng-cho-mọi-task)).

| Thứ tự tổng | Xong | ID | Task | Ước lượng | Phụ thuộc |
|---|---|---|---|---|---|
| 6 | [x] | [FE-01](FE-01-skeleton-api-tilemath.md) | Khung Vue, API client, `tileMath` + Vitest | 30m | SH-01 |
| 7 | [x] | [FE-02](FE-02-gallery-upload.md) | Gallery + upload | 40m | FE-01, BE-03 |
| 8 | [x] | [FE-03](FE-03-hover-preview.md) | Hover tile preview popover | 50m | FE-02, BE-04 |
| 9 | [x] | [FE-04](FE-04-tile-detail-page.md) | Tile detail page | 20m | FE-01, BE-04 |
| 10 | [x] | [FE-05](FE-05-detail-viewer-neighbor-tiles.md) | Detail viewer: tile lân cận, cuộn và kéo (CR-01) | 100m | FE-04, BE-04 |
| 12 | [x] | [FE-06](FE-06-upload-limit-view-button-tile-click.md) | Giới hạn upload 750 MB, nút View nổi bật, click tile để mở (CR-02) | 60m | FE-02, FE-03, BE-01 |
| 13 | [x] | [FE-07](FE-07-fallback-gray-notice.md) | Nhãn cảnh báo khi raster chỉ hiển thị band 1 (CR-03) | 20m | FE-02, FE-05, BE-02 |
| 19 | [x] | [FE-08](FE-08-routes-maplibre-homepage.md) | Tách route legacy, trang chủ MapLibre + OpenFreeMap (CR-04) | 75m | SH-02 |
| 20 | [x] | [FE-09](FE-09-upload-progress-raster-vector.md) | Upload raster + GeoJSON có thanh tiến độ và Hủy (CR-04) | 90m | FE-08, BE-05, BE-08 |
| 21 | [x] | [FE-10](FE-10-layer-state-maplibre-sync.md) | Layer state + đồng bộ MapLibre cho raster và vector (CR-04) | 150m | FE-08, BE-06, BE-07, BE-08 |
| 22 | [x] | [FE-11](FE-11-layer-panel-datasets.md) | Panel dataset đã lưu + Layer Manager (CR-04) | 90m | FE-09, FE-10 |
| 24 | [x] | [FE-12](FE-12-basemap-catalog.md) | Danh mục basemap, dựng style, ghi nhớ lựa chọn (CR-05) | 60m | FE-08 |
| 25 | [x] | [FE-13](FE-13-basemap-switch-mechanism.md) | Cơ chế đổi basemap, giữ overlay, xử lý lỗi (CR-05) | 150m | FE-10, FE-12 |
| 26 | [x] | [FE-14](FE-14-basemap-picker-ui.md) | Ô chọn basemap, trạng thái tải, banner, attribution (CR-05) | 75m | FE-11, FE-13 |
| 31 | [x] | [FE-21](FE-21-raster-style-state-sync.md) | State style của raster layer và đồng bộ URL tile (CR-07) | 120m | BE-09, BE-10 |
| 32 | [x] | [FE-15](FE-15-design-tokens-theme.md) | Design tokens hai theme, font, cơ chế đổi theme (CR-06) | 60m | SH-03 |
| 33 | [x] | [FE-16](FE-16-ui-components.md) | Bộ component dùng chung, gồm `UiSelect` (CR-06, CR-07) | 135m | FE-15, mockup đã duyệt |
| 34 | [x] | [FE-17](FE-17-layout-floating-panel.md) | Bố cục map-first, panel nổi có tab, theme toggle, control MapLibre, toast (CR-06) | 120m | FE-16 |
| 35 | [x] | [FE-18](FE-18-layer-tab.md) | Tab Layer: dòng gọn, menu ⋯, Opacity, dòng Basemap (CR-06) | 120m | FE-17 |
| 36 | [x] | [FE-22](FE-22-raster-style-panel.md) | Khối Style trong dòng raster layer (CR-07) | 150m | FE-18, FE-21 |
| 37 | [x] | [FE-19](FE-19-dataset-tab-upload-dragdrop.md) | Tab Dataset, nút Upload, kéo-thả, toast tiến độ (CR-06) | 150m | FE-17 |
| 38 | [x] | [FE-20](FE-20-basemap-picker-popover.md) | Basemap picker nổi với ảnh xem trước (CR-06) | 90m | FE-17, FE-18 |
| 39 | [x] | [FE-23](FE-23-vector-style-state-sync.md) | State style của vector layer và áp lên map (CR-08) | 60m | FE-18, FE-21 |
| 40 | [x] | [FE-24](FE-24-vector-style-panel.md) | Khối Style trong dòng vector layer (CR-08) | 90m | FE-23 |
| 47 | [x] | [FE-25](FE-25-draw-state-terra-draw.md) | `useDraw`: state vùng, terra-draw, đổi basemap, thứ tự lớp (CR-09) | 180m | SH-04, mockup duyệt |
| 48 | [x] | [FE-26](FE-26-draw-toolbar.md) | Toolbar vẽ (CR-09) | 120m | FE-25 |
| 49 | [x] | [FE-27](FE-27-vector-feature-pick.md) | Chọn polygon từ vector layer (CR-09) | 120m | BE-11, FE-25 |
| 50 | [x] | [FE-28](FE-28-analysis-tab.md) | Tab Phân tích: raster, band, scale/offset, vùng, kết quả (CR-09) | 210m | BE-13, FE-26, FE-27 |
| 51 | [ ] | [FE-29](FE-29-save-region-dataset.md) | Lưu vùng đã vẽ thành Dataset (CR-09) — **hoãn 30/12** | 60m | FE-26 |
| 54 | [x] | [FE-30](FE-30-rasters-for-region.md) | Danh sách raster theo vùng, tự chọn raster phủ vùng (CR-09) | 90m | FE-28, BE-14 |
| 55 | [x] | [FE-31](FE-31-zoom-to-selection.md) | Nút phóng tới raster và feature đang chọn trong tab Phân tích (CR-09) | 45m | FE-28, FE-30, BE-14 |
| 56 | [x] | [FE-32](FE-32-missing-band-validation.md) | Đánh dấu band Red/NIR còn thiếu (CR-09) | 45m | FE-28 |
| 57 | [x] | [FE-33](FE-33-split-map-chunks.md) | Tách maplibre-gl và terra-draw khỏi chunk Map Viewer (kỹ thuật) | 15m | — |
| 60 | [x] | [FE-34](FE-34-result-layer.md) | Layer kết quả tự tạo sau mỗi lần tính (CR-10) | 150m | BE-15 |
| 61 | [x] | [FE-35](FE-35-result-popup-row.md) | Popup giá trị pixel khi click layer kết quả (CR-10, bản 2) | 180m | FE-36, BE-17, FE-37, mockup SH-06 duyệt |
| 65 | [x] | [FE-36](FE-36-result-layer-zones.md) | Layer kết quả theo dải giá trị, ramp, viền vùng (CR-10, bản 2, sửa FE-34) | 150m | BE-16 |
| 66 | [x] | [FE-37](FE-37-result-style-legend.md) | Khối Kết quả, chú giải, Dải màu và Tô vùng trong dòng layer (CR-10, bản 2) | 120m | FE-36, mockup SH-06 duyệt |
| 69 | [x] | [FE-40](FE-40-per-channel-stretch-state.md) | Style raster có khoảng stretch theo từng kênh (CR-11) | 120m | BE-18 |
| 70 | [x] | [FE-38](FE-38-settings-camera-motion.md) | Mục Cài đặt và lựa chọn "Chuyển vị trí" (CR-11) | 120m | mockup SH-07 duyệt |
| 71 | [x] | [FE-39](FE-39-area-pixel-line.md) | Dòng diện tích và pixel chung cho kết quả phân tích (CR-11) | 60m | mockup SH-07 duyệt |
| 72 | [x] | [FE-41](FE-41-per-channel-stretch-panel.md) | Khối Style: hàng "Chỉnh", danh sách preset mới, câu mô tả (CR-11) | 120m | FE-40, mockup SH-07 duyệt |
| 76 | [x] | [FE-42](FE-42-band-order-notice.md) | Nhãn "màu ghép theo thứ tự band" (CR-12) | 60m | BE-19, mockup SH-07 duyệt |
| 77 | [x] | [FE-43](FE-43-result-layer-replace.md) | Tính lại cùng raster và vùng thì thay layer kết quả (CR-13) | 180m | FE-34, FE-35, FE-36 |

Tổng nhóm: ~2975 phút (140 + CR-01 100 + CR-02 60 + CR-03 20 + CR-04 405 + CR-05 285 + CR-06 660 + CR-07 285 + CR-08 150 + CR-09 870 + kỹ thuật FE-33 15); CR-10 thêm 300 phút. CR-09 870 gồm FE-29 60 (hoãn).

## Checklist

- [x] **FE-01** — Khung Vue, API client, `tileMath` + Vitest
- [x] **FE-02** — Gallery + upload
- [x] **FE-03** — Hover tile preview popover
- [x] **FE-04** — Tile detail page
- [x] **FE-05** — Detail viewer: tile lân cận, cuộn và kéo (CR-01)
- [x] **FE-06** — Giới hạn upload 750 MB, nút View nổi bật, click tile để mở (CR-02)
- [x] **FE-07** — Nhãn cảnh báo khi raster chỉ hiển thị band 1 (CR-03)
- [x] **FE-08** — Tách route legacy, trang chủ MapLibre + OpenFreeMap (CR-04)
- [x] **FE-09** — Upload raster + GeoJSON có thanh tiến độ và Hủy (CR-04)
- [x] **FE-10** — Layer state + đồng bộ MapLibre cho raster và vector (CR-04)
- [x] **FE-11** — Panel dataset đã lưu + Layer Manager (CR-04)
- [x] **FE-12** — Danh mục basemap, dựng style, ghi nhớ lựa chọn (CR-05)
- [x] **FE-13** — Cơ chế đổi basemap, giữ overlay, xử lý lỗi (CR-05)
- [x] **FE-14** — Ô chọn basemap, trạng thái tải, banner, attribution (CR-05)
- [x] **FE-21** — State style của raster layer và đồng bộ URL tile (CR-07)
- [x] **FE-15** — Design tokens hai theme, font, cơ chế đổi theme (CR-06)
- [x] **FE-16** — Bộ component dùng chung, gồm `UiSelect` (CR-06, CR-07)
- [x] **FE-17** — Bố cục map-first, panel nổi có tab, theme toggle, control MapLibre, toast (CR-06)
- [x] **FE-18** — Tab Layer: dòng gọn, menu ⋯, Opacity, dòng Basemap (CR-06)
- [x] **FE-22** — Khối Style trong dòng raster layer (CR-07)
- [x] **FE-19** — Tab Dataset, nút Upload, kéo-thả, toast tiến độ (CR-06)
- [x] **FE-20** — Basemap picker nổi với ảnh xem trước (CR-06)
- [x] **FE-23** — State style của vector layer và áp lên map (CR-08)
- [x] **FE-24** — Khối Style trong dòng vector layer (CR-08)
- [x] **FE-25** — `useDraw`: state vùng, terra-draw, đổi basemap, thứ tự lớp (CR-09)
- [x] **FE-26** — Toolbar vẽ (CR-09)
- [x] **FE-27** — Chọn polygon từ vector layer (CR-09)
- [x] **FE-28** — Tab Phân tích: raster, band, scale/offset, vùng, kết quả (CR-09)
- [ ] **FE-29** — Lưu vùng đã vẽ thành Dataset (CR-09) — hoãn 30/12
- [x] **FE-30** — Danh sách raster theo vùng, tự chọn raster phủ vùng (CR-09)
- [x] **FE-31** — Nút phóng tới raster và feature đang chọn trong tab Phân tích (CR-09)
- [x] **FE-32** — Đánh dấu band Red/NIR còn thiếu (CR-09)
- [x] **FE-33** — Tách maplibre-gl và terra-draw khỏi chunk Map Viewer (kỹ thuật)
- [x] **FE-34** — Layer kết quả tự tạo sau mỗi lần tính (CR-10)
- [x] **FE-36** — Layer kết quả theo dải giá trị, ramp, viền vùng (CR-10, bản 2)
- [x] **FE-37** — Khối Kết quả, chú giải, Dải màu và Tô vùng (CR-10, bản 2)
- [x] **FE-35** — Popup giá trị pixel khi click layer kết quả (CR-10, bản 2)
- [x] **FE-40** — Style raster có khoảng stretch theo từng kênh (CR-11)
- [x] **FE-38** — Mục Cài đặt và lựa chọn "Chuyển vị trí" (CR-11)
- [x] **FE-39** — Dòng diện tích và pixel chung cho kết quả phân tích (CR-11)
- [x] **FE-41** — Khối Style: hàng "Chỉnh", danh sách preset mới, câu mô tả (CR-11)
- [x] **FE-42** — Nhãn "màu ghép theo thứ tự band" (CR-12)
- [x] **FE-43** — Tính lại cùng raster và vùng thì thay layer kết quả (CR-13)

Lệnh test chung: `cd frontend && npm run test` (Vitest) + checklist thủ công trong từng task. Kiểm tra trên Chrome (bản mới nhất), viewport 1366×768 và 1920×1080.

## Ghi chú

_Ghi blocker, thay đổi phạm vi hoặc quyết định phát sinh tại đây._
- 2026-12-28 — Nghiệm thu FE-01..FE-04 bằng Chrome thật điều khiển bằng script: 27/27 mục đạt. Lỗi popover không bấm được View đã được sửa (xem FE-03).
- 2026-12-28 — CR-01: thêm FE-05, thay phần hiển thị 1 tile của FE-04 bằng khung nhìn trên toàn raster (xem [tasks/README.md §7](../README.md#7-change-requests)).
- 2026-12-28 — FE-05 xong: kiểm tra bằng Chrome thật điều khiển bằng script, 32/32 mục đạt; Vitest 58 test (xem FE-05).
- 2026-12-28 — CR-02: thêm FE-06 (giới hạn upload 750 MB, nút View dạng button, click tile để mở). Xem [tasks/README.md §7.2](../README.md#72-cr-02--upload-file-nặng-nút-view-click-tile).
- 2026-12-28 — FE-06 xong: Chrome thật điều khiển bằng script 8/8 mục đạt; pytest 112, Vitest 67 (xem FE-06).
- 2026-12-28 — CR-03 / FE-07 xong: nhãn cảnh báo cho raster `fallback-gray`; Vitest 71, build pass, kiểm tra bằng Chrome headless (xem FE-07).
- 2026-12-28 — CR-04 (Map Viewer): thêm FE-08..FE-11. Xem [tasks/README.md §7.3](../README.md#73-cr-04--map-viewer).
- 2026-12-29 — FE-11 xong: panel dataset đã lưu + Layer Manager; Vitest 161, build sạch, Chrome thật 46/47 (mục còn lại là lỗi đếm của script, đã kiểm lại). Không có link từ Map Viewer sang legacy theo từng dataset (xem FE-11). Chi tiết trong [FE-11](FE-11-layer-panel-datasets.md).
- 2026-12-29 — CR-05 (đổi basemap): thêm FE-12..FE-14. Xem [tasks/README.md §7.4](../README.md#74-cr-05--đổi-basemap).
- 2026-12-29 — FE-12 xong: danh mục basemap (`basemaps.ts`), dựng style, ghi nhớ lựa chọn; Vitest 173, build sạch. Chi tiết trong [FE-12](FE-12-basemap-catalog.md).
- 2026-12-29 — FE-13 xong (phần tự động): `basemapSwitcher.ts`, `ready` theo `style.load`, `useLayers` thêm lại overlay; Vitest 191, build sạch. TC-FE13-15 (Chrome thật) chạy cùng FE-14 vì cần ô chọn. Chi tiết trong [FE-13](FE-13-basemap-switch-mechanism.md).
- 2026-12-29 — FE-14 xong: `BasemapPicker.vue`, câu banner theo tên nền, attribution không thu gọn; Vitest 195, build sạch, Chrome thật 34/34 (gồm TC-FE13-15). Chi tiết trong [FE-14](FE-14-basemap-picker-ui.md).
- 2026-12-29 — CR-06 (thiết kế lại giao diện Map Viewer): thêm FE-15..FE-20. FE-16 trở đi chờ người dùng duyệt mockup của SH-03. Xem [tasks/README.md §7.5](../README.md#75-cr-06--thiết-kế-lại-giao-diện-map-viewer).
- 2026-12-29 — CR-07 (chỉnh hiển thị raster khi xem): thêm FE-21 (làm trong lúc chờ duyệt mockup) và FE-22 (sau FE-18); FE-16 thêm `UiSelect`. Xem [tasks/README.md §7.6](../README.md#76-cr-07--chỉnh-hiển-thị-raster-khi-xem).
- 2026-12-30 — CR-08 (chỉnh hiển thị vector khi xem): thêm FE-23 (state + áp paint) và FE-24 (khối Style vector). Làm trước INT-04. Xem [tasks/README.md §7.7](../README.md#77-cr-08--chỉnh-hiển-thị-vector-khi-xem).
- 2026-12-30 — CR-09 (chọn vùng và tính NDVI, nhánh `sprint4`): thêm FE-25..FE-29 (sau khi SH-04 đạt và mockup SH-05 được duyệt). Xem [tasks/README.md §7.8](../README.md#78-cr-09--chọn-vùng-và-tính-ndvi).
- 2026-12-30 — FE-25 xong: `useDraw` + `drawRegions` + `drawStyle`, nối vào `MapView`. Chrome thật: vẽ, sửa, xoá, giữ vùng qua 6 nền và 2 lần đổi nhanh, lớp vẽ luôn trên cùng khi đổi thứ tự/thêm/gỡ layer. Chunk Map Viewer 1.224,92 kB (gzip 329,13), nâng `chunkSizeWarningLimit` lên 1300. Chi tiết trong [FE-25](FE-25-draw-state-terra-draw.md).
- 2026-12-30 — FE-26 xong: `DrawToolbar` (4 nút, hướng dẫn trong toolbar, Esc thoát công cụ), tab "Phân tích" (nội dung tạm đến FE-28), `UiIconButton.tooltipSide`. Chrome thật + axe không lỗi. Chi tiết trong [FE-26](FE-26-draw-toolbar.md).
- 2026-12-30 — FE-27 xong: `usePickFeature` + `VectorFeaturePicker` (danh sách ≤ 1000 hoặc ô `fid`, nút "Chọn trên bản đồ", tô feature trên source của layer, giữ qua đổi basemap, bỏ khi ẩn/gỡ layer). Chrome thật + axe không lỗi; vitest 440. Form đặt tạm trong tab Phân tích đến FE-28. Chi tiết trong [FE-27](FE-27-vector-feature-pick.md).
- 2026-12-30 — FE-28 xong: tab Phân tích (`AnalysisPanel`, `AnalysisResult`, `DrawnRegionList`, `useAnalysis`, `lib/analysis.ts`): raster, band Red/NIR (không gợi ý thì để trống), ghi đè scale/offset, hai nguồn vùng, tính/huỷ, kết quả và "Đã cũ", câu lỗi theo mã. Chrome thật + axe không lỗi; vitest 511. Cảnh báo độ phủ đổi ngưỡng còn < 0,95. Chi tiết trong [FE-28](FE-28-analysis-tab.md).
- 2026-12-30 — FE-30 xong (bổ sung theo yêu cầu người dùng): tab Phân tích chỉ liệt kê raster phủ vùng đang chọn, tự chuyển raster khi đổi vùng (có thông báo), trạng thái trống khi không raster nào phủ vùng. Sửa thêm: `useLayers.addRaster` lưu metadata trước khi thêm layer; `DrawnRegionList` chuyển `role="radiogroup"` khỏi `<ul>` (axe `listitem`). Vitest 527, Chrome 31/31. Chi tiết trong [FE-30](FE-30-rasters-for-region.md).
- 2026-12-30 — FE-29 **hoãn** sang CR sau theo quyết định của người dùng: chưa cần lưu vùng lên server, vùng vẽ chỉ dùng trong phiên. Spec §3 #3, §7.5, §10 #8 ghi chú hoãn.
- 2026-12-30 — FE-31 xong (bổ sung sau INT-05 theo yêu cầu người dùng): nút phóng tới raster và feature đang chọn trong tab Phân tích. Vitest 531, Chrome 72/72. Chi tiết trong [FE-31](FE-31-zoom-to-selection.md).
- 2026-12-30 — FE-32 xong (bổ sung theo yêu cầu người dùng): ô band Red/NIR còn thiếu hoặc trùng được đánh dấu (viền danger, `aria-invalid`) kèm câu nêu band còn thiếu; `UiSelect` thêm `invalid`, `describedby`. Chrome 54/54. Chi tiết trong [FE-32](FE-32-missing-band-validation.md).
- 2026-12-30 — FE-33 xong: `maplibre-gl` và `terra-draw` thành chunk riêng, giới hạn cảnh báo 1024 kB, build không còn cảnh báo. Chi tiết trong [FE-33](FE-33-split-map-chunks.md).
- 2026-12-31 — FE-34 xong (CR-10): layer kết quả tự tạo sau mỗi lần tính (source trong bộ nhớ, màu theo mean, cập nhật khi cùng đầu vào, loại khỏi chọn feature); Vitest 557, Chrome 15/15. Chi tiết trong [FE-34](FE-34-result-layer.md).
- 2026-12-31 — CR-10 (layer kết quả phân tích): thêm FE-34 (layer kết quả tự tạo, không chờ mockup) và FE-35 (popup, khối Kết quả; chờ duyệt mockup SH-06). Xem [tasks/README.md §7.9](../README.md#79-cr-10--layer-kết-quả-phân-tích).
- 2026-12-31 — CR-10 bản 2: FE-34 (bản 1, một polygon một màu) bị thay một phần bởi FE-36 (polygon theo dải, ramp); thêm FE-37 (khối Kết quả, Dải màu, Tô vùng); FE-35 đổi thành popup giá trị pixel. Xem [tasks/README.md §7.9](../README.md#79-cr-10--layer-kết-quả-phân-tích).
- 2026-12-31 — FE-36 xong (CR-10 bản 2): layer kết quả theo dải 0,1 (`-hit`, `-fill` theo ramp, `-casing`, `-outline`), `resultStyle` (ramp, độ đục 0,8), ramp dự phòng, cập nhật cùng `analysisKey`, đổi basemap; Vitest 573, Chrome 14/14; `fill-antialias: false` để không có đường nối giữa dải. Chi tiết trong [FE-36](FE-36-result-layer-zones.md).
- 2026-12-31 — FE-37 xong (CR-10 bản 2): dòng layer kết quả (ô gradient, dòng phụ), khối Kết quả với chú giải 20 ô, khối Style (Dải màu, Tô vùng, Khôi phục mặc định), `useLayers.setResultStyle`; Vitest 605, Chrome 30/30, axe sạch 2 theme × 2 viewport. Chi tiết trong [FE-37](FE-37-result-style-legend.md).
- 2026-12-31 — FE-35 xong (CR-10 bản 2): popup giá trị pixel khi click layer kết quả (`usePickResult`, `ResultPopup.vue`, `lib/resultPopup.ts`), nhiều layer chồng, các trạng thái đang đọc/không dữ liệu/ngoài raster/lỗi (Thử lại), đóng bằng ×, Esc, click chỗ trống, công cụ, đổi basemap. Còn INT-06.
- 2026-12-31 — CR-11 (chỉnh sửa sau nghiệm thu): thêm FE-40 (state stretch theo kênh, không chờ mockup), FE-38 (Cài đặt "Chuyển vị trí"), FE-39 (dòng diện tích/pixel), FE-41 (hàng "Chỉnh", preset, câu mô tả); ba task sau chờ duyệt mockup SH-07. Xem [tasks/README.md §7.10](../README.md#710-cr-11--chỉnh-sửa-sau-nghiệm-thu).
- 2026-12-31 — CR-12 (hiển thị mặc định ảnh nhiều band): thêm FE-42 (nhãn "màu ghép theo thứ tự band" ở legacy và khối Style; chờ duyệt mockup SH-07). Xem [tasks/README.md §7.11](../README.md#711-cr-12--hiển-thị-mặc-định-cho-ảnh-nhiều-band).
- 2026-12-31 — FE-40 xong (CR-11): `RasterStyle.ranges` (một khoảng mỗi kênh), preset và chỉnh tay theo kênh, URL tile `min=a,b,c&max=x,y,z`, thống kê tải theo band (`lib/statsLoad.ts`, cache, Thử lại chỉ band lỗi), câu mô tả preset; Vitest 637, Chrome TC-FE40-08 đạt; P2–98 từng band khớp `render.stretch`. Sửa lỗi cache khi đổi band. Chi tiết trong [FE-40](FE-40-per-channel-stretch-state.md).
- 2026-12-31 — FE-41 xong (CR-11): hàng "Chỉnh" R/G/B ở mode RGB, nhãn truy cập theo kênh, câu mô tả preset; Vitest 641, Chrome TC-FE41-01..05 đạt, axe sạch 3 viewport × 2 theme. Chi tiết trong [FE-41](FE-41-per-channel-stretch-panel.md).
- 2026-12-31 — FE-39 xong (CR-11): dòng "Diện tích tính: … (… pixel)" và "Bỏ qua …" dùng chung `pixelLines` ở tab Phân tích, khối Kết quả, popup; layer kết quả lưu `pixelsNodata`, `pixelsZeroDenominator`; Vitest 647, Chrome TC-FE39-03 đạt. Chi tiết trong [FE-39](FE-39-area-pixel-line.md).
- 2026-12-31 — FE-38 xong (CR-11): mục Cài đặt với lựa chọn "Chuyển vị trí" (Chuyển ngay mặc định / Bay), áp cho cả 5 chỗ phóng tới qua `fitOptions`/`zoomToLayer(…, motion)`; Vitest 663, Chrome đạt (nhảy 2 giá trị, bay 80), axe sạch. Chi tiết trong [FE-38](FE-38-settings-camera-motion.md).
- 2026-12-31 — FE-42 xong (CR-12): nhãn "Màu ghép theo thứ tự band …" ở legacy (qua `renderNotice`) và dòng ghi chú dưới hàng R/G/B ở khối Style khi `render.source = bandOrder`; Vitest 671, Chrome đạt. Chi tiết trong [FE-42](FE-42-band-order-notice.md).
- 2026-12-31 — FE-43 xong (CR-13): khoá layer kết quả = raster + vùng (`resultLayerKey`), kéo vùng rồi Tính lại thay layer cũ thay vì thêm layer mới; vùng hoặc raster khác vẫn thêm layer; popup bỏ mục của layer bị thay; Vitest 675, Chrome 7/7. Chi tiết trong [FE-43](FE-43-result-layer-replace.md).
