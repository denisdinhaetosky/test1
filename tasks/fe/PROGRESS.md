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

Tổng nhóm: ~320 phút (140 + CR-01 100 + CR-02 60 + CR-03 20).

## Checklist

- [x] **FE-01** — Khung Vue, API client, `tileMath` + Vitest
- [x] **FE-02** — Gallery + upload
- [x] **FE-03** — Hover tile preview popover
- [x] **FE-04** — Tile detail page
- [x] **FE-05** — Detail viewer: tile lân cận, cuộn và kéo (CR-01)
- [x] **FE-06** — Giới hạn upload 750 MB, nút View nổi bật, click tile để mở (CR-02)
- [x] **FE-07** — Nhãn cảnh báo khi raster chỉ hiển thị band 1 (CR-03)

Lệnh test chung: `cd frontend && npm run test` (Vitest) + checklist thủ công trong từng task. Kiểm tra trên Chrome (bản mới nhất), viewport 1366×768 và 1920×1080.

## Ghi chú

_Ghi blocker, thay đổi phạm vi hoặc quyết định phát sinh tại đây._
- 2026-12-28 — Nghiệm thu FE-01..FE-04 bằng Chrome thật điều khiển bằng script: 27/27 mục đạt. Lỗi popover không bấm được View đã được sửa (xem FE-03).
- 2026-12-28 — CR-01: thêm FE-05, thay phần hiển thị 1 tile của FE-04 bằng khung nhìn trên toàn raster (xem [tasks/README.md §7](../README.md#7-change-requests)).
- 2026-12-28 — FE-05 xong: kiểm tra bằng Chrome thật điều khiển bằng script, 32/32 mục đạt; Vitest 58 test (xem FE-05).
- 2026-12-28 — CR-02: thêm FE-06 (giới hạn upload 750 MB, nút View dạng button, click tile để mở). Xem [tasks/README.md §7.2](../README.md#72-cr-02--upload-file-nặng-nút-view-click-tile).
- 2026-12-28 — FE-06 xong: Chrome thật điều khiển bằng script 8/8 mục đạt; pytest 112, Vitest 67 (xem FE-06).
- 2026-12-28 — CR-03 / FE-07 xong: nhãn cảnh báo cho raster `fallback-gray`; Vitest 71, build pass, kiểm tra bằng Chrome headless (xem FE-07).
