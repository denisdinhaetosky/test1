# Frontend — Progress

Thứ tự thực hiện. Đánh dấu `[x]` khi task đạt Definition of Done ([tasks/README.md §4](../README.md#4-definition-of-done-áp-dụng-cho-mọi-task)).

| Thứ tự tổng | Xong | ID | Task | Ước lượng | Phụ thuộc |
|---|---|---|---|---|---|
| 6 | [x] | [FE-01](FE-01-skeleton-api-tilemath.md) | Khung Vue, API client, `tileMath` + Vitest | 30m | SH-01 |
| 7 | [x] | [FE-02](FE-02-gallery-upload.md) | Gallery + upload | 40m | FE-01, BE-03 |
| 8 | [x] | [FE-03](FE-03-hover-preview.md) | Hover tile preview popover | 50m | FE-02, BE-04 |
| 9 | [x] | [FE-04](FE-04-tile-detail-page.md) | Tile detail page | 20m | FE-01, BE-04 |

Tổng nhóm: ~140 phút.

## Checklist

- [x] **FE-01** — Khung Vue, API client, `tileMath` + Vitest
- [x] **FE-02** — Gallery + upload
- [x] **FE-03** — Hover tile preview popover
- [x] **FE-04** — Tile detail page

Lệnh test chung: `cd frontend && npm run test` (Vitest) + checklist thủ công trong từng task. Kiểm tra trên Chrome (bản mới nhất), viewport 1366×768 và 1920×1080.

## Ghi chú

_Ghi blocker, thay đổi phạm vi hoặc quyết định phát sinh tại đây._
- 2026-12-28 — Nghiệm thu FE-01..FE-04 bằng Chrome thật điều khiển bằng script: 27/27 mục đạt. Lỗi popover không bấm được View đã được sửa (xem FE-03).
