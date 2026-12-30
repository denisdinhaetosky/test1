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

- [x] AC1: Body gửi đúng spec §6.1 cho cả hai nguồn vùng; ghi đè scale/offset chỉ gửi khi bật.
- [x] AC2: Gợi ý band điền sẵn khi có, hiển thị nguồn; Red = NIR chặn nút Tính kèm lý do.
- [x] AC3: Kết quả khớp response; số định dạng đúng; histogram có tóm tắt văn bản.
- [x] AC4: Đủ 5 trạng thái; đổi raster/band/scale/vùng → đã cũ, không tự tính.
- [x] AC5: Mọi mã lỗi có câu tiếng Việt rõ ràng.
- [x] AC6: Bàn phím dùng được toàn bộ tab; 2 theme, 3 viewport; axe không có lỗi `serious`/`critical`.
- [x] AC7: Vitest và build pass.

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

**2026-12-30: AC1–AC7 đạt.**

Code: `src/components/AnalysisPanel.vue`, `AnalysisResult.vue`, `DrawnRegionList.vue`; `src/composables/useAnalysis.ts`; `src/lib/analysis.ts`, `analysisMessages.ts`, `geoArea.ts`; `analyseIndex` và kiểu `AnalysisRequest`/`AnalysisResponse`/`BandInfo` ở `src/lib/api.ts`; `useDraw.zoomTo`; `MapView.vue` thay dòng chữ tạm bằng `<AnalysisPanel>` (form chọn feature của FE-27 nằm trong panel này).

Lệnh: `npm run test` 511/511 (thêm 71), `vue-tsc -b` và `npm run build` pass (chunk Map Viewer 1.267,13 kB, gzip 342,63; ngưỡng cảnh báo 1.300, còn ~33 kB).

| ID | Kết quả | Ghi chú |
|---|---|---|
| TC-FE28-01 | Đạt | Vitest `analysis` (dựng body cho cả hai nguồn vùng, ghi đè chỉ gửi khi bật, lý do chặn nút Tính, quy tắc đã cũ, định dạng số, histogram, ngưỡng độ phủ), `analysisMessages` (đủ 12 mã lỗi của endpoint có tiêu đề và câu hướng dẫn tiếng Việt), `useAnalysis` (tính, huỷ, lỗi, đã cũ), `geoArea`, `api` |
| TC-FE28-02 | Đạt | Chrome thật, `geotiff_4band_ndvi_known.tif`: vùng vẽ nằm trong khối 0,5 cho Mean 0,50, Median 0,50, lớp Dày 100 %; feature fid 0 cho 10.000/10.000 pixel, fid 3 (có lỗ) 7.500 pixel, fid 4 (MultiPolygon) Mean 0,65; body gửi `vectorFeature` với `fid`, không gửi geometry |
| TC-FE28-03 | Đạt một phần | `geotiff_4band_ndvi_known.tif`: điền sẵn Red 3, NIR 4 kèm "Gợi ý: Red từ tên band, NIR từ tên band."; `geotiff_4band_no_names.tif`: không gợi ý, hai ô để trống, nút Tính bị chặn kèm lý do. `sentinel2_small.tif` không có trong `storage/samples` nên chưa kiểm (theo ghi chú BE-12 file đó có tên band nên sẽ được gợi ý 3/4, không phải "không gợi ý" như TC ghi) |
| TC-FE28-04 | Đạt | Đổi band Red → "Đã cũ — bấm Tính lại", không có request mới; trả về band cũ → hết "Đã cũ"; đổi vùng đang chọn, bật ghi đè và lần tính lỗi cũng đánh dấu đã cũ |
| TC-FE28-05 | Đạt | Vùng ngoài raster → toast "Vùng nằm ngoài raster" kèm câu hướng dẫn; kết quả cũ giữ lại và đánh dấu đã cũ. fid 6 (NoData) → toast "Không có pixel hợp lệ" |
| TC-FE28-06 | Đạt | Bàn phím: Enter trên nút Tính → focus sang "Hủy"; Enter trên "Hủy" → focus về nút Tính, không có toast lỗi; hết tính thì focus về nút Tính; chọn nguồn vùng bằng radio, chọn raster, band, feature bằng select. 2 theme × 1024/1366/1920: không tràn ngang, axe-core không có lỗi `serious`/`critical`, không có lỗi console. Ảnh chụp đã xem trực tiếp |
| TC-FE28-07 | Đạt | Lệnh ở trên |

Chrome thật, thêm: scale 0 → `aria-invalid`, nút Tính bị chặn kèm lý do; ghi đè gửi cả hai band dưới dạng số, thẻ kết quả ghi "(ghi đè)"; "Dùng giá trị của file" bỏ ghi đè; `geotiff_4band_scaled.tif` hiện "Từ file: 0,0001 / −0,1"; xoá vùng đang chọn thì không còn vùng nào được chọn và nút Tính bị chặn, focus ở lại danh sách; tab không có raster hiện trạng thái trống và nút "Mở tab Dataset" chuyển tab.

Điểm khác với mockup/spec (cần bạn biết):
- **Band không có gợi ý để trống ("— Chọn —")**, mockup `n-nohint` điền sẵn 3 và 4. Đây là theo quyết định #4 của spec ("không đoán"). Nút Tính bị chặn kèm "Chọn band Red và NIR.".
- **Cảnh báo "ngoài raster một phần" chỉ khi `coverage` < 0,95** thay vì < 1 (spec §7.4 đã sửa). Backend tính `coverage` gần đúng theo pixel: vùng nằm trọn trong raster vẫn ra 0,97–1, nên điều kiện < 1 cảnh báo sai (thấy trên Chrome thật: "Chỉ ≈ 99 %" cho vùng nằm trọn trong raster).
- Đổi tên vùng ("tùy chọn" trong phạm vi) chưa làm. Danh sách vùng có chọn, phóng tới và xoá.
- Diện tích vùng trong danh sách là gần đúng (mặt cầu), khác `validAreaM2` của kết quả (geodesic WGS84 theo pixel).
- Nút "Lưu thành Dataset" thuộc FE-29.
- Chưa có Vitest cho các component `.vue` (repo không có test DOM); phần này kiểm trên Chrome thật.

