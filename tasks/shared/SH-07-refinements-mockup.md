# SH-07: Mockup Cài đặt, dòng diện tích/pixel, stretch theo từng band (CR-11)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Setup |
| Ước lượng | 90m (CR-11 75m + CR-12 15m) |
| Phụ thuộc | — |
| Spec | `map-viewer-refinements-spec.md` §4.3, §5.1, §6.5, §6.6; `default-render-mode-spec.md` §6 |

## Mô tả

As the product owner, I want to approve the settings popover, the new area/pixel line and the per-band stretch block before they are built, so that the layout and wording are settled once.

## Phạm vi

**Làm:**
1. Sửa `docs/design/map-viewer-mockup.html` (cùng token, 2 theme, khung 1366/1024), thêm nhóm màn CR-11:
   - **Cài đặt:** nút bánh răng trong đầu panel (trước nút theme); popover "Cài đặt" với nhóm "Chuyển vị trí" ("Chuyển ngay" đang chọn, "Bay"), câu mô tả từng lựa chọn; trạng thái focus của radio.
   - **Dòng diện tích/pixel:** thẻ kết quả tab Phân tích, khối Kết quả và popup; ba ca: không có pixel bị loại, chỉ NoData, NoData + mẫu số bằng 0.
   - **Khối Style RGB:** Mode, R/G/B, Stretch (P2–98) + câu mô tả, hàng "Chỉnh" (R đang chọn), histogram và Min/Max của R; thêm màn G đang chọn sau khi chỉnh tay ("Tùy chỉnh" + câu mô tả của nó), màn đang tải thống kê ("…" trong hàng "Chỉnh").
   - **Khối Style 1 band (Gray):** chỉ thêm câu mô tả, không có hàng "Chỉnh"; danh sách preset mở ra không có "Không stretch".
   - **(CR-12) Khối Style của raster "màu ghép theo thứ tự band":** dòng ghi chú dưới hàng R/G/B (`default-render-mode-spec.md` §6).
2. Đo tương phản của ô kênh đang chọn và chưa chọn (chữ ≥ 4,5:1, viền ≥ 3:1, spec CR-06 §5.2) trên cả 2 theme; ghi số đo.
3. Chụp kiểm bằng Chrome (profile cố định ngoài repo), 0 lỗi console, không tràn panel ở 1024.
4. Chờ người dùng duyệt (spec CR-11 và mockup cùng lúc); ghi kết quả duyệt vào "Kết quả test", sửa spec nếu có điều chỉnh.

**Không làm:**
- Code Vue. Mockup cho "Bay" (là hiệu ứng, không phải màn hình).

## Acceptance Criteria

- [x] AC1: Mockup có đủ màn ở mục Phạm vi 1, cả 2 theme × 2 khung, chụp kiểm bằng Chrome.
- [x] AC2: Số đo tương phản của hàng "Chỉnh" ghi trong task, đạt ngưỡng.
- [x] AC3: Người dùng đã duyệt mockup và spec CR-11 (ghi ngày, điều chỉnh). — 2026-12-31, không có điều chỉnh thêm.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-SH07-01 | Manual | AC1 | — | Mở mockup, chụp mọi màn CR-11 × 2 theme × 2 khung | Đủ màn, 0 lỗi console, không tràn |
| TC-SH07-02 | Manual | AC2 | — | Đo tương phản ô kênh chọn/chưa chọn | Chữ ≥ 4,5:1, viền ≥ 3:1 |
| TC-SH07-03 | Manual | AC3 | — | Gửi người dùng duyệt | Đã duyệt |

## Ghi chú / Rủi ro

- FE-38, FE-39, FE-41, FE-42 không bắt đầu trước khi AC3 đạt. BE-18, FE-40, BE-19, BE-20 không chờ.

## Kết quả test

2026-12-31. Mockup: `docs/design/map-viewer-mockup.html` (mở bằng `#screen=<id>&theme=dark|light&frame=1366|1024`). Thêm 20 màn ở 3 nhóm chip: **s** (Cài đặt: `s-set`, `s-set-fly`, `s-set-focus`), **p** (dòng diện tích/pixel: `p-card-none|nodata|both`, `p-block-none|both`, `p-pop-none|both`), **t** (Style: `t-rgb`, `t-rgb-list`, `t-rgb-custom`, `t-rgb-custom-list`, `t-rgb-loading`, `t-rgb-focus`, `t-rgb-8bit`, `t-gray`, `t-gray-list`, `t-order`). Các màn cũ j, k, n, x dùng chung hàm vẽ nên cũng đã đổi theo thiết kế mới.

- **AC1:** chụp bằng Chrome (`playwright-core`, profile cố định `%LOCALAPPDATA%\claude-chrome\test-mockup`, thư mục công cụ ở `%TEMP%\sh07pw`): 26 màn (20 mới + 6 màn cũ đã đổi: j-rgb, k-loading, n-result, n-coverage, x-layers, x-popup-1) × 2 theme × 2 khung = **104 ảnh**; 0 lỗi/cảnh báo console; không phần tử nào tràn ngang trong panel, popover hoặc popup. Lần chụp đầu phát hiện hàng "Chỉnh" tràn ở khung 1024 khi nhãn nằm bên trái; đã đặt nhãn phía trên hàng ô (spec §6.6 đã sửa).
- **AC2:** đo trên nền panel (`--mv-surface` trộn với nền map xấu nhất: Positron sáng nhất và Dark tối nhất), cả 2 theme. Nhỏ nhất: **chữ 4,84:1** (cần ≥ 4,5:1), **viền 4,18:1** (cần ≥ 3:1); bảng đầy đủ ở cuối trang mockup. Ô đang chọn còn có viền dày 2 px, chữ đậm và dấu ✓, nên không chỉ dựa vào màu.
- **AC3:** người dùng duyệt mockup và spec CR-11 ngày **2026-12-31**, không yêu cầu điều chỉnh. FE-38, FE-39, FE-41, FE-42 được bắt đầu.

Điểm lệch so với spec đã ghi vào spec §6.6 (nhãn "Chỉnh" phía trên hàng ô, chiều cao thêm ~100 px). Hộp danh sách preset trong mockup là hộp mô phỏng; hộp thật là `<select>` gốc. Nhãn ở Raster Viewer cũ (CR-12) không vẽ vì legacy chỉ thêm câu chữ vào cơ chế nhãn có sẵn.
