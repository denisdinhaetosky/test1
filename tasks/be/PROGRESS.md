# Backend — Progress

Thứ tự thực hiện. Đánh dấu `[x]` khi task đạt Definition of Done ([tasks/README.md §4](../README.md#4-definition-of-done-áp-dụng-cho-mọi-task)).

| Thứ tự tổng | Xong | ID | Task | Ước lượng | Phụ thuộc |
|---|---|---|---|---|---|
| 2 | [x] | [BE-01](BE-01-config-storage-fixtures.md) | Config, storage service, test fixtures | 30m | SH-01 |
| 3 | [x] | [BE-02](BE-02-raster-metadata-render.md) | Metadata + render pipeline | 75m | BE-01 |
| 4 | [x] | [BE-03](BE-03-thumbnail-upload-api.md) | Thumbnail + API upload/list/get | 45m | BE-02 |
| 5 | [x] | [BE-04](BE-04-tile-api-cache.md) | Tile service + API tile + cache | 45m | BE-02 |
| 15 | [x] | [BE-05](BE-05-upload-limits-external-overviews.md) | Giới hạn upload 5 GB, bỏ giới hạn pixel, overview ngoài (CR-04) | 75m | SH-02 |
| 16 | [x] | [BE-06](BE-06-geospatial-metadata-map-eligibility.md) | Metadata địa lý, điều kiện hiển thị trên map, zoom range, tính bù (CR-04) | 90m | SH-02, BE-05 |
| 17 | [x] | [BE-07](BE-07-web-map-tile-service.md) | Web Map Tile Service: XYZ, rio-tiler, PNG alpha, cache (CR-04) | 150m | BE-06 |
| 18 | [x] | [BE-08](BE-08-vector-geojson-service.md) | Vector Service: upload, kiểm tra, phục vụ GeoJSON (CR-04) | 120m | SH-02 |
| 29 | [x] | [BE-09](BE-09-band-stats-ramps-api.md) | Thống kê theo band và danh sách color ramp (CR-07) | 90m | — |
| 30 | [x] | [BE-10](BE-10-map-tile-style-params.md) | Tham số style trên URL map tile (CR-07) | 120m | BE-09 |
| 43 | [x] | [BE-11](BE-11-vector-feature-ids.md) | `fid` cố định cho vector, bổ sung dataset cũ, danh sách feature (CR-09) | 120m | — |
| 44 | [x] | [BE-12](BE-12-band-info-suggestion.md) | Thông tin band và gợi ý Red/NIR trong metadata (CR-09) | 75m | — |
| 46 | [x] | [BE-13](BE-13-index-analysis-api.md) | Endpoint tính chỉ số trong vùng (NDVI) (CR-09) | 210m | BE-11, BE-12 |
| 53 | [x] | [BE-14](BE-14-feature-bbox.md) | `bbox` của từng feature trong danh sách feature (CR-09) | 45m | BE-11 |
| 58 | [x] | [BE-15](BE-15-analysis-region-geometry.md) | Geometry của vùng trong response tính chỉ số (CR-10) | 45m | BE-13 |
| 63 | [x] | [BE-16](BE-16-analysis-zones.md) | Polygon theo dải giá trị trong response tính chỉ số, mẫu NDVI gradient (CR-10, bản 2) | 180m | BE-15 |
| 64 | [x] | [BE-17](BE-17-analysis-pixel-value.md) | Endpoint giá trị pixel của chỉ số (CR-10, bản 2) | 90m | BE-13 |
| 68 | [x] | [BE-18](BE-18-per-band-stretch-params.md) | `min`/`max` theo từng band trên URL map tile (CR-11) | 60m | — |
| 74 | [x] | [BE-19](BE-19-default-rgb-detection.md) | Chọn R/G/B mặc định theo 4 mức, `render.source`, `RENDER_VERSION` 2 (CR-12) | 120m | — |
| 75 | [x] | [BE-20](BE-20-rerender-existing-rasters.md) | Script tính lại mặc định cho raster đã upload (CR-12) | 75m | BE-19 |

Tổng nhóm: ~1290 phút (MVP 195 + CR-04 435 + CR-07 210 + CR-09 450); CR-10 thêm 45 phút.

## Checklist

- [x] **BE-01** — Config, storage service, test fixtures
- [x] **BE-02** — Metadata + render pipeline (band, palette, P2–98, mask)
- [x] **BE-03** — Thumbnail + API upload/list/get
- [x] **BE-04** — Tile service + API tile + cache
- [x] **BE-05** — Giới hạn upload 5 GB, bỏ giới hạn pixel, overview ngoài (CR-04)
- [x] **BE-06** — Metadata địa lý, điều kiện hiển thị trên map, zoom range, tính bù (CR-04)
- [x] **BE-07** — Web Map Tile Service: XYZ, rio-tiler, PNG alpha, cache (CR-04)
- [x] **BE-08** — Vector Service: upload, kiểm tra, phục vụ GeoJSON (CR-04)
- [x] **BE-09** — Thống kê theo band và danh sách color ramp (CR-07)
- [x] **BE-10** — Tham số style trên URL map tile (CR-07)
- [x] **BE-11** — `fid` cố định cho vector, bổ sung dataset cũ, danh sách feature (CR-09)
- [x] **BE-12** — Thông tin band và gợi ý Red/NIR trong metadata (CR-09)
- [x] **BE-13** — Endpoint tính chỉ số trong vùng (NDVI) (CR-09)
- [x] **BE-14** — `bbox` của từng feature trong danh sách feature (CR-09)
- [x] **BE-15** — Geometry của vùng trong response tính chỉ số (CR-10)
- [x] **BE-16** — Polygon theo dải giá trị trong response tính chỉ số (CR-10, bản 2)
- [x] **BE-17** — Endpoint giá trị pixel của chỉ số (CR-10, bản 2)
- [x] **BE-18** — `min`/`max` theo từng band trên URL map tile (CR-11)
- [x] **BE-19** — Chọn R/G/B mặc định theo 4 mức, `render.source`, `RENDER_VERSION` 2 (CR-12)
- [x] **BE-20** — Script tính lại mặc định cho raster đã upload (CR-12)

Lệnh test chung: `docker compose run --rm backend pytest -q`

## Ghi chú

_Ghi blocker, thay đổi phạm vi hoặc quyết định phát sinh tại đây._
- 2026-12-28 — CR-04 (Map Viewer): thêm BE-05..BE-08. Xem [tasks/README.md §7.3](../README.md#73-cr-04--map-viewer).
- 2026-12-29 — INT-02 sửa hai lỗi của CR-04 (chi tiết ở INT-02): BE-07 đọc `nearest` khi zoom thấp hơn zoom gốc trên 5 mức với raster EPSG:3857 (trước đó `average` làm tile zoom thấp treo hàng phút); BE-06 chỉ lưu `REPROJECTION_FAILED` khi file thiếu hoặc hỏng.
- 2026-12-29 — BE-04 và BE-07: sửa race khi nhiều request cùng một tile chưa cache trả 500 trên bind mount Windows (`cached_file`, `write_bytes_if_absent`). Chi tiết trong [integration/PROGRESS.md](../integration/PROGRESS.md).
- 2026-12-29 — CR-07 (chỉnh hiển thị raster khi xem): thêm BE-09, BE-10, làm trong lúc chờ duyệt mockup SH-03. Xem [tasks/README.md §7.6](../README.md#76-cr-07--chỉnh-hiển-thị-raster-khi-xem).
- 2026-12-30 — CR-09 (chọn vùng và tính NDVI, nhánh `sprint4`): thêm BE-11, BE-12, BE-13, làm trong lúc chờ duyệt mockup SH-05. Xem [tasks/README.md §7.8](../README.md#78-cr-09--chọn-vùng-và-tính-ndvi).
- 2026-12-30 — BE-11 xong: `fid` cố định trong `id` của feature (`sourceId` giữ id gốc), đánh số một lần cho dataset cũ, `GET /api/vectors/{id}/features`; pytest 315. Thêm marker `featureIds` trong `data.geojson` để chịu được dừng giữa chừng. Chi tiết trong [BE-11](BE-11-vector-feature-ids.md).
- 2026-12-30 — BE-12 xong: `bandInfo` và `indexBandSuggestion` (colorInterp > description > wavelength, không đoán theo mã band), bổ sung một lần cho raster cũ; pytest 365. `sentinel2_small.tif` thật có tên band nên gợi ý 3/4. Chi tiết trong [BE-12](BE-12-band-info-suggestion.md).
- 2026-12-30 — BE-13 xong: `POST /api/rasters/{id}/analysis/index` (NDVI trong vùng từ giá trị gốc, scale/offset áp một lần, đọc thu nhỏ khi vượt `MAX_ANALYSIS_PIXELS`); pytest 456; vùng nhỏ < 80 ms, toàn raster 95 triệu pixel ≈ 1 s. Chi tiết và điểm cần biết trong [BE-13](BE-13-index-analysis-api.md).
- 2026-12-30 — BE-14 xong (bổ sung cho FE-30): `bbox` của từng feature trong `GET /api/vectors/{id}/features`; pytest 457. Chi tiết trong [BE-14](BE-14-feature-bbox.md).
- 2026-12-31 — BE-15 xong (CR-10): `region.geometry` trong response `analysis/index`; pytest 459. Chi tiết trong [BE-15](BE-15-analysis-region-geometry.md).
- 2026-12-31 — CR-10 (layer kết quả phân tích): thêm BE-15 (`region.geometry` trong response tính chỉ số), làm song song SH-06. Xem [tasks/README.md §7.9](../README.md#79-cr-10--layer-kết-quả-phân-tích).
- 2026-12-31 — CR-10 bản 2 (chiều 31/12): layer kết quả theo dải giá trị 0,1 và giá trị pixel khi click; thêm BE-16 (polygon theo dải) và BE-17 (endpoint pixel). BE-15 giữ nguyên. Xem [tasks/README.md §7.9](../README.md#79-cr-10--layer-kết-quả-phân-tích).
- 2026-12-31 — BE-16 xong (CR-10 bản 2): `zones` (polygon theo dải 0,1) trong response `analysis/index`, `zone_of` dùng chung, `MAX_ZONE_PIXELS`/`MAX_ZONE_VERTICES`, mẫu NDVI gradient; pytest 482; ca xấu nhất (nhiễu 1 triệu pixel) 0,19 s, response ≤ 1,7 MB. Chi tiết trong [BE-16](BE-16-analysis-zones.md).
- 2026-12-31 — BE-17 xong (CR-10 bản 2): `POST /api/rasters/{id}/analysis/index/pixel` (giá trị pixel từ file gốc, `zone` dùng chung hàm với BE-16, `outsideRaster` là 200); pytest 549. Chi tiết trong [BE-17](BE-17-analysis-pixel-value.md).
- 2026-12-31 — CR-11 (chỉnh sửa sau nghiệm thu): thêm BE-18 (`min`/`max` theo từng band, stretch dự phòng theo từng band), không chờ mockup. Xem [tasks/README.md §7.10](../README.md#710-cr-11--chỉnh-sửa-sau-nghiệm-thu).
- 2026-12-31 — CR-12 (hiển thị mặc định ảnh nhiều band): thêm BE-19 (R/G/B theo 4 mức, `RENDER_VERSION` 2) và BE-20 (script tính lại raster cũ, chạy thử mặc định, sao lưu); không chờ mockup. Xem [tasks/README.md §7.11](../README.md#711-cr-12--hiển-thị-mặc-định-cho-ảnh-nhiều-band).
- 2026-12-31 — BE-18 xong (CR-11): `min`/`max` một số hoặc một số mỗi band trên URL map tile, stretch dự phòng theo từng band; pytest 564. Chi tiết trong [BE-18](BE-18-per-band-stretch-params.md#kết-quả-test).
- 2026-12-31 — BE-19 xong (CR-12): R/G/B mặc định theo 4 mức (`colorInterp` → tên → bước sóng → thứ tự band), `render.source`, `RENDER_VERSION` 2, `thumbnailUrl` có `?v=2`; pytest 580. Raster cũ chưa đổi (BE-20). Chi tiết trong [BE-19](BE-19-default-rgb-detection.md#kết-quả-test).
- 2026-12-31 — BE-20 xong (CR-12): `python -m scripts.rerender_defaults [--apply]` (chạy thử mặc định, sao lưu `*.v1.*`, lỗi một raster không chặn các raster khác); pytest 587. **Chưa chạy trên `storage/` của người dùng.** Chi tiết trong [BE-20](BE-20-rerender-existing-rasters.md#kết-quả-test).
