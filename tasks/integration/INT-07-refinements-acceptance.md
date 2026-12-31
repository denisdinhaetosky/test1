# INT-07: Regression, README, nghiệm thu CR-11 và CR-12

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Integration |
| Ước lượng | 135m (CR-11 90m + CR-12 45m) |
| Phụ thuộc | SH-07, BE-18, BE-19, BE-20, FE-38..FE-42 |
| Spec | `map-viewer-refinements-spec.md` §9; `default-render-mode-spec.md` §9 |

## Mô tả

As the product owner, I want CR-11 and CR-12 checked end to end on the demo build, so that the acceptance points are fixed and nothing else broke.

## Phạm vi

**Làm:**
1. pytest, Vitest, `vue-tsc`, build.
2. Chạy spec CR-11 §9 trên bản demo build sạch (Docker), Chrome thật (profile cố định), cổng của Claude (18000/15173 hoặc cổng demo riêng): 5 chỗ phóng tới × 2 lựa chọn, ghi nhớ; dòng diện tích ở 3 nơi; stretch RGB theo kênh (URL, pixel trên ảnh chụp), mode 1 band; preset và câu mô tả; bàn phím, axe, 2 theme × 1366/1920.
3. Chạy spec CR-12 §9 trên bản demo: upload các file của §4.3; tạo raster version 1 bằng bản build trước CR-12 (hoặc metadata version 1 chép từ bản sao), chạy script chạy thử → `--apply` → kiểm tra §5.1 → thử rollback §5.2 trên một raster; nhãn "màu ghép" ở legacy và Map Viewer.
4. Regression rút gọn: CR-07 (mode, ramp, palette, khôi phục, đổi basemap giữ style), CR-09 (tab Phân tích, gợi ý band), CR-10 (layer kết quả, popup), đổi basemap, Raster Viewer cũ (thumbnail, hover, detail).
5. Cập nhật script kiểm tra theo nhãn truy cập mới (FE-41).
6. README: mục Cài đặt; stretch là gì và ý nghĩa từng preset; stretch theo từng band; quy tắc mặc định 4 mức và nhãn "màu ghép"; script tính lại, xoá cache cũ, rollback; giới hạn (tile cũ trong cache trình duyệt).
7. Đánh dấu §9 của hai spec; sửa tiêu chí CR-07 §11 #3 theo CR-11 (cho INT-04); cập nhật `tasks/README.md` §7.10, §7.11.

**Không làm:**
- Phần còn lại của INT-04 (task riêng, đang tạm dừng).
- Chạy script trên `storage/` của người dùng (người dùng quyết định, sau khi xem bảng chạy thử).

## Acceptance Criteria

- [ ] AC1: pytest, Vitest, `vue-tsc`, build pass.
- [ ] AC2: Spec CR-11 §9 đạt 11/11 (hoặc ghi rõ mục không đạt và lý do).
- [ ] AC3: Spec CR-12 §9 đạt 8/8 (hoặc ghi rõ mục không đạt và lý do).
- [ ] AC4: Regression rút gọn đạt.
- [ ] AC5: README cập nhật.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-INT07-01 | Auto | AC1 | — | `docker compose run --rm backend pytest -q`; `npm run test`; `npm run build` | Pass |
| TC-INT07-02 | Manual | AC2 | Bản demo build sạch | Kịch bản CR-11 §9 | 11/11 |
| TC-INT07-03 | Manual | AC4 | — | Regression rút gọn | Đạt |
| TC-INT07-04 | Manual | AC5 | — | Đọc README | Có đủ mục ở Phạm vi 6 |
| TC-INT07-05 | Manual | AC3 | Bản demo có raster version 1 | Kịch bản CR-12 §9 (Phạm vi 3) | 8/8 |

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
