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

- [x] AC1: pytest, Vitest, `vue-tsc`, build pass.
- [x] AC2: Spec CR-11 §9 đạt 11/11 (hoặc ghi rõ mục không đạt và lý do).
- [x] AC3: Spec CR-12 §9 đạt 8/8 (hoặc ghi rõ mục không đạt và lý do).
- [x] AC4: Regression rút gọn đạt.
- [x] AC5: README cập nhật.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-INT07-01 | Auto | AC1 | — | `docker compose run --rm backend pytest -q`; `npm run test`; `npm run build` | Pass |
| TC-INT07-02 | Manual | AC2 | Bản demo build sạch | Kịch bản CR-11 §9 | 11/11 |
| TC-INT07-03 | Manual | AC4 | — | Regression rút gọn | Đạt |
| TC-INT07-04 | Manual | AC5 | — | Đọc README | Có đủ mục ở Phạm vi 6 |
| TC-INT07-05 | Manual | AC3 | Bản demo có raster version 1 | Kịch bản CR-12 §9 (Phạm vi 3) | 8/8 |

## Kết quả test

**Ngày 31/12/2026, nhánh `sp4-update1`, bản demo build từ `b76b6c5` (Docker `--target demo`, cổng 18000, storage tạm), Chrome thật (profile cố định `test-int07`).**

| TC | Kết quả |
|---|---|
| TC-INT07-01 | pytest 587 passed; Vitest 671 passed (49 file); `vue-tsc` sạch; `npm run build` pass, không cảnh báo chunk |
| TC-INT07-02 (CR-11 §9) | 11/11. #1–#2: đo thanh tỷ lệ mỗi 30 ms, "Chuyển ngay" ≤ 2 giá trị khác nhau, "Bay" 17–93, ở cả 5 chỗ (menu zoom, nút raster, vùng, feature, upload/dataset); giữ sau tải lại; storage bị chặn → "Chuyển ngay". #4: "Diện tích tính: 4.375 ha (15.200 pixel)" và "Bỏ qua 4.800 pixel: 800 không có dữ liệu (NoData), 4.000 có mẫu số bằng 0" giống nhau ở tab, khối Kết quả, popup. #5–#7: URL có 3 số; sửa kênh G chỉ đổi màu xanh lá (Δ = 0, 126, 0); G → "Tùy chỉnh", `min=0,0,500&max=4000,1000,501`; mode Gray không có hàng "Chỉnh"; danh sách preset không có "Không stretch". #8 (curl trên demo): một số 200, ba số 200 và ảnh khác nhau, hai số cho 3 band 422, một cặp `min ≥ max` 422, chỉ `min` 422 (tile mặc định không đổi byte: test BE-18). #9: axe không có `serious`/`critical` ở 2 theme. |
| TC-INT07-03 (regression) | CR-07: mode, ramp, khôi phục, đổi basemap giữ style đạt. CR-09: tab Phân tích, gợi ý band đạt. CR-10: layer kết quả, popup đạt. Raster Viewer cũ: gallery 10 ảnh không lỗi, hover "Tile preview", trang detail mở được. **Chưa kiểm trên Chrome: palette (không có file mẫu có bảng màu); chỉ có Vitest và pytest.** |
| TC-INT07-04 | README có mục Cài đặt, stretch và ý nghĩa preset, stretch theo band, quy tắc mặc định 4 mức và nhãn "màu ghép", script tính lại, rollback, giới hạn cache |
| TC-INT07-05 (CR-12 §9) | 8/8. Raster version 1 tạo bằng bản build trước CR-12 (`e296e0f`). Chạy thử: 7 raster (3 giữ nguyên, 3 đổi, 1 lỗi không có `original.tif`, thoát mã 1), hash `metadata.json`/thumbnail không đổi. `--apply`: cập nhật 6, lỗi 1, có `metadata.v1.json`/`thumbnail.v1.png`; lần hai bỏ qua 6. Sau đó `/api/health` 200, danh sách có version 2, `source`, `?v=2`, thumbnail khác bản sao lưu, tile 200. Rollback một raster: về v1, thumbnail và tile 200. Upload mới: có tên band → rgb [3,2,1] `description`; không tên → `bandOrder`. Legacy có đúng một nhãn "Màu ghép theo thứ tự band 1, 2, 3" và một nhãn CR-03 (raster đã rollback). Script chỉ chạy trên bản sao tạm, **không chạy trên `storage/` thật**. |

**Lỗi tìm thấy và đã sửa trong INT-07 (`b76b6c5`):** đang focus trong ô Min/Max rồi bấm "Khôi phục mặc định" thì blur của ô số commit lại giá trị cũ, preset thành "Tùy chỉnh", mô tả đổi chiều cao làm nút dịch đi và click trượt. `commitNumber` giờ bỏ qua khi chữ trong ô bằng giá trị đang hiển thị. Kiểm lại trên bản build mới: khôi phục sau khi sửa ô Min đạt (mode rgb, preset Mặc định, hàng "Chỉnh" trở lại); focus rồi blur không đổi preset; sửa thật vẫn thành "Tùy chỉnh".

**Tên truy cập đổi ở FE-41 (kịch bản kiểm tra đã cập nhật):** slider và ô số ở mode RGB: "Min stretch kênh R (Band 3) của {layer}", "Giá trị Min stretch kênh R (Band 3) của {layer}" (và Max); mode 1 band giữ tên cũ. Thêm nhóm `fieldset` "Kênh đang chỉnh của {layer}" với 3 radio `R · Band n`.

**Giới hạn:** (1) palette chưa kiểm trên Chrome. (2) Bộ lấy mẫu thanh tỷ lệ báo 1 giá trị khi vùng chỉ dịch ít; vùng được xác nhận bằng cách đo trực tiếp (3 km → 2 km trong 150 ms). (3) Chưa chạy script trên `storage/` thật; người dùng quyết định sau khi xem bảng chạy thử.
