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

- [ ] AC1: Mockup có đủ màn ở mục Phạm vi 1, cả 2 theme × 2 khung, chụp kiểm bằng Chrome.
- [ ] AC2: Số đo tương phản của hàng "Chỉnh" ghi trong task, đạt ngưỡng.
- [ ] AC3: Người dùng đã duyệt mockup và spec CR-11 (ghi ngày, điều chỉnh).

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-SH07-01 | Manual | AC1 | — | Mở mockup, chụp mọi màn CR-11 × 2 theme × 2 khung | Đủ màn, 0 lỗi console, không tràn |
| TC-SH07-02 | Manual | AC2 | — | Đo tương phản ô kênh chọn/chưa chọn | Chữ ≥ 4,5:1, viền ≥ 3:1 |
| TC-SH07-03 | Manual | AC3 | — | Gửi người dùng duyệt | Đã duyệt |

## Ghi chú / Rủi ro

- FE-38, FE-39, FE-41, FE-42 không bắt đầu trước khi AC3 đạt. BE-18, FE-40, BE-19, BE-20 không chờ.

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
