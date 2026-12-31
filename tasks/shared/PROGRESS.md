# Shared — Progress

Thứ tự thực hiện. Đánh dấu `[x]` khi task đạt Definition of Done ([tasks/README.md §4](../README.md#4-definition-of-done-áp-dụng-cho-mọi-task)).

| Thứ tự tổng | Xong | ID | Task | Ước lượng | Phụ thuộc |
|---|---|---|---|---|---|
| 1 | [x] | [SH-01](SH-01-setup-repo-docker-contract.md) | Repo, khung dự án, Docker dev, API contract | 30m | — |
| 14 | [x] | [SH-02](SH-02-map-viewer-deps-contract-samples.md) | Dependency, API contract, dữ liệu mẫu cho Map Viewer (CR-04) | 45m | — |
| 28 | [x] | [SH-03](SH-03-redesign-deps-mockup.md) | Dependency và HTML mockup để duyệt thiết kế (CR-06, CR-07) | 105m | — |
| 42 | [x] | [SH-04](SH-04-terra-draw-spike.md) | Chạy thử terra-draw với MapLibre 6, dependency — điểm dừng (CR-09) | 90m | `sprint4` |
| 45 | [x] | [SH-05](SH-05-analysis-mockup-samples.md) | Mockup toolbar vẽ + tab Phân tích, dữ liệu mẫu (CR-09) | 105m | SH-04 |
| 59 | [x] | [SH-06](SH-06-result-layer-mockup.md) | Mockup layer kết quả theo dải và popup (CR-10, bản 2: làm lại; bản 1 đã chụp, người dùng không duyệt) | 90m | — |
| 67 | [x] | [SH-07](SH-07-refinements-mockup.md) | Mockup Cài đặt, dòng diện tích/pixel, stretch theo từng band (CR-11), nhãn màu ghép (CR-12) | 90m | — |

## Checklist

- [x] **SH-01** — Repo, khung dự án, Docker dev, API contract
- [x] **SH-02** — Dependency, API contract, dữ liệu mẫu cho Map Viewer (CR-04)
- [x] **SH-03** — Dependency và HTML mockup để duyệt thiết kế (CR-06, CR-07)
- [x] **SH-04** — Chạy thử terra-draw với MapLibre 6, dependency — điểm dừng (CR-09)
- [x] **SH-05** — Mockup toolbar vẽ + tab Phân tích, dữ liệu mẫu (CR-09)
- [x] **SH-06** — Mockup layer kết quả theo dải và popup (CR-10, bản 2)
- [x] **SH-07** — Mockup Cài đặt, dòng diện tích/pixel, stretch theo từng band (CR-11), nhãn màu ghép (CR-12)

## Ghi chú

_Ghi blocker, thay đổi phạm vi hoặc quyết định phát sinh tại đây._
- 2026-12-28 — CR-04 (Map Viewer): thêm SH-02. Xem [tasks/README.md §7.3](../README.md#73-cr-04--map-viewer).
- 2026-12-29 — CR-06 (thiết kế lại giao diện Map Viewer): thêm SH-03. Xem [tasks/README.md §7.5](../README.md#75-cr-06--thiết-kế-lại-giao-diện-map-viewer).
- 2026-12-29 — CR-07: SH-03 thêm màn j, k (khối Style) và bảng color ramp để duyệt cùng mockup. Xem [tasks/README.md §7.6](../README.md#76-cr-07--chỉnh-hiển-thị-raster-khi-xem).
- 2026-12-29 — SH-03 xong: mockup được duyệt; đổi gói icon sang `@lucide/vue` (`lucide-vue-next` deprecated); token và vị trí toast/banner cập nhật trong spec CR-06; chiều Spectral ghi ở spec CR-07 §4.3.
- 2026-12-30 — CR-09 (chọn vùng và tính NDVI, nhánh `sprint4`): thêm SH-04 (điểm dừng: không đạt thì dừng và báo người dùng) và SH-05 (mockup + dữ liệu mẫu). Xem [tasks/README.md §7.8](../README.md#78-cr-09--chọn-vùng-và-tính-ndvi).
- 2026-12-30 — INT-04 tạm dừng (~85%), không còn chặn SH-04; bỏ điều kiện "INT-04 xong" khỏi SH-04. Chi tiết ở [integration/PROGRESS.md](../integration/PROGRESS.md).
- 2026-12-30 — SH-04 xong: terra-draw 1.42.1 + adapter 1.5.0 chạy với maplibre-gl 6.23.1 (vẽ, sửa, xoá, chống tự cắt, giữ vùng qua 4 lần đổi basemap, cách giữ lớp vẽ trên cùng). Điểm dừng không kích hoạt. Giới hạn: polygon vẽ dở mất khi đổi basemap. Chi tiết và API trong [SH-04](SH-04-terra-draw-spike.md).
- 2026-12-30 — SH-05 làm xong phần việc (AC1–AC3): mockup có toolbar vẽ, vùng vẽ, tab Phân tích (23 màn, 92 ảnh Chrome), màu vùng đo ≥ 4,10:1, 4 file mẫu trong `make_samples.py`. **AC4 chờ người dùng duyệt mockup**; FE-25..FE-29 chưa bắt đầu. Chi tiết và các điều chỉnh cần duyệt trong [SH-05](SH-05-analysis-mockup-samples.md).
- 2026-12-30 — SH-05 xong (AC4): người dùng duyệt mockup, đồng ý cả 8 đề xuất; ghi ở spec §3 #14. FE-25 được bắt đầu.
- 2026-12-31 — CR-10 (layer kết quả phân tích): thêm SH-06 (mockup dòng layer kết quả, popup, khối Kết quả; chờ duyệt trước FE-35). Xem [tasks/README.md §7.9](../README.md#79-cr-10--layer-kết-quả-phân-tích).
- 2026-12-31 — CR-10 bản 2: mockup SH-06 bản 1 (một polygon một màu, `904e643`) bị người dùng bác; làm lại theo polygon theo dải, chú giải, Dải màu/Tô vùng, popup giá trị pixel. Chờ duyệt cùng spec bản 2.
- 2026-12-31 — CR-11 (chỉnh sửa sau nghiệm thu): thêm SH-07 (mockup Cài đặt, dòng diện tích/pixel, stretch theo từng band; chờ duyệt trước FE-38, FE-39, FE-41). Xem [tasks/README.md §7.10](../README.md#710-cr-11--chỉnh-sửa-sau-nghiệm-thu).
- 2026-12-31 — CR-12 (hiển thị mặc định ảnh nhiều band): SH-07 thêm màn nhãn "màu ghép theo thứ tự band" (+15m). Xem [tasks/README.md §7.11](../README.md#711-cr-12--hiển-thị-mặc-định-cho-ảnh-nhiều-band).
- 2026-12-31 — SH-07 làm xong phần việc (AC1, AC2): mockup CR-11/CR-12 có 20 màn mới (104 ảnh Chrome, 0 lỗi console, không tràn), tương phản hàng "Chỉnh" chữ ≥ 4,84:1, viền ≥ 4,18:1. **AC3 chờ người dùng duyệt mockup và spec CR-11**; FE-38, FE-39, FE-41, FE-42 chưa bắt đầu. Chi tiết trong [SH-07](SH-07-refinements-mockup.md#kết-quả-test).
- 2026-12-31 — SH-07 xong: người dùng duyệt mockup và spec CR-11, không yêu cầu điều chỉnh. FE-38, FE-39, FE-41, FE-42 bắt đầu.
