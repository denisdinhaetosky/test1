# INT-06: Regression, README, nghiệm thu layer kết quả (CR-10)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Integration |
| Ước lượng | 90m |
| Phụ thuộc | BE-15, SH-06, FE-34, FE-35 |
| Spec | `analysis-result-layer-spec.md` §10 |

## Mô tả

As the product owner, I want CR-10 checked end to end on the demo build, so that result layers work and nothing from CR-09 or earlier broke.

## Phạm vi

**Làm:**
1. pytest, Vitest, `vue-tsc`, build.
2. Chạy lại spec CR-10 §10 trên bản demo build sạch (Docker), Chrome thật: vùng vẽ và feature, MultiPolygon/lỗ, tính lại cùng/khác đầu vào, đổi basemap qua mọi nền, tải lại trang, popup, bàn phím, axe, 2 theme × 1366/1920.
3. Regression rút gọn: tab Phân tích CR-09 (thẻ kết quả, đã cũ, chọn feature, danh sách raster theo vùng), layer raster/vector thường, style CR-07/CR-08, upload.
4. README: mục layer kết quả, giới hạn (chỉ trong phiên, tương phản màu theo ramp).
5. Đánh dấu §10 của spec CR-10, cập nhật `tasks/README.md` §7.

**Không làm:**
- Phần còn lại của INT-04 (task riêng, đang tạm dừng).

## Acceptance Criteria

- [ ] AC1: Spec CR-10 §10 đạt 9/9, có bằng chứng.
- [ ] AC2: Regression mục 3 không đổi hành vi; pytest, Vitest, build pass.
- [ ] AC3: README cập nhật.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-INT06-01 | Auto | AC2 | — | `docker compose run --rm backend pytest -q`; `cd frontend && npm run test && npx vue-tsc --noEmit && npm run build` | Pass |
| TC-INT06-02 | Chrome | AC1 | Demo build sạch, mẫu SH-05 | Kịch bản §10 #1–#7 | Đạt |
| TC-INT06-03 | Chrome | AC2 | Như trên | Regression mục 3 | Không đổi |
| TC-INT06-04 | Manual | AC3 | — | Đọc README | Có mục layer kết quả và giới hạn |

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
