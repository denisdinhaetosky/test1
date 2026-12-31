# INT-06: Regression, README, nghiệm thu layer kết quả (CR-10)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Integration |
| Ước lượng | 120m (bản 2) |
| Phụ thuộc | BE-15, BE-16, BE-17, SH-06, FE-34, FE-36, FE-37, FE-35 |
| Spec | `analysis-result-layer-spec.md` §11 |

## Mô tả

As the product owner, I want CR-10 checked end to end on the demo build, so that result layers work and nothing from CR-09 or earlier broke.

## Phạm vi

**Làm:**
1. pytest, Vitest, `vue-tsc`, build.
2. Chạy lại spec CR-10 §11 trên bản demo build sạch (Docker), Chrome thật, với mẫu `geotiff_4band_ndvi_known.tif` và `geotiff_4band_ndvi_gradient.tif`: vùng vẽ và feature, MultiPolygon/lỗ, polygon theo dải đúng dải, đổi Dải màu/Tô vùng, click lấy giá trị pixel (đủ trạng thái), tính lại cùng/khác đầu vào, đổi basemap qua mọi nền, tải lại trang, popup, bàn phím, axe, 2 theme × 1366/1920; vùng lớn (thời gian, kích thước response, nhãn "ước lượng").
3. Regression rút gọn: tab Phân tích CR-09 (thẻ kết quả, đã cũ, chọn feature, danh sách raster theo vùng), layer raster/vector thường, style CR-07/CR-08, upload.
4. README: mục layer kết quả theo dải, giá trị pixel, giới hạn (chỉ trong phiên, vùng lớn đọc thô hơn, màu nhạt trên nền sáng), biến môi trường `MAX_ZONE_PIXELS`, `MAX_ZONE_VERTICES`.
5. Đánh dấu §11 của spec CR-10, cập nhật `tasks/README.md` §7.

**Không làm:**
- Phần còn lại của INT-04 (task riêng, đang tạm dừng).

## Acceptance Criteria

- [ ] AC1: Spec CR-10 §11 đạt 11/11, có bằng chứng.
- [ ] AC2: Regression mục 3 không đổi hành vi; pytest, Vitest, build pass.
- [ ] AC3: README cập nhật.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-INT06-01 | Auto | AC2 | — | `docker compose run --rm backend pytest -q`; `cd frontend && npm run test && npx vue-tsc --noEmit && npm run build` | Pass |
| TC-INT06-02 | Chrome | AC1 | Demo build sạch, mẫu SH-05 | Kịch bản §11 #1–#9 | Đạt |
| TC-INT06-03 | Chrome | AC2 | Như trên | Regression mục 3 | Không đổi |
| TC-INT06-04 | Manual | AC3 | — | Đọc README | Có mục layer kết quả và giới hạn |

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
