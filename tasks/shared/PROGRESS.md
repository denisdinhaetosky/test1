# Shared — Progress

Thứ tự thực hiện. Đánh dấu `[x]` khi task đạt Definition of Done ([tasks/README.md §4](../README.md#4-definition-of-done-áp-dụng-cho-mọi-task)).

| Thứ tự tổng | Xong | ID | Task | Ước lượng | Phụ thuộc |
|---|---|---|---|---|---|
| 1 | [x] | [SH-01](SH-01-setup-repo-docker-contract.md) | Repo, khung dự án, Docker dev, API contract | 30m | — |
| 14 | [x] | [SH-02](SH-02-map-viewer-deps-contract-samples.md) | Dependency, API contract, dữ liệu mẫu cho Map Viewer (CR-04) | 45m | — |
| 28 | [x] | [SH-03](SH-03-redesign-deps-mockup.md) | Dependency và HTML mockup để duyệt thiết kế (CR-06, CR-07) | 105m | — |

## Checklist

- [x] **SH-01** — Repo, khung dự án, Docker dev, API contract
- [x] **SH-02** — Dependency, API contract, dữ liệu mẫu cho Map Viewer (CR-04)
- [x] **SH-03** — Dependency và HTML mockup để duyệt thiết kế (CR-06, CR-07)

## Ghi chú

_Ghi blocker, thay đổi phạm vi hoặc quyết định phát sinh tại đây._
- 2026-12-28 — CR-04 (Map Viewer): thêm SH-02. Xem [tasks/README.md §7.3](../README.md#73-cr-04--map-viewer).
- 2026-12-29 — CR-06 (thiết kế lại giao diện Map Viewer): thêm SH-03. Xem [tasks/README.md §7.5](../README.md#75-cr-06--thiết-kế-lại-giao-diện-map-viewer).
- 2026-12-29 — CR-07: SH-03 thêm màn j, k (khối Style) và bảng color ramp để duyệt cùng mockup. Xem [tasks/README.md §7.6](../README.md#76-cr-07--chỉnh-hiển-thị-raster-khi-xem).
- 2026-12-29 — SH-03 xong: mockup được duyệt; đổi gói icon sang `@lucide/vue` (`lucide-vue-next` deprecated); token và vị trí toast/banner cập nhật trong spec CR-06; chiều Spectral ghi ở spec CR-07 §4.3.
