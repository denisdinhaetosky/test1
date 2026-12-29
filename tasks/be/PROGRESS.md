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

Tổng nhóm: ~630 phút (MVP 195 + CR-04 435).

## Checklist

- [x] **BE-01** — Config, storage service, test fixtures
- [x] **BE-02** — Metadata + render pipeline (band, palette, P2–98, mask)
- [x] **BE-03** — Thumbnail + API upload/list/get
- [x] **BE-04** — Tile service + API tile + cache
- [x] **BE-05** — Giới hạn upload 5 GB, bỏ giới hạn pixel, overview ngoài (CR-04)
- [x] **BE-06** — Metadata địa lý, điều kiện hiển thị trên map, zoom range, tính bù (CR-04)
- [x] **BE-07** — Web Map Tile Service: XYZ, rio-tiler, PNG alpha, cache (CR-04)
- [x] **BE-08** — Vector Service: upload, kiểm tra, phục vụ GeoJSON (CR-04)

Lệnh test chung: `docker compose run --rm backend pytest -q`

## Ghi chú

_Ghi blocker, thay đổi phạm vi hoặc quyết định phát sinh tại đây._
- 2026-12-28 — CR-04 (Map Viewer): thêm BE-05..BE-08. Xem [tasks/README.md §7.3](../README.md#73-cr-04--map-viewer).
- 2026-12-29 — INT-02 sửa hai lỗi của CR-04 (chi tiết ở INT-02): BE-07 đọc `nearest` khi zoom thấp hơn zoom gốc trên 5 mức với raster EPSG:3857 (trước đó `average` làm tile zoom thấp treo hàng phút); BE-06 chỉ lưu `REPROJECTION_FAILED` khi file thiếu hoặc hỏng.
- 2026-12-29 — BE-04 và BE-07: sửa race khi nhiều request cùng một tile chưa cache trả 500 trên bind mount Windows (`cached_file`, `write_bytes_if_absent`). Chi tiết trong [integration/PROGRESS.md](../integration/PROGRESS.md).
