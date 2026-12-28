# Frontend — Progress

Thứ tự thực hiện. Đánh dấu `[x]` khi task đạt Definition of Done ([tasks/README.md §4](../README.md#4-definition-of-done-áp-dụng-cho-mọi-task)).

| Thứ tự tổng | Xong | ID | Task | Ước lượng | Phụ thuộc |
|---|---|---|---|---|---|
| 6 | [x] | [FE-01](FE-01-skeleton-api-tilemath.md) | Khung Vue, API client, `tileMath` + Vitest | 30m | SH-01 |
| 7 | [ ] | [FE-02](FE-02-gallery-upload.md) | Gallery + upload | 40m | FE-01, BE-03 |
| 8 | [ ] | [FE-03](FE-03-hover-preview.md) | Hover tile preview popover | 50m | FE-02, BE-04 |
| 9 | [ ] | [FE-04](FE-04-tile-detail-page.md) | Tile detail page | 20m | FE-01, BE-04 |

Tổng nhóm: ~140 phút.

## Checklist

- [x] **FE-01** — Khung Vue, API client, `tileMath` + Vitest
- [ ] **FE-02** — Gallery + upload
- [ ] **FE-03** — Hover tile preview popover
- [ ] **FE-04** — Tile detail page

Lệnh test chung: `cd frontend && npm run test` (Vitest) + checklist thủ công trong từng task. Kiểm tra trên Chrome (bản mới nhất), viewport 1366×768 và 1920×1080.

## Ghi chú

_Ghi blocker, thay đổi phạm vi hoặc quyết định phát sinh tại đây._

- 2026-12-28 — FE-02: code đã commit, chưa tick `[x]` vì TC-FE02-01..08 cần trình duyệt (xem mục "Kết quả test" của task). Sẽ chạy trong checklist UI gộp sau FE-04, cùng TC-FE01-08/09 (xác nhận bằng mắt).
- 2026-12-28 — FE-03: code đã commit, chưa tick `[x]` vì TC-FE03-01..09 cần trình duyệt. Logic hover (delay, cùng tile không request lại, huỷ request cũ, đóng sau 200 ms) đã có test Vitest; xem "Kết quả test" của task.
- 2026-12-28 — FE-04: code đã commit, chưa tick `[x]` vì TC-FE04-01..06 cần trình duyệt. Dừng sau FE-04 để người dùng chạy checklist UI gộp (FE-01 xác nhận bằng mắt, FE-02, FE-03, FE-04), sau đó mới làm INT-01.
