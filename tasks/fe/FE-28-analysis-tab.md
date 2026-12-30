# FE-28: Tab Phân tích — chọn raster, band, scale/offset, vùng; tính; kết quả (CR-09)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 210m |
| Phụ thuộc | BE-13, FE-26, FE-27 |
| Spec | `region-index-analysis-spec.md` §4.5; §7.4; §7.6 |

## Mô tả

As an analyst, I want one place to choose the raster, the Red/NIR bands and the region, run NDVI and read the result, so that I get trustworthy numbers in a few steps.

## Phạm vi

**Làm:**
1. Tab thứ ba "Phân tích" trong `UiTabs` của `MapView` (giữ id/tên các tab cũ).
2. Component `src/components/AnalysisPanel.vue` (+ component con nếu cần) theo mockup:
   - chọn raster (raster layer trên map, `mapDisplayable`, ≥ 2 band);
   - band Red/NIR (`UiSelect`, tên band, nhãn gợi ý + nguồn từ `indexBandSuggestion`);
   - scale/offset: hiện giá trị từ file, "Ghi đè" mở ô số theo band, kiểm tra hữu hạn và scale ≠ 0;
   - nguồn vùng: "Vùng đã vẽ" (danh sách vùng, chọn, đổi tên tùy chọn, xoá, zoom tới) hoặc "Feature vector" (FE-27);
   - nút "Tính NDVI", huỷ được.
3. `api.ts`: `analyseIndex(rasterId, body, signal)` + kiểu response.
4. Thẻ kết quả: số liệu (`vi-VN`, `tabular-nums`), pixel, diện tích ha, histogram tô RdYlGn (dùng `useRamps`/`rasterStyleView` nếu phù hợp), lớp ngưỡng có chữ và %, band + scale/offset đã dùng, nhãn ước lượng, cảnh báo `outOfRange`, độ phủ.
5. Trạng thái trống, đang tính, lỗi (toast theo mã lỗi), thành công, đã cũ (spec §7.4).
6. Logic thuần ở `src/lib/analysis.ts` (dựng body, kiểm tra đầu vào, quy tắc đã cũ, định dạng số, tóm tắt histogram cho trình đọc màn hình), câu chữ ở `src/lib/analysisMessages.ts`; Vitest.
7. Vùng `aria-live` cho kết quả có sẵn trong DOM.
8. Cập nhật `frontend/CLAUDE.md`.

**Không làm:**
- Lớp màu NDVI; xuất kết quả.

## Acceptance Criteria

- [ ] AC1: Body gửi đúng spec §6.1 cho cả hai nguồn vùng; ghi đè scale/offset chỉ gửi khi bật.
- [ ] AC2: Gợi ý band điền sẵn khi có, hiển thị nguồn; Red = NIR chặn nút Tính kèm lý do.
- [ ] AC3: Kết quả khớp response; số định dạng đúng; histogram có tóm tắt văn bản.
- [ ] AC4: Đủ 5 trạng thái; đổi raster/band/scale/vùng → đã cũ, không tự tính.
- [ ] AC5: Mọi mã lỗi có câu tiếng Việt rõ ràng.
- [ ] AC6: Bàn phím dùng được toàn bộ tab; 2 theme, 3 viewport; axe không có lỗi `serious`/`critical`.
- [ ] AC7: Vitest và build pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE28-01 | Auto | AC1, AC2, AC4, AC5 | — | Vitest `analysis`, `analysisMessages` | Pass |
| TC-FE28-02 | Manual | AC3 | Mẫu NDVI biết trước + vùng vẽ trong khối 0,5 | Tính | Mean 0,50 |
| TC-FE28-03 | Manual | AC2 | Mẫu có description; `sentinel2_small.tif` | Chọn raster | Gợi ý 3/4; không gợi ý |
| TC-FE28-04 | Manual | AC4 | Đã có kết quả | Đổi band | Nhãn "Đã cũ" |
| TC-FE28-05 | Manual | AC5 | Vùng ngoài raster | Tính | Toast `REGION_OUTSIDE_RASTER` |
| TC-FE28-06 | Manual | AC6 | — | Chỉ dùng bàn phím; chụp; axe | Đạt |
| TC-FE28-07 | Auto | AC7 | — | `npm run test`, `npm run build` | Pass |

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
