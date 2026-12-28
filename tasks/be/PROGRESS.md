# Backend — Progress

Thứ tự thực hiện. Đánh dấu `[x]` khi task đạt Definition of Done ([tasks/README.md §4](../README.md#4-definition-of-done-áp-dụng-cho-mọi-task)).

| Thứ tự tổng | Xong | ID | Task | Ước lượng | Phụ thuộc |
|---|---|---|---|---|---|
| 2 | [x] | [BE-01](BE-01-config-storage-fixtures.md) | Config, storage service, test fixtures | 30m | SH-01 |
| 3 | [x] | [BE-02](BE-02-raster-metadata-render.md) | Metadata + render pipeline | 75m | BE-01 |
| 4 | [ ] | [BE-03](BE-03-thumbnail-upload-api.md) | Thumbnail + API upload/list/get | 45m | BE-02 |
| 5 | [ ] | [BE-04](BE-04-tile-api-cache.md) | Tile service + API tile + cache | 45m | BE-02 |

Tổng nhóm: ~195 phút.

## Checklist

- [x] **BE-01** — Config, storage service, test fixtures
- [x] **BE-02** — Metadata + render pipeline (band, palette, P2–98, mask)
- [ ] **BE-03** — Thumbnail + API upload/list/get
- [ ] **BE-04** — Tile service + API tile + cache

Lệnh test chung: `docker compose run --rm backend pytest -q`

## Ghi chú

_Ghi blocker, thay đổi phạm vi hoặc quyết định phát sinh tại đây._

