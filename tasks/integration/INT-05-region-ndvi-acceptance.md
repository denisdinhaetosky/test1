# INT-05: Regression, README, nghiệm thu chọn vùng và NDVI (CR-09)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Integration |
| Ước lượng | 150m |
| Phụ thuộc | SH-04, SH-05, BE-11..BE-14, FE-25..FE-28, FE-30 (FE-29 hoãn) |
| Spec | `region-index-analysis-spec.md` §10 |

## Mô tả

As the product owner, I want the whole CR-09 flow checked on a clean build together with the existing features, so that the sprint can be closed with confidence.

## Phạm vi

**Làm:**
1. Chạy toàn bộ pytest, Vitest, build; Docker demo build từ bản sao sạch.
2. Kịch bản trên Chrome (script `playwright-core` tạm, cổng 18000/15173): toàn bộ tiêu chí spec §10, 2 theme, 3 viewport, bàn phím, axe.
3. Regression: upload, style raster (CR-07), style vector (CR-08), đổi basemap K1–K11 (CR-05) có vùng vẽ và feature đang chọn, legacy.
4. Kiểm tra dataset vector cũ trong `storage/` được bổ sung `fid` đúng và vẫn hiển thị.
5. README: chọn vùng, tính NDVI, chọn band, scale/offset (kể cả trường hợp file thiếu tag), giới hạn đã biết (vẽ cần chuột, không kiểm polygon tự cắt trong dataset, kết quả chỉ trong phiên).
6. Tick spec §10, PROGRESS, dọn dẹp thư mục tạm/container do lần chạy tạo.

**Không làm:**
- Tính năng mới.

## Acceptance Criteria

- [ ] AC1: Spec §10 đạt 10/10 (ghi bằng chứng từng mục; mục 8 hoãn cùng FE-29).
- [ ] AC2: Regression không có lỗi mới.
- [ ] AC3: README cập nhật.
- [ ] AC4: Dọn dẹp xong; không đụng container/cổng của người dùng.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-INT05-01 | Auto | AC2 | — | pytest, Vitest, build | Pass |
| TC-INT05-02 | Manual | AC1 | Bản build sạch | Kịch bản spec §10 | Đạt |
| TC-INT05-03 | Manual | AC2 | — | Kịch bản đổi basemap CR-05 có vùng vẽ | Đạt |
| TC-INT05-04 | Manual | AC3 | — | Đọc README | Đủ mục |

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
