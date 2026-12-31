# Raster Viewer MVP + Map Viewer — Task Breakdown

Nguồn yêu cầu:
- MVP (SH-01..INT-01, CR-01..CR-03): [`../specs/raster-viewer-spec.md`](../specs/raster-viewer-spec.md). Ngân sách ban đầu **~7 giờ**.
- Map Viewer (CR-04, SH-02..INT-02): [`../specs/map-viewer-upgrade-spec.md`](../specs/map-viewer-upgrade-spec.md), quyết định đã chốt ở §16 của spec. Ước lượng **~17 giờ** (xem §7.3).
- Đổi basemap (CR-05, FE-12..FE-14, INT-03): spec Map Viewer §17. Ước lượng **~6,75 giờ** (xem §7.4).
- Thiết kế lại giao diện Map Viewer (CR-06, SH-03, FE-15..FE-20, INT-04): [`../specs/map-viewer-redesign-spec.md`](../specs/map-viewer-redesign-spec.md). Ước lượng **~14,5 giờ** (xem §7.5).
- Chỉnh hiển thị raster khi xem (CR-07, BE-09, BE-10, FE-21, FE-22; mở rộng SH-03, FE-16, INT-04): [`../specs/raster-style-control-spec.md`](../specs/raster-style-control-spec.md). Ước lượng **~9,25 giờ** (xem §7.6). Làm xen kẽ với CR-06.
- Chọn vùng và tính NDVI (CR-09, SH-04, SH-05, BE-11..BE-14, FE-25..FE-33, INT-05): [`../specs/region-index-analysis-spec.md`](../specs/region-index-analysis-spec.md). Ước lượng **~26 giờ** (xem §7.8). Nhánh `sprint4`.
- Layer kết quả phân tích theo dải giá trị (CR-10, BE-15..BE-17, SH-06, FE-34..FE-37, INT-06): [`../specs/analysis-result-layer-spec.md`](../specs/analysis-result-layer-spec.md) (bản 2, 31/12/2026). **Hoàn thành 2026-12-31** (INT-06; xem §7.9). Nhánh `sprint4`.
- Chỉnh sửa sau nghiệm thu (CR-11, SH-07, BE-18, FE-38..FE-41, INT-07): [`../specs/map-viewer-refinements-spec.md`](../specs/map-viewer-refinements-spec.md). Ước lượng **~10,75 giờ** (xem §7.10). Nhánh `sp4-update1`.
- Chọn cách hiển thị mặc định cho ảnh nhiều band (CR-12, BE-19, BE-20, FE-42; dùng chung SH-07, INT-07): [`../specs/default-render-mode-spec.md`](../specs/default-render-mode-spec.md). Ước lượng **~5,25 giờ** (xem §7.11). Nhánh `sp4-update1`, song song CR-11.
- Thay layer kết quả khi tính lại cùng raster và vùng (CR-13, FE-43; sửa spec CR-10 §3 #5): **hoàn thành 2026-12-31**, xem bảng CR §7. Nhánh `sp4-update1`.

## 1. Cấu trúc

```text
tasks/
├── README.md          # File này: thứ tự tổng, quyết định đã chốt, DoD, truy vết nghiệm thu
├── _template.md       # Mẫu cho task mới
├── shared/            # Setup chung + API contract + dependency
├── be/                # Backend (FastAPI + Rasterio, rio-tiler từ CR-04)
├── fe/                # Frontend (Vue 3 + Vite, MapLibre từ CR-04)
└── integration/       # Serve bản build, Docker demo, README, nghiệm thu cuối
```

Mỗi nhóm có một file `PROGRESS.md`: checklist theo đúng thứ tự thực hiện. Đánh dấu `[x]` khi task đạt Definition of Done.

## 2. Thứ tự thực hiện tổng

| # | ID | Task | Nhóm | Ước lượng | Phụ thuộc |
|---|---|---|---|---|---|
| 1 | [SH-01](shared/SH-01-setup-repo-docker-contract.md) | Repo, khung dự án, Docker dev, API contract | shared | 30m | — |
| 2 | [BE-01](be/BE-01-config-storage-fixtures.md) | Config, storage service, test fixtures | be | 30m | SH-01 |
| 3 | [BE-02](be/BE-02-raster-metadata-render.md) | Metadata + render pipeline (band, palette, P2–98, mask) | be | 75m | BE-01 |
| 4 | [BE-03](be/BE-03-thumbnail-upload-api.md) | Thumbnail + API upload/list/get | be | 45m | BE-02 |
| 5 | [BE-04](be/BE-04-tile-api-cache.md) | Tile service + API tile + cache | be | 45m | BE-02 |
| 6 | [FE-01](fe/FE-01-skeleton-api-tilemath.md) | Khung Vue, API client, `tileMath` + Vitest | fe | 30m | SH-01 |
| 7 | [FE-02](fe/FE-02-gallery-upload.md) | Gallery + upload | fe | 40m | FE-01, BE-03 |
| 8 | [FE-03](fe/FE-03-hover-preview.md) | Hover tile preview popover | fe | 50m | FE-02, BE-04 |
| 9 | [FE-04](fe/FE-04-tile-detail-page.md) | Tile detail page | fe | 20m | FE-01, BE-04 |
| 10 | [FE-05](fe/FE-05-detail-viewer-neighbor-tiles.md) | Detail viewer: tile lân cận, cuộn và kéo (CR-01) | fe | 100m | FE-04, BE-04 |
| 11 | [INT-01](integration/INT-01-build-serve-readme-acceptance.md) | Serve build, Docker demo, README, nghiệm thu | integration | 45m | tất cả |
| 12 | [FE-06](fe/FE-06-upload-limit-view-button-tile-click.md) | Giới hạn upload 750 MB, nút View nổi bật, click tile để mở (CR-02) | fe | 60m | FE-02, FE-03, BE-01 |
| 13 | [FE-07](fe/FE-07-fallback-gray-notice.md) | Nhãn cảnh báo khi raster chỉ hiển thị band 1 (CR-03) | fe | 20m | FE-02, FE-05, BE-02 |
| 14 | [SH-02](shared/SH-02-map-viewer-deps-contract-samples.md) | Dependency, API contract, dữ liệu mẫu cho Map Viewer (CR-04) | shared | 45m | — |
| 15 | [BE-05](be/BE-05-upload-limits-external-overviews.md) | Giới hạn upload 5 GB, bỏ giới hạn pixel, overview ngoài (CR-04) | be | 75m | SH-02 |
| 16 | [BE-06](be/BE-06-geospatial-metadata-map-eligibility.md) | Metadata địa lý, điều kiện hiển thị trên map, zoom range, tính bù (CR-04) | be | 90m | SH-02, BE-05 |
| 17 | [BE-07](be/BE-07-web-map-tile-service.md) | Web Map Tile Service: XYZ, rio-tiler, PNG alpha, cache (CR-04) | be | 150m | BE-06 |
| 18 | [BE-08](be/BE-08-vector-geojson-service.md) | Vector Service: upload, kiểm tra, phục vụ GeoJSON (CR-04) | be | 120m | SH-02 |
| 19 | [FE-08](fe/FE-08-routes-maplibre-homepage.md) | Tách route legacy, trang chủ MapLibre + OpenFreeMap (CR-04) | fe | 75m | SH-02 |
| 20 | [FE-09](fe/FE-09-upload-progress-raster-vector.md) | Upload raster + GeoJSON có thanh tiến độ và Hủy (CR-04) | fe | 90m | FE-08, BE-05, BE-08 |
| 21 | [FE-10](fe/FE-10-layer-state-maplibre-sync.md) | Layer state + đồng bộ MapLibre cho raster và vector (CR-04) | fe | 150m | FE-08, BE-06, BE-07, BE-08 |
| 22 | [FE-11](fe/FE-11-layer-panel-datasets.md) | Panel dataset đã lưu + Layer Manager (CR-04) | fe | 90m | FE-09, FE-10 |
| 23 | [INT-02](integration/INT-02-map-viewer-regression-readme-acceptance.md) | Regression, Docker demo, README, nghiệm thu Map Viewer (CR-04) | integration | 120m | tất cả task CR-04 |
| 24 | [FE-12](fe/FE-12-basemap-catalog.md) | Danh mục basemap, dựng style, ghi nhớ lựa chọn (CR-05) | fe | 60m | FE-08 |
| 25 | [FE-13](fe/FE-13-basemap-switch-mechanism.md) | Cơ chế đổi basemap, giữ overlay, xử lý lỗi (CR-05) | fe | 150m | FE-10, FE-12 |
| 26 | [FE-14](fe/FE-14-basemap-picker-ui.md) | Ô chọn basemap, trạng thái tải, banner, attribution (CR-05) | fe | 75m | FE-11, FE-13 |
| 27 | [INT-03](integration/INT-03-basemap-switch-stress-acceptance.md) | Kịch bản đổi basemap, README, nghiệm thu lại (CR-05) | integration | 120m | FE-12..FE-14 |
| 28 | [SH-03](shared/SH-03-redesign-deps-mockup.md) | Dependency và HTML mockup để duyệt thiết kế (CR-06, CR-07) | shared | 105m | — |
| 29 | [BE-09](be/BE-09-band-stats-ramps-api.md) | Thống kê theo band và danh sách color ramp (CR-07) | be | 90m | — |
| 30 | [BE-10](be/BE-10-map-tile-style-params.md) | Tham số style trên URL map tile (CR-07) | be | 120m | BE-09 |
| 31 | [FE-21](fe/FE-21-raster-style-state-sync.md) | State style của raster layer và đồng bộ URL tile (CR-07) | fe | 120m | BE-09, BE-10 |
| 32 | [FE-15](fe/FE-15-design-tokens-theme.md) | Design tokens hai theme, font, cơ chế đổi theme (CR-06) | fe | 60m | SH-03 |
| 33 | [FE-16](fe/FE-16-ui-components.md) | Bộ component dùng chung, gồm `UiSelect` (CR-06, CR-07) | fe | 135m | FE-15, mockup đã duyệt |
| 34 | [FE-17](fe/FE-17-layout-floating-panel.md) | Bố cục map-first, panel nổi có tab, theme toggle, control MapLibre, toast (CR-06) | fe | 120m | FE-16 |
| 35 | [FE-18](fe/FE-18-layer-tab.md) | Tab Layer: dòng gọn, menu ⋯, Opacity, dòng Basemap (CR-06) | fe | 120m | FE-17 |
| 36 | [FE-22](fe/FE-22-raster-style-panel.md) | Khối Style trong dòng raster layer (CR-07) | fe | 150m | FE-18, FE-21 |
| 37 | [FE-19](fe/FE-19-dataset-tab-upload-dragdrop.md) | Tab Dataset, nút Upload, kéo-thả, toast tiến độ (CR-06) | fe | 150m | FE-17 |
| 38 | [FE-20](fe/FE-20-basemap-picker-popover.md) | Basemap picker nổi với ảnh xem trước (CR-06) | fe | 90m | FE-17, FE-18 |
| 39 | [FE-23](fe/FE-23-vector-style-state-sync.md) | State style của vector layer và áp lên map (CR-08) | fe | 60m | FE-18, FE-21 |
| 40 | [FE-24](fe/FE-24-vector-style-panel.md) | Khối Style trong dòng vector layer (CR-08) | fe | 90m | FE-23 |
| 41 | [INT-04](integration/INT-04-redesign-regression-acceptance.md) | Regression, kiểm tra giao diện, README, nghiệm thu (CR-06, CR-07, CR-08) | integration | 185m | SH-03, FE-15..FE-24, BE-09, BE-10 |
| 42 | [SH-04](shared/SH-04-terra-draw-spike.md) | Chạy thử terra-draw với MapLibre 6, dependency — điểm dừng (CR-09) | shared | 90m | `sprint4` (INT-04 tạm dừng, không chặn) |
| 43 | [BE-11](be/BE-11-vector-feature-ids.md) | `fid` cố định cho vector, bổ sung dataset cũ, danh sách feature (CR-09) | be | 120m | — |
| 44 | [BE-12](be/BE-12-band-info-suggestion.md) | Thông tin band và gợi ý Red/NIR trong metadata (CR-09) | be | 75m | — |
| 45 | [SH-05](shared/SH-05-analysis-mockup-samples.md) | Mockup toolbar vẽ + tab Phân tích, dữ liệu mẫu (CR-09) | shared | 105m | SH-04 |
| 46 | [BE-13](be/BE-13-index-analysis-api.md) | Endpoint tính chỉ số trong vùng (NDVI) (CR-09) | be | 210m | BE-11, BE-12 |
| 47 | [FE-25](fe/FE-25-draw-state-terra-draw.md) | `useDraw`: state vùng, terra-draw, đổi basemap, thứ tự lớp (CR-09) | fe | 180m | SH-04, mockup duyệt |
| 48 | [FE-26](fe/FE-26-draw-toolbar.md) | Toolbar vẽ (CR-09) | fe | 120m | FE-25 |
| 49 | [FE-27](fe/FE-27-vector-feature-pick.md) | Chọn polygon từ vector layer (CR-09) | fe | 120m | BE-11, FE-25 |
| 50 | [FE-28](fe/FE-28-analysis-tab.md) | Tab Phân tích: raster, band, scale/offset, vùng, kết quả (CR-09) | fe | 210m | BE-13, FE-26, FE-27 |
| 51 | [FE-29](fe/FE-29-save-region-dataset.md) | Lưu vùng đã vẽ thành Dataset (CR-09) — **hoãn 30/12** sang CR sau | fe | 60m | FE-26 |
| 52 | [INT-05](integration/INT-05-region-ndvi-acceptance.md) | Regression, README, nghiệm thu (CR-09) | integration | 150m | SH-04, SH-05, BE-11..BE-14, FE-25..FE-28, FE-30 |
| 53 | [BE-14](be/BE-14-feature-bbox.md) | `bbox` của từng feature trong danh sách feature (CR-09, bổ sung 30/12) | be | 45m | BE-11 |
| 54 | [FE-30](fe/FE-30-rasters-for-region.md) | Danh sách raster theo vùng, tự chọn raster phủ vùng (CR-09, bổ sung 30/12) | fe | 90m | FE-28, BE-14 |
| 55 | [FE-31](fe/FE-31-zoom-to-selection.md) | Nút phóng tới raster và feature đang chọn trong tab Phân tích (CR-09, bổ sung sau INT-05) | fe | 45m | FE-28, FE-30, BE-14 |
| 56 | [FE-32](fe/FE-32-missing-band-validation.md) | Đánh dấu band Red/NIR còn thiếu (CR-09, bổ sung sau INT-05) | fe | 45m | FE-28 |
| 57 | [FE-33](fe/FE-33-split-map-chunks.md) | Tách maplibre-gl và terra-draw khỏi chunk Map Viewer (kỹ thuật) | fe | 15m | — |
| 58 | [BE-15](be/BE-15-analysis-region-geometry.md) | Geometry của vùng trong response tính chỉ số (CR-10) | be | 45m | BE-13 |
| 59 | [SH-06](shared/SH-06-result-layer-mockup.md) | Mockup layer kết quả theo dải và popup (CR-10, bản 2: làm lại) | shared | 90m | — |
| 60 | [FE-34](fe/FE-34-result-layer.md) | Layer kết quả tự tạo sau mỗi lần tính (CR-10, bản 1 một polygon: xong, bị FE-36 thay một phần) | fe | 150m | BE-15 |
| 61 | [FE-35](fe/FE-35-result-popup-row.md) | Popup giá trị pixel khi click layer kết quả (CR-10, bản 2) | fe | 180m | FE-36, BE-17, FE-37, mockup SH-06 duyệt |
| 62 | [INT-06](integration/INT-06-result-layer-acceptance.md) | Regression, README, nghiệm thu (CR-10) | integration | 120m | BE-15..BE-17, SH-06, FE-34..FE-37 |
| 63 | [BE-16](be/BE-16-analysis-zones.md) | Polygon theo dải giá trị trong response tính chỉ số, mẫu NDVI gradient (CR-10, bản 2) | be | 180m | BE-15 |
| 64 | [BE-17](be/BE-17-analysis-pixel-value.md) | Endpoint giá trị pixel của chỉ số (CR-10, bản 2) | be | 90m | BE-13 |
| 65 | [FE-36](fe/FE-36-result-layer-zones.md) | Layer kết quả theo dải giá trị, ramp, viền vùng (CR-10, bản 2, sửa FE-34) | fe | 150m | BE-16 |
| 66 | [FE-37](fe/FE-37-result-style-legend.md) | Khối Kết quả, chú giải, Dải màu và Tô vùng trong dòng layer (CR-10, bản 2) | fe | 120m | FE-36, mockup SH-06 duyệt |
| 67 | [SH-07](shared/SH-07-refinements-mockup.md) | Mockup Cài đặt, dòng diện tích/pixel, stretch theo từng band (CR-11), nhãn màu ghép (CR-12) | shared | 90m | — |
| 68 | [BE-18](be/BE-18-per-band-stretch-params.md) | `min`/`max` theo từng band trên URL map tile (CR-11) | be | 60m | — |
| 69 | [FE-40](fe/FE-40-per-channel-stretch-state.md) | Style raster có khoảng stretch theo từng kênh (CR-11) | fe | 120m | BE-18 |
| 70 | [FE-38](fe/FE-38-settings-camera-motion.md) | Mục Cài đặt và lựa chọn "Chuyển vị trí" (CR-11) | fe | 120m | mockup SH-07 duyệt |
| 71 | [FE-39](fe/FE-39-area-pixel-line.md) | Dòng diện tích và pixel chung cho kết quả phân tích (CR-11) | fe | 60m | mockup SH-07 duyệt |
| 72 | [FE-41](fe/FE-41-per-channel-stretch-panel.md) | Khối Style: hàng "Chỉnh", danh sách preset mới, câu mô tả (CR-11) | fe | 120m | FE-40, mockup SH-07 duyệt |
| 73 | [INT-07](integration/INT-07-refinements-acceptance.md) | Regression, README, nghiệm thu (CR-11, CR-12) | integration | 135m | SH-07, BE-18..BE-20, FE-38..FE-42 |
| 74 | [BE-19](be/BE-19-default-rgb-detection.md) | Chọn R/G/B mặc định theo 4 mức, `render.source`, `RENDER_VERSION` 2 (CR-12) | be | 120m | — |
| 75 | [BE-20](be/BE-20-rerender-existing-rasters.md) | Script tính lại mặc định cho raster đã upload (CR-12) | be | 75m | BE-19 |
| 76 | [FE-42](fe/FE-42-band-order-notice.md) | Nhãn "màu ghép theo thứ tự band" (CR-12) | fe | 60m | BE-19, mockup SH-07 duyệt |
| 77 | [FE-43](fe/FE-43-result-layer-replace.md) | Tính lại cùng raster và vùng thì thay layer kết quả (CR-13) | fe | 180m | FE-34, FE-35, FE-36 |

Tổng (đến CR-09): ~5035 phút ≈ 83,9 giờ; CR-10 thêm ~1 200 phút (≈ 20 giờ: ~270 phút đã làm theo bản 1 gồm BE-15 45m, FE-34 150m, mockup bản 1 75m, và ~930 phút theo bản 2; đã làm xong toàn bộ, chưa tính thời gian chờ duyệt mockup, xem §7.9). Chi tiết đến CR-09: CR-09 ~1440 phút (≈ 24 giờ, chưa tính thời gian chờ duyệt mockup) + phần trước CR-09 ~3595 phút ≈ 59,9 giờ = MVP ~590 phút (kế hoạch ban đầu ~410 phút + CR-01 100 phút + CR-02 60 phút + CR-03 20 phút) + CR-04 ~1005 phút (≈ 16,8 giờ; dự phòng thêm 1–3 giờ cho WebGL headless và đo hiệu năng) + CR-05 ~405 phút (≈ 6,75 giờ) + CR-06 ~870 phút (≈ 14,5 giờ, chưa tính thời gian chờ duyệt mockup) + CR-07 ~555 phút (≈ 9,25 giờ) + CR-08 ~170 phút (≈ 2,8 giờ). BE-09, BE-10, FE-21 (và FE-15) làm trong lúc chờ duyệt mockup. Backend làm trước để frontend dùng API thật, không cần mock. CR-11 thêm ~645 phút (≈ 10,75 giờ, chưa tính thời gian chờ duyệt mockup, xem §7.10); CR-12 thêm ~315 phút (≈ 5,25 giờ, xem §7.11).

## 3. Quyết định đã chốt (ngoài spec)

| Hạng mục | Quyết định |
|---|---|
| Stretch | Percentile P2–P98 cho từng band, tính trên mảng thumbnail, loại NoData. Lưu vào `metadata.json` cùng `render.version`. Dữ liệu `uint8` không stretch |
| Chọn band | Có R/G/B (+alpha) theo color interpretation → `rgb`/`rgba`. 1 band có colormap → `palette`. 1 band → `gray`. Còn lại → band 1, `fallback-gray`. **Sửa bởi CR-12** (`RENDER_VERSION` 2): R/G/B tìm theo 4 mức (nhãn màu → tên band → bước sóng → thứ tự band khi ≥ 3 band), xem §7.11 |
| Render lỗi khi upload | Xoá thư mục raster, trả lỗi `UNSUPPORTED_RASTER`. Gallery không có item hỏng |
| Giới hạn upload | `MAX_UPLOAD_BYTES` = 5 GB (CR-04; trước đó 750 MB ở CR-02, ban đầu 1 GB), frontend kiểm tra trước khi gửi. `MAX_RASTER_DIMENSION` = 0 = không giới hạn (CR-04; trước đó 50 000 px). GeoJSON tối đa 50 MB. Cấu hình qua env |
| Tương tác | Chỉ hover bằng chuột. Bàn phím để sau, cảm ứng ngoài phạm vi. Trang detail (CR-01) cuộn được bằng bàn phím khi khung nhìn có focus |
| Detail viewer (CR-01) | Khung cuộn native + `<img>` ảo hoá, không thêm dependency. Một mức zoom, tỷ lệ 1:1. Căn giữa và viền tile đã chọn. Tải tile trong khung nhìn + 1 vòng. Cuộn và kéo chuột để pan. URL giữ nguyên. Không đổi Backend/API. Chi tiết ở mục 7 |
| Môi trường | Docker phương án A: backend trong container (`python:3.13-slim`), frontend chạy `npm run dev` trên host. Demo dùng Dockerfile multi-stage |
| Frontend | Tailwind CSS (v4, plugin `@tailwindcss/vite`). Không dùng Pinia, không dùng thư viện UI component. FE giữ tối giản; MVP tập trung vào xử lý ở BE. CR-04 thêm `maplibre-gl` 6.x; state layer dùng composable |
| Cache path | `storage/{id}/cache/tiles/v{renderVersion}/{x}_{y}/{size}.png`. Spec §6.1 dùng `cache/tiles/{x}_{y}/{size}.png`; thêm thư mục `v{renderVersion}` như §6.1 yêu cầu khi có cấu hình render. Chi tiết ở mục 3.1. Tile bản đồ (CR-04): `storage/{id}/cache/map-tiles/r{render.version}-m{MAP_RENDER_VERSION}/{z}/{x}/{y}.png`, tách khỏi cache legacy |
| Test UI | Checklist thủ công. Không thêm Playwright/E2E vào repo. Được phép chạy script `playwright-core` + Chrome trên máy, cài trong thư mục tạm ngoài repo và xóa sau khi xong (đã duyệt 2026-12-28). CR-04: logic layer tách module thuần để test bằng Vitest |
| Map Viewer (CR-04) | Toàn bộ quyết định ở [spec Map Viewer §16](../specs/map-viewer-upgrade-spec.md#16-quyết-định-đã-chốt-28122026); tóm tắt ở mục 7.3 |
| Đổi basemap (CR-05) | Quyết định ở [spec Map Viewer §17.8](../specs/map-viewer-upgrade-spec.md#178-quyết-định-đã-chốt-29122026); tóm tắt ở mục 7.4 |
| Thiết kế lại giao diện (CR-06) | Quyết định ở [spec CR-06 §3](../specs/map-viewer-redesign-spec.md#3-quyết-định-đã-chốt-29122026); tóm tắt ở mục 7.5 |
| Chỉnh hiển thị raster (CR-07) | Quyết định ở [spec CR-07 §3](../specs/raster-style-control-spec.md#3-quyết-định-đã-chốt-29122026); tóm tắt ở mục 7.6. Mặc định lúc upload (dòng Stretch, Chọn band ở trên) không đổi |
| Chọn vùng và NDVI (CR-09) | Quyết định ở [spec CR-09 §3](../specs/region-index-analysis-spec.md#3-quyết-định-đã-chốt-30122026); tóm tắt ở mục 7.8. Thêm dependency `terra-draw`, `terra-draw-maplibre-gl-adapter` (sau khi SH-04 đạt) |
| Layer kết quả phân tích (CR-10) | Quyết định ở [spec CR-10 §3](../specs/analysis-result-layer-spec.md#3-quyết-định-đã-chốt); tóm tắt ở mục 7.9. Không thêm dependency |
| Chỉnh sửa sau nghiệm thu (CR-11) | Quyết định ở [spec CR-11 §3](../specs/map-viewer-refinements-spec.md#3-quyết-định-đã-chốt-31122026); tóm tắt ở mục 7.10. Stretch RGB theo từng kênh thay "một mức chung" của CR-07. Không thêm dependency |
| Hiển thị mặc định ảnh nhiều band (CR-12) | Quyết định ở [spec CR-12 §3](../specs/default-render-mode-spec.md#3-quyết-định-đã-chốt-31122026); tóm tắt ở mục 7.11. Đổi mặc định trên server, `RENDER_VERSION` 2. Không thêm dependency |

### 3.1. Render version trong cache

**Vấn đề:** Ảnh tile phụ thuộc vào hai thứ: dữ liệu TIFF gốc (không bao giờ đổi) và **quy tắc render** (chọn band, cách tính stretch, cách xử lý NoData, bảng màu). Nếu sau này sửa quy tắc render trong code, file PNG đã cache vẫn là ảnh theo quy tắc cũ. Cache key chỉ gồm `(id, x, y, size)` sẽ tiếp tục trả ảnh cũ, và tile mới sinh ra sẽ lệch màu với tile cũ.

**Cách làm:**
- Trong code có hằng số `RENDER_VERSION = 1`, tăng lên mỗi khi đổi quy tắc render.
- Lúc upload, giá trị này được ghi vào `metadata.render.version` cùng với `mode`, `bands`, `stretch`.
- Cache key thành `(id, renderVersion, x, y, size)`. Đường dẫn ví dụ: `storage/3f2b…/cache/tiles/v1/4_2/128.png`.
- ETag của file đổi theo đường dẫn mới, nên trình duyệt cũng không dùng lại ảnh cũ.
  - Đính chính (2026-12-28, khi phân tích CR-04): câu trên chỉ đúng một phần. URL tile legacy không chứa version và header là `public, max-age=86400`, nên trong 1 ngày trình duyệt dùng ảnh đã cache mà không hỏi lại server; ETag chỉ có tác dụng sau thời gian đó. Legacy giữ nguyên (không làm thêm, spec Map Viewer §16 #4). Tile bản đồ của CR-04 tránh vấn đề này bằng cách đưa version vào URL (`?v=`).

**Khi tăng version (sau MVP):**
- Raster cũ có `stretch` trong metadata tính theo quy tắc cũ, cần tính lại thumbnail và metadata. Có thể dùng một script nhỏ hoặc xoá raster rồi upload lại.
- Thư mục `v1/` cũ không còn được dùng, có thể xoá thủ công. Dữ liệu gốc không bị ảnh hưởng.

**Trong MVP:** version luôn là `1` (CR-12 nâng lên `2`, xem §7.11). Mục này chỉ là chuẩn bị để đổi quy tắc render sau này không gây lỗi cache. Chi phí gần như bằng 0: thêm một tầng thư mục.

## 4. Definition of Done (áp dụng cho mọi task)

- [ ] Tất cả Acceptance Criteria của task đạt.
- [ ] Test case `Auto` pass: `docker compose run --rm backend pytest` (BE) hoặc `npm run test` (FE).
- [ ] Test case `Manual` đã chạy và ghi kết quả vào mục "Kết quả test" của task.
- [ ] Không có lỗi hoặc warning mới khi khởi động backend/frontend.
- [ ] Không có thông tin nhạy cảm hoặc stack trace trong response lỗi.
- [ ] Đã commit với message tham chiếu ID task, ví dụ `BE-02: render pipeline`.
- [ ] Đã đánh dấu `[x]` trong `PROGRESS.md` của nhóm.

## 5. Truy vết tiêu chí nghiệm thu (§10 của spec)

| # | Tiêu chí §10 | Task | Test case |
|---|---|---|---|
| 1 | Upload TIFF RGB không CRS và GeoTIFF có CRS | BE-03, INT-01 | TC-BE03-01, TC-BE03-02, TC-INT01-03 |
| 2 | File gốc giữ nguyên; metadata + thumbnail còn sau restart | BE-01, BE-03, INT-01 | TC-BE03-03, TC-INT01-04 |
| 3 | Gallery đúng thumbnail, đúng tỷ lệ; không tải tile trước | FE-02 | TC-FE02-02, TC-FE02-03 |
| 4 | Hover đúng tile; không request lại khi cùng tile | FE-01, FE-03 | TC-FE01-01..05, TC-FE03-02, TC-FE03-03 |
| 5 | Tooltip 128 px, click được View (button nổi bật); click tile trên thumbnail hoặc ảnh preview cũng mở (CR-02) | FE-03, FE-06 | TC-FE03-01, TC-FE03-05, TC-FE06-03..09 |
| 6 | View mở tab mới, cùng vùng, tối đa 512 px mỗi tile; căn giữa tile đã chọn, tải tile lân cận theo khung nhìn, tải tiếp khi cuộn/kéo (CR-01) | FE-04, FE-05, BE-04 | TC-FE04-01, TC-BE04-01, TC-FE05-01..10 |
| 7 | Tile biên đúng với raster không chia hết | BE-04, FE-01 | TC-BE04-02, TC-BE04-03, TC-FE01-04 |
| 8 | 1 band / 16-bit / NoData render đúng hoặc lỗi rõ ràng; fallback band 1 có nhãn cảnh báo (CR-03) | BE-02, FE-07 | TC-BE02-03..08, TC-FE07-01..04 |
| 9 | Request trùng dùng lại cache | BE-04 | TC-BE04-05 |
| 10 | Lỗi rõ ràng cho size/tọa độ/upload không hợp lệ | BE-03, BE-04, FE-02 | TC-BE03-04..07, TC-BE04-06..08, TC-FE02-04 |
| 11 | Chạy dev; FastAPI serve được bản build | SH-01, INT-01 | TC-SH01-01, TC-SH01-03, TC-INT01-01 |
| 12 | Có README | INT-01 | TC-INT01-05 |
| 13 | Test cho tile window, tile biên, upload/metadata, render, cache hit | BE-01..BE-04, FE-01 | Các TC `Auto` |

### 5.1. Truy vết tiêu chí nghiệm thu Map Viewer (§13 của spec CR-04)

| # | Tiêu chí §13 | Task | Test case |
|---|---|---|---|
| 1 | Homepage MapLibre + OpenFreeMap, zoom/pan, attribution | FE-08, INT-02 | TC-FE08-03, TC-FE08-04, TC-INT02-03 |
| 2 | Raster Viewer cũ ở route riêng, upload/thumbnail/hover 128/detail 512/cache vẫn hoạt động | FE-08, INT-02 | TC-FE08-01, TC-FE08-05, TC-INT02-04 |
| 3 | TIFF không CRS xem được ở legacy, không lên map sai vị trí | BE-06, FE-11, INT-02 | TC-BE06-03, TC-FE11-04, TC-INT02-05 |
| 4 | GeoTIFF EPSG:3857 và CRS khác nằm đúng vị trí | SH-02, BE-06, BE-07, FE-10, INT-02 | TC-SH02-04, TC-BE06-01, TC-BE06-02, TC-BE07-02, TC-BE07-03, TC-FE10-09, TC-INT02-06 |
| 5 | MapLibre request XYZ; PNG 256 × 256 đúng phạm vi, không seam | BE-07, FE-10, INT-02 | TC-BE07-01, TC-BE07-06, TC-FE10-04, TC-INT02-07 |
| 6 | Tile một phần ngoài raster, NoData, mask/alpha trong suốt; tile ngoài raster không lỗi | BE-07, INT-02 | TC-BE07-02, TC-BE07-04, TC-BE07-05, TC-INT02-08 |
| 7 | Min/max zoom hợp lý; overzoom không sinh tile vô hạn | BE-06, BE-07, FE-10, INT-02 | TC-BE06-06, TC-BE06-07, TC-BE07-13, TC-FE10-10, TC-INT02-09 |
| 8 | 1 band, RGB, nhiều bit render nhất quán hoặc báo rõ | BE-07, INT-02 | TC-BE07-06..08, TC-INT02-10 |
| 9 | GeoJSON point/line/polygon/multi, nhiều kiểu; lỗi có feedback | BE-08, FE-09, FE-10, INT-02 | TC-BE08-01..08, TC-FE09-06, TC-FE10-11, TC-INT02-11 |
| 10 | ≥ 2 raster + 1 vector, Move Up/Down giữa các loại, nhóm vector không tách, basemap dưới cùng | FE-10, FE-11, INT-02 | TC-FE10-02, TC-FE10-07, TC-FE11-06, TC-INT02-12 |
| 11 | Visibility, opacity, zoom-to-layer, remove; không xóa dataset; không trùng | FE-10, FE-11, INT-02 | TC-FE10-01, TC-FE10-03, TC-FE10-08, TC-FE11-07, TC-INT02-13 |
| 12 | Upload, metadata, cache, dữ liệu còn sau restart | BE-06, BE-08, FE-11, INT-02 | TC-BE06-13, TC-BE08-12, TC-FE11-10, TC-INT02-14 |
| 13 | Cache hit map tile; cache legacy và XYZ tách biệt; ghi cache không hỏng khi đồng thời | BE-07, INT-02 | TC-BE07-09, TC-BE07-12, TC-INT02-15 |
| 14 | Validate ID, z/x/y, file lỗi, quá giới hạn; không mở path tùy ý | BE-05, BE-07, BE-08, FE-09, INT-02 | TC-BE05-02, TC-BE07-10, TC-BE08-05..11, TC-FE09-07, TC-INT02-16 |
| 15 | Dev/build, deep link và refresh trên demo, README | FE-08, INT-02 | TC-FE08-02, TC-INT02-17 |
| 16 | Test tự động: metadata/CRS/bounds, tile matrix, reprojection, tile biên trong suốt, cache hit, vector, regression pixel tile | BE-05..BE-08, FE-08..FE-11, INT-02 | Các TC `Auto`, TC-INT02-18 |

### 5.2. Truy vết tiêu chí nghiệm thu đổi basemap (§17.7 của spec, CR-05)

| # | Tiêu chí §17.7 | Task | Test case |
|---|---|---|---|
| 1 | Ô chọn đúng danh mục, có "Nền cấu hình" khi đặt env, mặc định đúng | FE-12, FE-14, INT-03 | TC-FE12-01, TC-FE12-02, TC-FE14-01, TC-FE14-03, TC-INT03-03 |
| 2 | Đổi nền giữ overlay (thứ tự, ẩn/hiện, opacity), basemap dưới cùng, camera giữ | FE-13, INT-03 | TC-FE13-10, TC-FE13-15, TC-INT03-02 (K7) |
| 3 | Attribution đúng theo nền, luôn hiện đầy đủ | FE-14 | TC-FE14-07 |
| 4 | Ghi nhớ lựa chọn; id lạ hoặc `localStorage` bị chặn → mặc định | FE-12, FE-13, INT-03 | TC-FE12-07, TC-FE13-13, TC-INT03-02 (K9) |
| 5 | Lỗi style → "Không nền", không ghi lựa chọn tự động; lỗi tile → chỉ banner | FE-13, FE-14, INT-03 | TC-FE13-03..07, TC-FE14-05, TC-FE14-06, TC-INT03-02 (K5, K6) |
| 6 | Kịch bản K1–K11 | FE-13, INT-03 | TC-FE13-01, TC-FE13-11, TC-FE13-12, TC-INT03-02 |
| 7 | Basemap raster không request tile vượt `maxzoom` | FE-12, INT-03 | TC-FE12-05, TC-INT03-02 (K8) |
| 8 | Nhãn, bàn phím, `role` | FE-14 | TC-FE14-08, TC-FE14-09 |
| 9 | Backend/API/storage không đổi; §10 và §13 vẫn đạt | INT-03 | TC-INT03-01, TC-INT03-04 |
| 10 | Test tự động cho danh mục, bộ điều khiển đổi nền, thêm lại overlay | FE-12, FE-13, FE-14 | Các TC `Auto` |

### 5.3. Truy vết tiêu chí nghiệm thu thiết kế lại (§12 của spec CR-06)

| # | Tiêu chí §12 | Task | Test case |
|---|---|---|---|
| 1 | Mockup được duyệt; giao diện khớp mockup | SH-03, INT-04 | TC-SH03-05, TC-INT04-04 |
| 2 | Map toàn màn hình; panel nổi có tab, thu gọn được, một vùng cuộn | FE-17 | TC-FE17-01..03 |
| 3 | Đổi theme, mặc định tối, ghi nhớ, không ảnh hưởng basemap/overlay | FE-15, FE-17 | TC-FE15-01..04, TC-FE17-04 |
| 4 | Legacy không đổi; bundle legacy không có Inter/Lucide/MapLibre | FE-15, INT-04 | TC-FE15-05, TC-FE15-06, TC-INT04-07 |
| 5 | Layer: các thao tác như CR-04, focus như FE-11, dòng Basemap | FE-18 | TC-FE18-01..06 |
| 6 | Dataset đủ trạng thái | FE-19 | TC-FE19-08 |
| 7 | Upload bằng nút và kéo-thả, toast tiến độ + Hủy, lỗi không upload | FE-19 | TC-FE19-01, TC-FE19-03..07 |
| 8 | Basemap picker có ảnh, chuột + bàn phím; hành vi CR-05 giữ | FE-20, INT-04 | TC-FE20-03..08, TC-INT04-02 |
| 9 | Tương phản, focus, nhãn nút icon, bàn phím | SH-03, FE-16, INT-04 | TC-SH03-04, TC-FE16-07, TC-INT04-05, TC-INT04-06 |
| 10 | Không control bị che ở các kích thước | FE-17, FE-20, INT-04 | TC-FE17-01, TC-FE17-06, TC-FE20-08, TC-INT04-04 |
| 11 | §13 và §10 vẫn đạt; Vitest, build, pytest pass | INT-04 | TC-INT04-01..03 |
| 12 | README cập nhật | INT-04 | TC-INT04-08 |

### 5.4. Truy vết tiêu chí nghiệm thu chỉnh hiển thị raster (§11 của spec CR-07)

| # | Tiêu chí §11 | Task | Test case |
|---|---|---|---|
| 1 | Hiển thị và URL tile mặc định không đổi | BE-10, FE-21 | TC-BE10-01, TC-FE21-01 |
| 2 | Mọi mode trên mọi loại raster, kể cả Palette không bảng màu | BE-10, FE-21, FE-22, INT-04 | TC-BE10-02..05, TC-FE21-06, TC-FE22-02, TC-INT04-10 |
| 3 | Preset đúng; RGB một mức chung | BE-09, BE-10, FE-21, FE-22 | TC-BE09-01, TC-BE09-02, TC-BE10-03, TC-BE10-06, TC-FE22-03 |
| 4 | Custom, `min < max`, không request khi kéo | FE-21, FE-22 | TC-FE21-05, TC-FE21-07, TC-FE22-04, TC-FE22-05 |
| 5 | Khôi phục mặc định | FE-21, FE-22 | TC-FE21-02, TC-FE22-06 |
| 6 | Style giữ khi đổi basemap/theme/thứ tự/ẩn hiện/opacity; mất khi gỡ hoặc tải lại | FE-21, FE-22, INT-04 | TC-FE21-08, TC-FE22-09, TC-INT04-10 |
| 7 | 422 `INVALID_RENDER_PARAMS`; tile có style không cache đĩa | BE-09, BE-10 | TC-BE09-05, TC-BE10-07, TC-BE10-08 |
| 8 | Trạng thái tải/lỗi/không có pixel hợp lệ | BE-09, FE-22 | TC-BE09-04, TC-FE22-07 |
| 9 | Bàn phím, nhãn, axe | FE-22, INT-04 | TC-FE22-08, TC-INT04-05, TC-INT04-10 |
| 10 | Legacy không đổi; pytest, Vitest, build pass | BE-10, INT-04 | TC-BE10-01, TC-INT04-01, TC-INT04-03 |
| 11 | README và API contract cập nhật | BE-09, BE-10, INT-04 | TC-BE09-09, TC-BE10-10, TC-INT04-08 |

## 6. Chiến lược test

- **Backend:** pytest + `fastapi.testclient`. Dùng TIFF tổng hợp sinh bằng rasterio trong `conftest.py` (BE-01), không commit file TIFF nhị phân.
- **Frontend:** Vitest cho logic thuần (`tileMath`). UI kiểm tra thủ công trên trình duyệt theo checklist trong từng task.
- **Nghiệm thu cuối:** INT-01 chạy lại toàn bộ §10 trên bản build demo trong Docker.
- **CR-04 (Map Viewer):** backend dùng fixture GeoTIFF có CRS sinh bằng rasterio (EPSG:4326, EPSG:3857, UTM và các ca lỗi), tính chỉ số tile bằng `morecantile` trong test. Frontend tách logic layer, style, tiến độ upload thành module thuần để test bằng Vitest; `layerSync` test với map giả. Phần MapLibre (vị trí overlay, thứ tự vẽ) kiểm bằng script `playwright-core` + Chrome trên máy, cần WebGL (cờ SwiftShader khi headless). INT-02 chạy lại toàn bộ §13 trên bản demo.
- **CR-05 (đổi basemap):** danh mục và bộ điều khiển đổi nền là module thuần, test bằng Vitest với fake timers và storage giả; việc thêm lại overlay test với map giả trong `useLayers.spec.ts`. INT-03 chạy kịch bản K1–K11 (đổi liên tục, đổi khi upload, lỗi style/tile…) bằng script `playwright-core`, chặn và làm chậm mạng qua CDP, rồi nghiệm thu lại §10 và §13.
- **CR-06 (thiết kế lại giao diện):** Vitest chạy môi trường `node`, không có DOM, nên logic tách được (theme, điều hướng phím, hàng đợi toast, xử lý file thả, ảnh xem trước basemap, câu chữ) đặt trong module thuần để test. Tương tác component, bố cục, theme kiểm bằng script `playwright-core` + Chrome theo từng task. INT-04 chạy `axe-core` (thư mục tạm, không thêm vào repo), đo tương phản, đi luồng bàn phím, so ảnh chụp với mockup, rồi chạy lại K1–K11, §13, §10.
- **CR-08 (chỉnh hiển thị vector):** chỉ frontend. `vectorStyle.ts` thuần test bằng Vitest (giá trị mặc định giống trước CR-08, kẹp giá trị, tương phản bảng màu), `useLayers.spec.ts` với map giả cho đổi paint và đổi basemap giữ style. Khối Style vector kiểm bằng script `playwright-core` + Chrome (đọc paint thật trên map). Nghiệm thu chung trong INT-04.
- **CR-07 (chỉnh hiển thị raster):** backend test pixel từng mode trên fixture biết trước giá trị, test regression byte cho tile mặc định, test cache stats đồng thời. Frontend: `rasterStyle.ts` thuần test bằng Vitest (quy tắc preset, kẹp min/max, URL), `useLayers.spec.ts` với map giả cho debounce và đổi basemap giữ style. Khối Style kiểm bằng script `playwright-core` + Chrome (đếm request khi kéo slider, chặn `/stats` qua CDP). Nghiệm thu chung trong INT-04.
- **CR-09 (chọn vùng và NDVI):** backend test NDVI trên raster tổng hợp biết trước giá trị (NoData, lỗ, vùng một phần ngoài raster, CRS khác WGS84, scale/offset từ file và ghi đè), bổ sung `fid` cho dataset cũ và request đồng thời. Frontend: logic vùng vẽ, chọn feature, dựng request, quy tắc "đã cũ", câu chữ là module thuần test bằng Vitest; `useDraw` với map giả cho đổi basemap. terra-draw, toolbar, tab Phân tích kiểm bằng script `playwright-core` + Chrome. INT-05 chạy lại kịch bản đổi basemap K1–K11 có vùng vẽ.
- **CR-10 (layer kết quả):** backend test `region.geometry`, polygon theo dải (đúng dải, biên dải, lỗ, MultiPolygon, giới hạn pixel/đỉnh) và endpoint pixel với mẫu NDVI biết trước và mẫu gradient. Frontend: biểu thức màu theo ramp, tên, thuộc tính, chọn mục popup là module thuần test bằng Vitest; `useLayers.spec.ts` với map giả cho tạo/cập nhật layer kết quả và đổi basemap; `useAnalysis.spec.ts` cho việc tạo layer sau khi tính. Popup, giá trị pixel, Dải màu/Tô vùng, bàn phím, axe kiểm bằng script `playwright-core` + Chrome (profile cố định). INT-06 nghiệm thu trên bản demo build.

## 7. Change requests

| CR | Ngày | Nội dung | Task | Trạng thái |
|---|---|---|---|---|
| CR-01 | 2026-12-28 | Trang detail thành khung nhìn trên toàn raster: căn giữa tile đã chọn, chỉ tải tile trong khung nhìn + 1 vòng, tải tiếp khi cuộn/kéo | FE-05; cập nhật INT-01 | Xong (FE-05), đã nghiệm thu ở INT-01 |
| CR-02 | 2026-12-28 | Giới hạn upload 750 MB (ghi chú trên UI, chặn ngay ở trình duyệt); nút View dạng button; click tile/ảnh preview để mở | FE-06 | Xong (FE-06) |
| CR-03 | 2026-12-28 | Nhãn cảnh báo "Chỉ hiển thị band 1 / N band" cho raster `fallback-gray` | FE-07 | Xong (FE-07) |
| CR-04 | 2026-12-28 | Map Viewer: trang chủ MapLibre + OpenFreeMap, tile XYZ bằng rio-tiler, GeoJSON, Layer Manager; legacy chuyển sang `/raster-viewer`; upload 5 GB có thanh tiến độ | SH-02, BE-05..BE-08, FE-08..FE-11, INT-02 | Xong (SH-02, BE-05..BE-08, FE-08 xong 2026-12-28; FE-09..FE-11, INT-02 xong 2026-12-29), đã nghiệm thu ở INT-02 |
| CR-05 | 2026-12-29 | Đổi basemap trên giao diện: 4 nền vector OpenFreeMap, OSM raster, "Không nền", "Nền cấu hình" từ env; giữ overlay khi đổi; tự chuyển "Không nền" khi style lỗi; ghi nhớ lựa chọn | FE-12..FE-14, INT-03 | Xong (FE-12..FE-14, INT-03 xong 2026-12-29), đã nghiệm thu ở INT-03 |
| CR-06 | 2026-12-29 | Thiết kế lại giao diện Map Viewer: map toàn màn hình, panel nổi có tab Layer/Dataset, theme sáng/tối, kéo-thả upload, basemap picker có ảnh, toast | SH-03, FE-15..FE-20, INT-04 | SH-03, FE-15..FE-20 xong (2026-12-29..30); INT-04 tạm dừng ~85% (2026-12-30), làm tiếp sau CR-09 |
| CR-07 | 2026-12-29 | Chỉnh hiển thị raster khi xem trên Map Viewer: đổi mode (RGB, Gray, Gray đảo ngược, Palette, Color ramp) trên mọi raster, preset stretch hoặc kéo min/max chung, khôi phục mặc định; không đổi mặc định trên server | BE-09, BE-10, FE-21, FE-22; mở rộng SH-03, FE-16, INT-04 | BE-09, BE-10, FE-21, FE-22 xong (2026-12-29..30); INT-04 tạm dừng ~85% (2026-12-30), làm tiếp sau CR-09 |
| CR-08 | 2026-12-30 | Chỉnh hiển thị vector khi xem: chọn màu (8 màu đã đo tương phản + màu tùy ý), độ dày nét, cỡ điểm, độ đục vùng tô theo từng layer, khôi phục mặc định; chỉ trong phiên | FE-23, FE-24; mở rộng INT-04 | FE-23, FE-24 xong (2026-12-30); INT-04 tạm dừng ~85% (2026-12-30), làm tiếp sau CR-09 |
| CR-09 | 2026-12-30 | Chọn vùng (vẽ rectangle/polygon bằng terra-draw, hoặc chọn polygon của vector layer) và tính NDVI trong vùng từ giá trị gốc; chọn band Red/NIR, scale/offset; lưu vùng thành Dataset | SH-04, SH-05, BE-11..BE-14, FE-25..FE-33, INT-05 | Xong (SH-04, SH-05, BE-11..BE-14, FE-25..FE-28, FE-30, INT-05; 2026-12-30), đã nghiệm thu ở INT-05; FE-31, FE-32, FE-33 bổ sung sau nghiệm thu (kiểm tra riêng trên Chrome); FE-29 hoãn sang CR sau |
| CR-10 | 2026-12-31 | Mỗi lần tính chỉ số tự tạo layer vector kết quả: vùng chia thành polygon theo dải giá trị 0,1 tô theo color ramp (đổi được), viền vùng; chỉ trong phiên; click hiện giá trị pixel và số liệu vùng. Bản 2 (chiều 31/12) thay bản 1 (một polygon một màu theo mean) sau khi người dùng xem mockup | BE-15..BE-17, SH-06, FE-34..FE-37, INT-06 | Xong (BE-15..BE-17, SH-06, FE-34..FE-37, INT-06; 2026-12-31), đã nghiệm thu ở INT-06 (11/11) |
| CR-11 | 2026-12-31 | Sau nghiệm thu lại: mục Cài đặt "Chuyển vị trí" (mặc định chuyển ngay, không bay); dòng diện tích/pixel rõ ràng; stretch RGB theo từng kênh có hàng chọn kênh; ẩn "Không stretch", "Tùy chỉnh" chỉ khi chỉnh tay, câu mô tả preset | SH-07, BE-18, FE-38..FE-41, INT-07 | Xong (SH-07, BE-18, FE-40, FE-38, FE-39, FE-41, INT-07); §9 đạt 11/11 |
| CR-13 | 2026-12-31 | Kéo vùng rồi Tính lại NDVI làm thêm layer kết quả mới, layer cũ ở nguyên chỗ cũ. Khoá layer = raster + vùng (không gồm hình dạng, band, scale): cùng khoá thì thay kết quả, khác thì layer mới | FE-43 (sửa spec CR-10 §3 #5) | Xong (FE-43, Chrome đạt) |
| CR-12 | 2026-12-31 | Ảnh nhiều band mặc định hiển thị RGB: tìm R/G/B theo nhãn màu → tên band → bước sóng → thứ tự band (≥ 3 band, có nhãn "màu ghép"); `RENDER_VERSION` 2; script tính lại raster cũ | BE-19, BE-20, FE-42; dùng chung SH-07, INT-07 | Xong (BE-19, BE-20, FE-42, INT-07); §9 đạt 8/8; script chưa chạy trên `storage/` thật |

### 7.1. CR-01 — Detail viewer với tile lân cận

**Yêu cầu:** Bấm View vẫn mở tab mới `/rasters/{id}/tiles/{x}/{y}`, nhưng trang hiện tile đó trong toàn bộ raster ở độ phân giải gốc. Không tải toàn bộ ảnh: chỉ tải tile cần để lấp khung nhìn, và tải tiếp khi người dùng cuộn sang hướng khác.

**Quyết định đã chốt (2026-12-28):**
1. Một mức zoom, tỷ lệ 1:1 với pixel gốc. Không phóng to/thu nhỏ.
2. Di chuyển bằng cuộn (chuột, trackpad, thanh cuộn, bàn phím) và kéo chuột để pan.
3. Giữ viền quanh tile đã chọn trong lúc cuộn.
4. URL giữ nguyên tile ban đầu, không cập nhật theo vị trí cuộn.
5. Mặc định: khung nhìn chiếm phần chiều cao còn lại của cửa sổ; tải sẵn 1 vòng tile quanh khung nhìn.

**Phương án:** khung cuộn native + `<img>` ảo hoá (không thêm thư viện bản đồ). Đã cân nhắc Leaflet/OpenLayers/OpenSeadragon: chỉ đáng dùng khi cần zoom nhiều cấp, việc này cần backend có tile pyramid và vẫn nằm ngoài phạm vi.

**Ảnh hưởng:**
- Spec: §1, §3.3, §4.2, §9, §10 mục 6; lịch sử ở §12.
- Backend, API contract, cache: không đổi. API tile `size=512` đã trả tile 1:1, tile biên đúng kích thước thật; quay lại vùng cũ dùng HTTP cache của trình duyệt.
- FE-04: giữ làm lịch sử; phần hiển thị được thay bởi FE-05.
- INT-01: thêm phụ thuộc FE-05, cập nhật tiêu chí 6, TC-INT01-02 và giới hạn đã biết trong README.

**Ảnh lớn hơn 512 px:** 512 là kích thước một tile tính bằng pixel gốc, không phải độ phân giải của cả ảnh. Với mặc định (`TILE_SIZE` = 512, `size` = 512), mọi raster đều hiện đủ chi tiết gốc; ảnh càng lớn thì càng nhiều tile và vùng cuộn càng rộng. Chỉ không đạt 1:1 khi cấu hình `TILE_SIZE` lớn hơn output size lớn nhất.

### 7.2. CR-02 — Upload file nặng, nút View, click tile

**Bối cảnh:** đo ngày 2026-12-28, file 902 MB (20 000 × 20 000, nén, không overview) upload và xử lý mất ~33 s trên máy cục bộ, RAM ổn định. Rủi ro chính với file nặng: giới hạn chỉ được kiểm tra sau khi nhận hết file, không có tiến độ, file ghi 2 lần lên đĩa, timeout 5 phút của Node khi qua Vite dev.

**Quyết định đã chốt (2026-12-28):**
1. Với MVP chỉ giới hạn dung lượng để luồng upload chạy ổn: mặc định **750 MB** (`750 × 1024 × 1024` byte). Không làm thanh tiến độ, xử lý nền hay upload chia phần.
2. Frontend **ghi cứng** giới hạn (không thêm endpoint cấu hình); backend vẫn kiểm tra lại.
3. Có dòng ghi chú cho người dùng về định dạng và giới hạn ngay dưới ô chọn file.
4. Nút View dạng button nổi bật, không dễ bị bỏ sót.
5. Click thẳng vào tile cũng mở trang detail như bấm View. Giả định: áp dụng cho tile trên thumbnail và ảnh preview trong popover.

**Ảnh hưởng:** spec §3.2, §3.3, §6.2, §10 mục 5 (lịch sử ở §12); backend chỉ đổi giá trị mặc định; API contract không đổi; README cập nhật giới hạn.

### 7.3. CR-04 — Map Viewer

**Yêu cầu:** [`specs/map-viewer-upgrade-spec.md`](../specs/map-viewer-upgrade-spec.md). Trang chủ mới là bản đồ MapLibre với basemap OpenFreeMap Positron. Upload GeoTIFF có định vị và hiển thị đúng vị trí bằng tile XYZ 256 px do rio-tiler sinh theo yêu cầu. Upload và hiển thị GeoJSON. Quản lý layer: Lên/Xuống giữa raster và vector, ẩn/hiện, opacity, zoom tới, gỡ. Raster Viewer cũ chuyển sang `/raster-viewer`.

**Quyết định đã chốt (2026-12-28):** đầy đủ ở spec §16. Tóm tắt:
1. Basemap OpenFreeMap công khai, không tự host hay proxy; demo không dùng dữ liệu nhạy cảm.
2. Upload raster tối đa 5 GB, không giới hạn pixel (bật lại được qua env). GeoJSON tối đa 50 MB, 100 000 feature, 1 000 000 tọa độ.
3. Thanh tiến độ hai giai đoạn (% byte đã gửi bằng XHR, rồi "Đang xử lý…"), có nút Hủy; không có background job.
4. Legacy chỉ giữ lại, không làm thêm; chấp nhận legacy chậm khi map đang tải tile. Vẫn chạy test có sẵn.
5. `minZoom = 0`; tạo overview ngoài `original.tif.ovr` khi upload raster chưa có overview và cạnh dài hơn 1024 px.
6. rio-tiler chỉ đọc và reproject; tô màu dùng lại `render.to_png` với `metadata.render`, nên màu khớp thumbnail và tile legacy.
7. URL tile bản đồ có version (`?v=r{render.version}-m{MAP_RENDER_VERSION}`): đúng version → `immutable`, thiếu/lệch → `no-cache`.
8. Raster lên map cần CRS + affine transform và reproject được; bounds cắt về ±85.051129; raster cũ được tính bù khi đọc.
9. GeoJSON: không `crs` → WGS84; `crs` cũ WGS84/EPSG:4326/CRS84 được chấp nhận nếu tọa độ đúng lon/lat; CRS khác bị từ chối; từ chối `GeometryCollection`.
10. Overlay nằm trên toàn bộ basemap, kể cả nhãn.
11. Route legacy: `/raster-viewer`, `/raster-viewer/rasters/:id/tiles/:x/:y`; URL cũ redirect sang URL mới.

**Ảnh hưởng:**
- Backend: thêm `rio-tiler`; module mới `overview.py`, `geo.py`, `map_tile.py`, `vector.py`, router `vectors.py`; đổi mặc định giới hạn upload; metadata raster thêm field địa lý và object `map`. API legacy không đổi.
- Frontend: thêm `maplibre-gl`; route mới; `MapView`, panel upload có tiến độ, danh sách dataset, Layer Manager. Legacy chỉ đổi path và hằng số giới hạn dùng chung.
- Storage: thêm `storage/vectors/`, `cache/map-tiles/`, `original.tif.ovr`. Dữ liệu cũ không cần migration.
- Tài liệu: `docs/api-contract.md` (SH-02), `README.md` (INT-02).

**Thứ tự:** SH-02 → BE-05 → BE-06 → BE-07 → BE-08 → FE-08 → FE-09 → FE-10 → FE-11 → INT-02. Ước lượng ~1005 phút (≈ 16,8 giờ), dự phòng thêm 1–3 giờ cho WebGL headless và đo hiệu năng.

### 7.4. CR-05 — Đổi basemap

**Yêu cầu:** [spec Map Viewer §17](../specs/map-viewer-upgrade-spec.md#17-cr-05--đổi-basemap-29122026). Yêu cầu bị sót trong sprint 2: người dùng chọn được bản đồ nền, gồm cả basemap vector và raster. Chỉ sửa frontend.

**Quyết định đã chốt (2026-12-29):** đầy đủ ở spec §17.8. Tóm tắt:
1. Đổi nền bằng `setStyle(…, { diff: false })`, thêm lại overlay từ state khi `style.load`. Không dùng `transformStyle` vì MapLibre 6.23.1 chờ style trước tải xong, nên style lỗi làm treo các lần đổi sau.
2. Danh mục cố định trong code: OpenFreeMap Positron (mặc định), Liberty, Bright, Dark; OSM Standard (chỉ demo); "Không nền". `VITE_BASEMAP_STYLE_URL` thành mục "Nền cấu hình" và là mặc định nếu được đặt. Bỏ Esri và EOX (license thương mại).
3. Trường của mục raster: `tiles`, `tileSize` (256), `scheme` (`xyz`), `minzoom`/`maxzoom` (0/19), `attribution` (bắt buộc), `bounds` (tuỳ chọn).
4. Ghi nhớ lựa chọn trong `localStorage`; lựa chọn tự động khi lỗi không được ghi.
5. Style lỗi (cả lúc mở trang) → tự chuyển "Không nền" để overlay vẫn hiện; lỗi tile → chỉ banner; không tự quay về nền trước.
6. Attribution luôn hiện đầy đủ (`compact: false`). Bảng màu vector giữ nguyên.
7. `<select>` gốc cuối mục Layer, nhóm Vector/Raster, "Không nền" cuối. Không khoá upload hay ô chọn khi đổi nền.
8. INT-03 kiểm tra kịch bản K1–K11 (spec §17.6) và ghi kết quả được / không được / không làm.

**Ảnh hưởng:**
- Frontend: module mới `basemaps.ts`, `basemapSwitcher.ts`, `basemapMessages.ts`, component `BasemapPicker.vue`; sửa `config.ts`, `useMapLibre.ts`, `useLayers.ts`, `basemapStatus.ts`, `MapView.vue`.
- Backend, API contract, storage: không đổi.
- Tài liệu: spec §5.2, §16 #1, §17; `README.md` (INT-03).

**Thứ tự:** FE-12 → FE-13 → FE-14 → INT-03. Ước lượng ~405 phút (≈ 6,75 giờ).

### 7.5. CR-06 — Thiết kế lại giao diện Map Viewer

**Yêu cầu:** [`specs/map-viewer-redesign-spec.md`](../specs/map-viewer-redesign-spec.md). Phản hồi "design quá xấu" (29/12/2026). Chỉ frontend của Map Viewer; legacy giữ nguyên.

**Quyết định đã chốt (2026-12-29):** đầy đủ ở spec §3. Tóm tắt:
1. Phương án B: map-first, panel nổi (tab Layer/Dataset), nút Basemap nổi, toast.
2. Không branding; tên "Map Viewer".
3. Theme sáng/tối, mặc định tối, ghi nhớ; độc lập với basemap.
4. Thêm `@lucide/vue` (thay `lucide-vue-next` đã deprecated) và `@fontsource-variable/inter`.
5. Tiếng Việt, giữ thuật ngữ GIS tiếng Anh.
6. Ảnh xem trước basemap chụp tĩnh, commit vào repo.
7. Duyệt HTML mockup trước khi code component (sau SH-03).
8. Desktop ≥ 1024 px là chính; 768–1023 panel đè map; < 768 không tối ưu.
9. Kéo-thả 1 file mỗi lần; đổi thứ tự layer bằng icon lên/xuống.
10. Link legacy nhỏ ở chân panel; token và font chỉ trong Map Viewer.

**Ảnh hưởng:**
- Frontend: thư mục mới `components/ui/`; module mới `theme.ts`, `rovingFocus.ts`, `toasts.ts`, `fileDrop.ts`, `basemapThumbnails.ts`; composable mới `useTheme.ts`, `useToasts.ts`, `useUpload.ts`; viết lại `MapView.vue`, `LayerPanel.vue`, `DatasetList.vue`, `MapUploadPanel.vue`, `BasemapPicker.vue`; `style.css` có token; ảnh `assets/basemaps/`. Câu chữ trong `basemapMessages.ts`, `mapReasonMessages.ts`, `uploadMessages.ts` (spec §8).
- Backend, API contract, storage: không đổi.
- Tài liệu: spec CR-06; `docs/design/` (mockup); spec Map Viewer §17.8 #8 ghi chú thay thế; `README.md` (INT-04).

**Thứ tự:** SH-03 → (duyệt mockup) → FE-15 → FE-16 → FE-17 → FE-18 → FE-19 → FE-20 → INT-04. FE-18 và FE-19 độc lập với nhau sau FE-17. Ước lượng ~870 phút (≈ 14,5 giờ), chưa tính thời gian chờ duyệt. Từ 2026-12-29 làm xen kẽ với CR-07, thứ tự chung ở §7.6.

### 7.6. CR-07 — Chỉnh hiển thị raster khi xem

**Yêu cầu:** [`specs/raster-style-control-spec.md`](../specs/raster-style-control-spec.md). Giữ cách chọn tự động lúc upload làm mặc định, nhưng khi xem raster trên Map Viewer người dùng đổi được mode (chỉ chọn) và stretch (preset hoặc kéo min/max).

**Quyết định đã chốt (2026-12-29):** đầy đủ ở spec §3. Tóm tắt:
1. Không bao giờ đổi mặc định trên server; style chỉ trong phiên, theo layer.
2. Mọi mode chọn được trên mọi raster: RGB (chọn band), Gray (chọn band), Gray đảo ngược, Palette, Color ramp. Không làm hillshade, RGBA riêng.
3. Preset: Mặc định, Min–Max, P2–98, Mean ± 2σ, Không stretch, Custom. Không làm P1–99, P5–95.
4. Min/max chỉnh tay là một mức chung cho cả ảnh.
5. Có nút "Khôi phục mặc định". Chỉ Map Viewer.
6. Tham số style trên URL map tile, backend render bằng pipeline hiện có; tile có style không ghi cache đĩa.
7. Thống kê ước lượng từ ảnh thu nhỏ, tính theo yêu cầu (không lưu vào metadata).
8. Danh sách color ramp (5 ramp) duyệt cùng mockup SH-03.

**Ảnh hưởng:**
- Backend: module mới `ramps.py`, `stats.py`; sửa `render.py`, `map_tile.py`, `api/rasters.py`, `storage.py`; endpoint mới `/api/rasters/{id}/stats`, `/api/render/ramps`. `metadata.render`, `RENDER_VERSION`, thumbnail, tile legacy không đổi.
- Frontend: module mới `rasterStyle.ts`, component `RasterStylePanel.vue`, `UiSelect.vue`; sửa `api.ts`, `layerStack.ts`, `layerSync.ts`, `useLayers.ts`, `LayerPanel.vue`.
- Storage: thư mục cache mới `cache/stats/`. Không migration.
- Tài liệu: spec CR-07; spec CR-06 (§6, §7.3 tham chiếu); `docs/api-contract.md` (BE-09, BE-10); `README.md` (INT-04).

**Thứ tự chung CR-06 + CR-07:** SH-03 (mockup gồm khối Style và ramp) → trong lúc chờ duyệt: BE-09 → BE-10 → FE-21 (và FE-15) → (duyệt mockup) → FE-16 → FE-17 → FE-18 → FE-22 → FE-19 → FE-20 → INT-04 (nghiệm thu chung). Phần thêm của CR-07: ~555 phút (≈ 9,25 giờ) = BE-09 90 + BE-10 120 + FE-21 120 + FE-22 150 + SH-03 15 + FE-16 15 + INT-04 45.

### 7.7. CR-08 — Chỉnh hiển thị vector khi xem

**Yêu cầu:** [`specs/vector-style-control-spec.md`](../specs/vector-style-control-spec.md). Người xem chọn màu cho từng vector layer, kèm độ dày nét, cỡ điểm và độ đục vùng tô.

**Quyết định đã chốt (2026-12-30):** đầy đủ ở spec §3. Tóm tắt:
1. Gói B: màu + độ dày nét + cỡ điểm + độ đục vùng tô. Xem thuộc tính, tô theo thuộc tính, nhãn: CR sau.
2. Style chỉ trong phiên, theo layer (như CR-07).
3. Làm CR-08 trước, INT-04 nghiệm thu chung CR-06 + CR-07 + CR-08 một lượt.
4. Một màu cho cả layer; bảng 8 màu đạt ≥ 3:1 trên nền basemap sáng nhất và tối nhất; có màu tùy ý.
5. **Đã chốt 2026-12-30:** dùng bảng 8 màu cho cả màu tự gán khi thêm layer (spec §3 #5).

**Ảnh hưởng:**
- Frontend: module mới `vectorStyle.ts`, `vectorStyleMessages.ts`, component `VectorStylePanel.vue`; sửa `layerStack.ts`, `layerStyles.ts`, `layerSync.ts`, `useLayers.ts`, `LayerPanel.vue`.
- Backend, API, storage: không đổi. Không migration.
- Tài liệu: spec CR-08; `frontend/CLAUDE.md` (FE-24); `README.md` (INT-04).

**Thứ tự:** FE-23 → FE-24 → INT-04 (nghiệm thu chung CR-06 + CR-07 + CR-08). Phần thêm: ~170 phút = FE-23 60 + FE-24 90 + INT-04 20.

**Truy vết tiêu chí nghiệm thu (§9 của spec CR-08):**

| # | Tiêu chí §9 | Task | Test case |
|---|---|---|---|
| 1 | Hiển thị mặc định không đổi | FE-23, INT-04 | TC-FE23-01, TC-INT04-11 |
| 2 | 8 màu + màu tùy ý áp đúng; ô màu ở dòng đổi theo | FE-23, FE-24 | TC-FE23-02, TC-FE24-02 |
| 3 | Độ dày, cỡ điểm, tô vùng; control theo loại hình học | FE-23, FE-24 | TC-FE23-03, TC-FE23-04, TC-FE24-03 |
| 4 | Opacity và độ đục vùng tô kết hợp đúng | FE-23 | TC-FE23-05 |
| 5 | Khôi phục mặc định, focus không mất | FE-23, FE-24 | TC-FE23-07, TC-FE24-04 |
| 6 | Style giữ khi đổi basemap/theme/thứ tự/ẩn hiện/Opacity; mất khi gỡ hoặc tải lại | FE-23, FE-24, INT-04 | TC-FE23-06, TC-FE24-06, TC-INT04-11 |
| 7 | Bảng màu đạt ≥ 3:1 | FE-23 | TC-FE23-08 |
| 8 | Bàn phím, nhãn, axe | FE-24, INT-04 | TC-FE24-05, TC-INT04-05, TC-INT04-11 |
| 9 | Vitest, build; legacy không đổi | FE-23, FE-24, INT-04 | TC-FE23-10, TC-FE24-07, TC-INT04-01, TC-INT04-03 |
| 10 | README | INT-04 | TC-INT04-08 |


### 7.8. CR-09 — Chọn vùng và tính NDVI

**Yêu cầu:** [`specs/region-index-analysis-spec.md`](../specs/region-index-analysis-spec.md). Chọn một vùng trên Map Viewer (vẽ hoặc lấy polygon từ vector layer), rồi tính NDVI trong vùng trên một raster. NDVI trước, chỉ số khác ở CR sau.

**Quyết định đã chốt (2026-12-30):** đầy đủ ở spec §3. Tóm tắt:
1. Hai nguồn vùng: vẽ rectangle/polygon và chọn polygon từ vector layer có sẵn.
2. Thống kê trước; lớp màu NDVI để sau (tái sử dụng tham số style tile CR-07 và ramp).
3. Lưu vùng đã vẽ thành vector dataset qua `POST /api/vectors`; không bắt buộc lưu mới được tính.
4. Không hardcode thứ tự band: người dùng chọn Red/NIR, chỉ gợi ý khi metadata đủ thông tin (không đoán theo mã band).
5. Scale/offset áp đúng một lần; mặc định từ file, ghi đè theo band thay giá trị của file.
6. Mỗi lần tính một vùng/feature; batch ở CR sau.
7. Vẽ bằng `terra-draw` + `terra-draw-maplibre-gl-adapter`, toolbar tự dựng; vùng vẽ giữ khi đổi basemap và luôn nằm trên overlay.
8. `fid` số nguyên cố định do backend gán vào `id` của feature; `id` gốc chuyển sang `sourceId`; dataset cũ được bổ sung.
9. Nhiều vùng vẽ trong phiên, chọn một để tính; mockup duyệt trước frontend.
10. SH-04 là điểm dừng: terra-draw không chạy được với MapLibre của repo thì dừng và báo người dùng.

**Ảnh hưởng:**
- Backend: module mới `indices.py`, `analysis.py`; sửa `vector.py`, `raster.py`, `config.py`, `api/vectors.py`, `api/rasters.py`; endpoint mới `POST /api/rasters/{id}/analysis/index`, `GET /api/vectors/{id}/features`; field mới `bandInfo`, `indexBandSuggestion`, `featureIds`.
- Storage: `data.geojson` của vector được bổ sung `fid` (ghi nguyên tử, `original.*` không đổi). Metadata raster được bổ sung thông tin band. Không có migration chạy riêng.
- Frontend: dependency `terra-draw`, `terra-draw-maplibre-gl-adapter`; module mới `drawRegions.ts`, `useDraw.ts`, `analysis.ts`, `analysisMessages.ts`, `drawMessages.ts`; component `DrawToolbar.vue`, `AnalysisPanel.vue`; tab thứ ba "Phân tích"; sửa `api.ts`, `MapView.vue`, có thể `useLayers.ts`/`layerSync.ts` (thứ tự lớp).
- Tài liệu: spec CR-09; `docs/api-contract.md` (BE-11..BE-14); mockup (SH-05); `frontend/CLAUDE.md` (FE-25, FE-28); `README.md` (INT-05).

**Thứ tự:** SH-04 (điểm dừng) → SH-05 (mockup, chờ duyệt) song song BE-11 → BE-12 → BE-13 → (duyệt mockup) → FE-25 → FE-26 → FE-27 → FE-28 → BE-14 → FE-30 → INT-05 → FE-31 → FE-32 → FE-33 (bổ sung sau nghiệm thu theo yêu cầu người dùng). FE-29 hoãn ngày 30/12/2026 theo quyết định của người dùng (vùng vẽ chỉ dùng trong phiên). BE-14 và FE-30 thêm ngày 30/12/2026 theo yêu cầu người dùng (danh sách raster theo vùng), làm trước FE-29. BE-11, BE-12 không phụ thuộc SH-04 nên có thể làm trước nếu cần. Ước lượng ~1575 phút (≈ 26 giờ, gồm 135 phút của BE-14 và FE-30), chưa tính thời gian chờ duyệt.

**Truy vết tiêu chí nghiệm thu (§10 của spec CR-09):**

| # | Tiêu chí §10 | Task | Test case |
|---|---|---|---|
| 1 | terra-draw chạy với MapLibre của repo; vẽ, sửa, xoá | SH-04, FE-25, FE-26 | TC-SH04-01..03, TC-FE25-01, TC-FE26-01 |
| 2 | Đổi basemap giữ vùng vẽ và feature đang chọn, luôn trên cùng | SH-04, FE-25, FE-27, INT-05 | TC-SH04-04, TC-SH04-05, TC-FE25-02..04, TC-FE27-03, TC-INT05-03 |
| 3 | Chọn polygon bằng click và danh sách; đúng geometry theo `fid` | BE-11, FE-27 | TC-BE11-01..05, TC-FE27-01, TC-FE27-02 |
| 4 | NDVI đúng (NoData, lỗ, một phần ngoài raster, CRS khác); chỉ chọn được raster phủ vùng | BE-13, BE-14, FE-28, FE-30 | TC-BE13-01..07, TC-FE28-02, TC-BE14-01, TC-FE30-01..04 |
| 5 | Scale/offset từ file, ghi đè, không áp hai lần | BE-12, BE-13 | TC-BE12-06, TC-BE13-04 |
| 6 | Gợi ý Red/NIR đúng quy tắc, không gợi ý khi thiếu thông tin | BE-12, FE-28 | TC-BE12-01..05, TC-FE28-03 |
| 7 | Mã lỗi rõ ràng; đủ trạng thái UI | BE-13, FE-28 | TC-BE13-09, TC-FE28-01, TC-FE28-04, TC-FE28-05 |
| 8 | Lưu vùng thành Dataset, chọn lại được — **hoãn** | FE-29 (hoãn) | — |
| 9 | Bàn phím, nhãn, focus, axe | FE-26, FE-28, FE-30, INT-05 | TC-FE26-03, TC-FE28-06, TC-INT05-02 |
| 10 | pytest, Vitest, build; regression | tất cả, INT-05 | TC-INT05-01, TC-INT05-03 |
| 11 | README | INT-05 | TC-INT05-04 |

### 7.9. CR-10 — Layer kết quả phân tích

**Yêu cầu:** [`specs/analysis-result-layer-spec.md`](../specs/analysis-result-layer-spec.md). Mỗi lần tính chỉ số (NDVI, chỉ số khác sau này), ngoài số liệu còn tạo một layer vector phủ lên vùng đã tính để thể hiện kết quả trên map. Plan CR-09 thiếu yêu cầu này (người dùng phát hiện 31/12/2026).

**Bản 2 (chiều 31/12/2026):** bản 1 tô cả vùng một màu theo mean. Người dùng xem mockup và nói không đúng ý: cần thấy chỗ nào mạnh, chỗ nào yếu bên trong vùng, và click ra giá trị tại điểm đó. Spec, task và mockup làm lại; BE-15 và khung của FE-34 dùng lại (spec §12).

**Quyết định đã chốt (2026-12-31):** đầy đủ ở spec §3. Tóm tắt:
1. Vùng chia thành polygon theo dải giá trị (NDVI: 20 dải đều 0,1 trên [−1, 1]), tô theo color ramp, kèm viền vùng; pixel NoData không tô.
2. Chỉ trong phiên, không lưu lên server; giữ khi đổi basemap.
3. Tự tạo sau mỗi lần tính thành công; không có nút riêng.
4. Click hiện giá trị pixel tại điểm (backend đọc từ file gốc) và số liệu vùng; khối Kết quả trong dòng layer cho bàn phím.
5. Tính lại cùng đầu vào cập nhật layer cũ (nếu còn trên map, giữ ramp và độ đục); đầu vào khác tạo layer mới.
6. Không có ô chọn một màu; có **Dải màu** (color ramp của server) và **Tô vùng** (độ đục, mặc định 0,8). Màu nhạt trên nền sáng là giới hạn đã chấp nhận.
7. Vùng lớn: lưới lập dải giới hạn `MAX_ZONE_PIXELS`, `MAX_ZONE_VERTICES`; vượt thì đọc thô hơn và ghi "ước lượng".
8. Backend trả `zones` và `region.geometry`; frontend không dùng geometry của MapLibre, không tự chia dải.

**Ảnh hưởng:**
- Backend: `services/analysis.py` (hoặc `services/zones.py`): `region.geometry` (xong), `zones`, hàm chia dải dùng chung; endpoint `POST /api/rasters/{id}/analysis/index/pixel`; biến môi trường mới; mẫu `geotiff_4band_ndvi_gradient.tif`. Không đổi storage.
- Frontend: `lib/resultLayer.ts`, `layerStyles.ts`, `layerStack.ts`, `vectorStyle.ts`, `useLayers.ts`, `useAnalysis.ts`, `api.ts`, `LayerPanel.vue`, `MapView.vue`; component mới: khối Style của layer kết quả, khối Kết quả/chú giải, popup. Không thêm dependency.
- Tài liệu: spec CR-10; `docs/api-contract.md` và ghi chú ở spec CR-09 §6.1 (BE-15, BE-16, BE-17); mockup (SH-06); `frontend/CLAUDE.md` (FE-36, FE-37, FE-35); `README.md` (INT-06).

**Thứ tự:** BE-16 ∥ BE-17 ∥ SH-06 (mockup bản 2, chờ duyệt cùng spec) → FE-36 (sau BE-16, không chờ mockup) → (duyệt) → FE-37 → FE-35 (cần BE-17) → INT-06. Còn lại ~930 phút (≈ 15,5 giờ), chưa tính thời gian chờ duyệt. INT-04 (tạm dừng ~85%) vẫn làm sau.

**Trạng thái (2026-12-31): CR-10 xong, INT-06 đạt 11/11.** BE-15, BE-16, BE-17, SH-06, FE-34, FE-36, FE-37, FE-35 và INT-06 đã tick trong `PROGRESS.md` của từng nhóm; kết quả nghiệm thu ở [INT-06](integration/INT-06-result-layer-acceptance.md) và tick §11 của spec. Sau đó CR-11 và CR-12 xong ngày 31/12/2026 (nhánh `sp4-update1`, INT-07 đạt 11/11 và 8/8). Việc còn lại của dự án: INT-04 (tạm dừng ~85%; kiểm CR-07 §11 #3 theo bản sửa của CR-11) và FE-29 (người dùng hoãn); script CR-12 chưa chạy trên `storage/` thật.

**Truy vết tiêu chí nghiệm thu (§11 của spec CR-10):**

| # | Tiêu chí §11 | Task | Test case |
|---|---|---|---|
| 1 | Layer kết quả theo dải đúng hình, đúng dải, đúng thứ tự; NoData không tô; lỗi/huỷ không tạo | BE-15, BE-16, FE-36 | TC-BE15-01, TC-BE15-02, TC-BE16-01..03, TC-FE36-02, TC-FE36-03, TC-FE36-04 |
| 2 | Màu theo ramp; đổi Dải màu/Tô vùng không gọi API; chú giải | FE-36, FE-37 | TC-FE36-01, TC-FE37-01, TC-FE37-03 |
| 3 | Click hiện giá trị pixel đúng, đủ trạng thái | BE-17, FE-35 | TC-BE17-01..04, TC-FE35-02, TC-FE35-03 |
| 4 | Tính lại cùng/khác đầu vào | FE-36 | TC-FE36-02 |
| 5 | Thao tác layer, đổi basemap, tải lại trang | FE-36, INT-06 | TC-FE36-02, TC-FE36-04, TC-INT06-02 |
| 6 | Không lọt vào chọn feature, không gọi API theo `datasetId` giả | FE-34, FE-36 | TC-FE34-04, TC-FE36-04 |
| 7 | Popup mở/đóng, nhiều kết quả, không mở khi đang ở chế độ khác | FE-35 | TC-FE35-01, TC-FE35-04, TC-FE35-05 |
| 8 | Vùng lớn: giới hạn, nhãn "ước lượng", số liệu CR-09 không đổi | BE-16, INT-06 | TC-BE16-04, TC-BE16-06, TC-INT06-02 |
| 9 | Bàn phím, nhãn, focus, axe, theme, viewport | SH-06, FE-37, FE-35, INT-06 | TC-FE37-02, TC-FE37-04, TC-FE35-06, TC-INT06-02 |
| 10 | pytest, Vitest, build; regression | tất cả, INT-06 | TC-INT06-01, TC-INT06-03 |
| 11 | README | INT-06 | TC-INT06-04 |

### 7.10. CR-11 — Chỉnh sửa sau nghiệm thu

**Yêu cầu:** [`specs/map-viewer-refinements-spec.md`](../specs/map-viewer-refinements-spec.md). Người dùng nghiệm thu lại (31/12/2026): hiệu ứng bay khi chuyển vị trí chờ lâu; dòng "Pixel hợp lệ a / b" khó hiểu; muốn chỉnh stretch riêng từng band RGB; không phân biệt "Tùy chỉnh" và "Không stretch".

**Quyết định đã chốt (2026-12-31):** đầy đủ ở spec §3. Tóm tắt:
1. Mục Cài đặt (nút bánh răng ở đầu panel), lựa chọn "Chuyển vị trí": "Chuyển ngay" (mặc định) / "Bay"; ghi nhớ; áp cho cả 5 chỗ phóng tới.
2. "Diện tích tính: … (… pixel)"; dòng "Bỏ qua …" theo lý do chỉ khi có pixel bị loại; giống nhau ở tab Phân tích, khối Kết quả, popup.
3. Stretch RGB theo từng kênh: preset tính theo band của từng kênh, chỉnh tay chỉ đổi kênh đang chọn; hàng "Chỉnh" `R · Band n` kèm khoảng. Thay CR-07 §3 #5.
4. "Không stretch" tạm ẩn; "Tùy chỉnh" chỉ có khi đã chỉnh tay; câu mô tả preset dưới ô Stretch.
5. Mockup SH-07 duyệt trước FE-38, FE-39, FE-41.

**Ảnh hưởng:**
- Backend: `services/tile_style.py` (parse `min`/`max` nhiều số, stretch dự phòng theo từng band). Endpoint `/stats`, `render.py`, version, cache không đổi.
- Frontend: module mới `lib/cameraMotion.ts`, messages của Cài đặt, component popover Cài đặt; sửa `layerSync.ts`, `useLayers.ts`, `useDraw.ts`, `usePickFeature.ts`, `MapView.vue`, `rasterStyle.ts`, `rasterStyleView.ts`, `rasterStyleMessages.ts`, `RasterStylePanel.vue`, `AnalysisResult.vue`, `resultView.ts`, `resultLayer.ts`. Không thêm dependency.
- Tài liệu: spec CR-11; ghi chú ở spec CR-07 (§2, §3 #4–5, §4.2, §6.3, §11 #3) và CR-10 (§6.3, §8.2); `docs/api-contract.md` (BE-18); mockup (SH-07); `frontend/CLAUDE.md` (FE-38, FE-41); `README.md` (INT-07).

**Thứ tự:** SH-07 (chờ duyệt) ∥ BE-18 → FE-40 → (duyệt mockup) → FE-38 → FE-39 → FE-41 → INT-07. Ước lượng ~645 phút (≈ 10,75 giờ), chưa tính thời gian chờ duyệt. INT-04 (tạm dừng ~85%) vẫn làm sau; khi làm tiếp, kiểm CR-07 §11 #3 theo bản sửa của CR-11.

**Truy vết tiêu chí nghiệm thu (§9 của spec CR-11):**

| # | Tiêu chí §9 | Task | Test case |
|---|---|---|---|
| 1 | Mặc định chuyển ngay ở cả 5 chỗ | FE-38, INT-07 | TC-FE38-01, TC-FE38-02, TC-FE38-04, TC-INT07-02 |
| 2 | "Bay", ghi nhớ, storage lỗi | FE-38 | TC-FE38-01, TC-FE38-03, TC-FE38-04 |
| 3 | Popover Cài đặt: bàn phím, nhãn, theme | SH-07, FE-38 | TC-SH07-01, TC-FE38-05 |
| 4 | Dòng diện tích/pixel ở 3 nơi | SH-07, FE-39 | TC-FE39-01..03 |
| 5 | Preset theo band của từng kênh; URL 3 số | BE-18, FE-40 | TC-BE18-02, TC-BE18-04, TC-FE40-01, TC-FE40-03, TC-FE40-08 |
| 6 | Chỉnh tay một kênh; mode 1 band như cũ | FE-40, FE-41 | TC-FE40-02, TC-FE41-01, TC-FE41-02 |
| 7 | Danh sách preset, câu mô tả | FE-40, FE-41 | TC-FE40-04, TC-FE40-06, TC-FE41-03 |
| 8 | API `min`/`max`: một số, ba số, 422, tile mặc định | BE-18 | TC-BE18-01..05 |
| 9 | Bàn phím, nhãn, axe, theme, viewport | SH-07, FE-38, FE-41, INT-07 | TC-SH07-02, TC-FE38-05, TC-FE41-04, TC-INT07-02 |
| 10 | pytest, Vitest, build; regression CR-07, CR-09, CR-10 | tất cả, INT-07 | TC-INT07-01, TC-INT07-03 |
| 11 | README, API contract | BE-18, INT-07 | BE-18 AC6, TC-INT07-04 |

### 7.11. CR-12 — Hiển thị mặc định cho ảnh nhiều band

**Yêu cầu:** [`specs/default-render-mode-spec.md`](../specs/default-render-mode-spec.md). Người dùng (31/12/2026): ảnh nhiều band, kể cả ảnh 4 band dùng tính NDVI và ảnh thiếu thông tin, mặc định hiển thị RGB thay cho xám band 1.

**Quyết định đã chốt (2026-12-31):** đầy đủ ở spec §3. Tóm tắt:
1. Tìm R/G/B theo 4 mức: `colorInterp` → tên band → bước sóng → thứ tự band; mỗi mức cần đúng một band cho mỗi màu, không trộn mức.
2. Không có thông tin và ≥ 3 band (không tính alpha): ghép 3 band đầu, nhãn "màu ghép theo thứ tự band" (phương án B).
3. Raster cũ tính lại bằng script chạy một lần (chạy thử mặc định, sao lưu, `--apply`).
4. `RENDER_VERSION` 1 → 2 (§3.1); `thumbnailUrl` có `?v=`.
5. CR riêng, song song CR-11; dùng chung mockup SH-07 và nghiệm thu INT-07. Gợi ý band NDVI không đổi (không đoán).

**Ảnh hưởng:**
- Backend: `services/raster.py` (`choose_render`), `services/bands.py`, `services/render.py` (`RENDER_VERSION`), `services/upload.py`; script mới `backend/scripts/rerender_defaults.py`. Storage: metadata và thumbnail của raster cũ được ghi lại (có sao lưu `*.v1.*`); cache cũ để lại, xoá tay được.
- Frontend: `lib/api.ts`, `lib/renderNotice.ts`, `lib/rasterStyleMessages.ts`, `RasterStylePanel.vue`.
- Tài liệu: spec CR-12; `docs/api-contract.md` (BE-19); mục 3 dòng "Chọn band"; `README.md` (BE-20, INT-07).
- Triển khai: deploy → chạy thử script → `--apply` → kiểm tra (spec §5.1). Rollback ở spec §5.2.

**Thứ tự:** BE-19 → BE-20 (trong lúc chờ duyệt SH-07) → (duyệt mockup) → FE-42 → INT-07. Ước lượng ~315 phút (≈ 5,25 giờ) = BE-19 120 + BE-20 75 + FE-42 60 + SH-07 15 + INT-07 45.

**Truy vết tiêu chí nghiệm thu (§9 của spec CR-12):**

| # | Tiêu chí §9 | Task | Test case |
|---|---|---|---|
| 1 | Upload mới đúng mode, band, `source`, version 2 | BE-19, INT-07 | TC-BE19-04, TC-INT07-05 |
| 2 | Quy tắc từng mức, alpha, 1–2 band | BE-19 | TC-BE19-01..03 |
| 3 | Gợi ý band NDVI không đổi | BE-19 | TC-BE19-05 |
| 4 | Script: chạy thử, `--apply`, lần hai, lỗi, kiểm tra, rollback | BE-20, INT-07 | TC-BE20-01..05, TC-INT07-05 |
| 5 | Nhãn "màu ghép" ở legacy và Map Viewer | SH-07, FE-42 | TC-FE42-01..03 |
| 6 | "Mặc định" của khối Style khớp quy tắc mới | FE-42, INT-07 | TC-FE42-03, TC-INT07-05 |
| 7 | pytest, Vitest, build; không trả ảnh theo quy tắc cũ | BE-19, BE-20, INT-07 | TC-BE19-06, TC-BE20-02, TC-INT07-01 |
| 8 | README, API contract | BE-19, BE-20, INT-07 | BE-19 AC6, TC-INT07-04 |
