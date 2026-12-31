# FE-42: Nhãn "màu ghép theo thứ tự band" (CR-12)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 60m |
| Phụ thuộc | BE-19, mockup SH-07 đã duyệt |
| Spec | `default-render-mode-spec.md` §6 |

## Mô tả

As a map user, I want to be told when the colours of a raster come from band order rather than from the file, so that I know the colours may be wrong and can change the bands.

## Phạm vi

**Làm:**
1. `lib/api.ts`: `RasterMetadata.render.source?` (`colorInterp` | `description` | `wavelength` | `bandOrder` | `null`).
2. `lib/renderNotice.ts`: nhãn và tooltip cho `source = bandOrder` (số band từ `render.bands`); nhãn CR-03 cho `fallback-gray` giữ nguyên. `RasterCard`, `TileDetailView` không cần sửa ngoài việc nhận nhãn mới.
3. `RasterStylePanel.vue`: dòng `text-xs text-muted` dưới hàng R/G/B khi `source = bandOrder` và mode/band đang là của lúc upload (`isUploadCombination`); câu chữ trong `rasterStyleMessages.ts`.
4. Vitest cho hai câu chữ và điều kiện hiện.

**Không làm:**
- Đổi giao diện legacy ngoài câu chữ của cơ chế nhãn có sẵn.

## Acceptance Criteria

- [x] AC1: Legacy: nhãn và tooltip hiện cho raster `bandOrder`, không hiện cho nguồn khác; nhãn CR-03 vẫn đúng. — Vitest TC-FE42-01; Chrome: thẻ legacy của `geotiff_4band_no_names.tif` có "⚠ Màu ghép theo thứ tự band 1, 2, 3" kèm tooltip, các raster khác không có nhãn.
- [x] AC2: Map Viewer: dòng ghi chú hiện khi `bandOrder` và đang ở tổ hợp lúc upload; mất khi đổi band/mode; hiện lại khi Khôi phục mặc định. — Vitest TC-FE42-02; Chrome: dòng ghi chú hiện ở tổ hợp upload, mất khi đổi band B sang 4 hoặc sang Gray, hiện lại sau "Khôi phục mặc định" và khi quay về RGB với band lúc upload.
- [x] AC3: Raster chưa tính lại (không có `source`) không có nhãn mới. — Vitest: nguồn khác, `null`, không có `source` → không nhãn, không ghi chú; `fallback-gray` giữ nhãn CR-03.
- [x] AC4: Vitest, build pass. — `npm run test` 671 passed, `vue-tsc` sạch, `npm run build` pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE42-01 | Auto | AC1, AC3 | Metadata giả các `source`, không có `source`, `fallback-gray` | `renderNotice` | Nhãn đúng từng ca |
| TC-FE42-02 | Auto | AC2 | — | Hàm điều kiện của dòng ghi chú | Đúng theo tổ hợp |
| TC-FE42-03 | Manual | AC1, AC2 | Chrome, raster 4 band không thông tin | Legacy gallery + Map Viewer khối Style; đổi band; khôi phục | Như AC |

## Kết quả test

**2026-12-31.**

- `npm run test`: 49 file, **671 passed**; `vue-tsc` sạch; `npm run build` pass.
- Code: `RasterMetadata.render.source?` và `RenderSource` (`lib/api.ts`), `lib/renderMessages.ts` (`bandOrderNotice`), nhánh mới trong `lib/renderNotice.ts`, `BAND_ORDER_NOTE` (`rasterStyleMessages.ts`), `showsBandOrderNote` (`rasterStyleView.ts`), dòng ghi chú trong `RasterStylePanel.vue`. `RasterCard` và `TileDetailView` không sửa.
- **TC-FE42-03 (Chrome thật, backend 18000 storage tạm, `geotiff_4band_no_names.tif`: `source: bandOrder`, bands 1,2,3):** như AC ở trên. Raster có `description`/`colorInterp` (`geotiff_4band_scaled.tif`, `geotiff_rgb_3857_1024.tif`) không có nhãn.
