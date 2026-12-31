# BE-19: Chọn R/G/B mặc định theo 4 mức, `render.source`, `RENDER_VERSION` 2 (CR-12)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Backend |
| Ước lượng | 120m |
| Phụ thuộc | — |
| Spec | `default-render-mode-spec.md` §3, §4 |

## Mô tả

As a map user, I want multi-band images to open in colour by default, using the band names or wavelengths in the file when they exist, so that I do not see a grey band 1 for a 4-band image.

Bối cảnh: `choose_render` (`backend/app/services/raster.py`) chỉ chọn RGB khi `colorInterp` có đủ Red/Green/Blue, còn lại ảnh nhiều band là `fallback-gray` band 1. `bands.py` (CR-09) đã đọc tên band và bước sóng cho gợi ý Red/NIR.

## Phạm vi

**Làm:**
1. Module thuần (ví dụ hàm mới trong `bands.py` hoặc `raster.py`) nhận danh sách `bandInfo` (`extract_band_info`) và trả `(mode, bands, source)` theo spec §4.1: mức `colorInterp` → `description` → `wavelength` → `bandOrder`; mỗi mức chỉ dùng khi đúng một band cho mỗi màu và 3 band khác nhau; alpha → `rgba`; 1 band và còn lại như cũ.
2. Hằng số khoảng bước sóng blue/green/red; tên `red`/`green`/`blue` chuẩn hoá như `DESCRIPTIONS` của CR-09. Không đổi `suggest_index_bands`.
3. `choose_render` dùng hàm trên; `RenderSpec` có `source`.
4. `render.py`: `RENDER_VERSION = 2`. `upload.py`: ghi `render.source`, `thumbnailUrl` có `?v={RENDER_VERSION}`.
5. `docs/api-contract.md`: `render.source`, quy tắc 4 mức, `render.version` = 2, `thumbnailUrl`.
6. `tasks/README.md` §3 dòng "Chọn band": trỏ về CR-12.

**Không làm:**
- Tính lại raster cũ (BE-20). Gợi ý band NDVI. Overview.

## Yêu cầu kỹ thuật

- Raster metadata version 1 (chưa tính lại) vẫn phục vụ được như cũ: không đọc `render.source` bắt buộc; đường dẫn cache lấy từ `metadata.render.version` như hiện nay.
- Test tile mặc định đang so byte (regression BE-07/BE-10) phải được xem lại: ảnh RGB không đổi nội dung, chỉ đổi đường dẫn cache.

## Acceptance Criteria

- [ ] AC1: Mỗi mức đúng spec §4.1 với `bandInfo` giả: nhãn màu; tên band; bước sóng; thứ tự band; mức có tên trùng hoặc thiếu màu thì sang mức sau; không trộn mức.
- [ ] AC2: Alpha ở mọi vị trí → `rgba` và không bị chọn làm màu; ≥ 3 band không phải alpha mới dùng `bandOrder`; 2 band → `fallback-gray`; 1 band, palette như cũ.
- [ ] AC3: Upload các file của spec §4.3 (fixture tổng hợp + `sentinel2_small.tif` nếu có trong mẫu) cho đúng mode, band, `source`, `render.version = 2`, `thumbnailUrl` có `?v=2`.
- [ ] AC4: `indexBandSuggestion` không đổi với mọi fixture.
- [ ] AC5: Raster metadata version 1 vẫn trả thumbnail, tile legacy, map tile như trước; pytest toàn bộ pass.
- [ ] AC6: API contract cập nhật.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE19-01 | Auto | AC1 | `bandInfo` giả cho từng mức | Gọi hàm chọn | Đúng `(mode, bands, source)` |
| TC-BE19-02 | Auto | AC1 | Tên `red` ở 2 band; bước sóng đủ | Gọi hàm | Bỏ mức tên, dùng mức bước sóng |
| TC-BE19-03 | Auto | AC2 | Alpha ở band 1 / band 4; 2 band; 1 band | Gọi hàm | `rgba` với 3 band không phải alpha; `fallback-gray`; `gray` |
| TC-BE19-04 | Auto | AC3 | Fixture TIFF 4 band có tên band; 4 band không thông tin | Upload qua API | `rgb` 3,2,1 `description`; `rgb` 1,2,3 `bandOrder`; version 2 |
| TC-BE19-05 | Auto | AC4 | Mọi fixture có test BE-12 | So `indexBandSuggestion` | Không đổi |
| TC-BE19-06 | Auto | AC5 | Metadata version 1 ghi tay | GET thumbnail, tile, map tile | 200, nội dung như trước |

## Ghi chú / Rủi ro

- Không đoán theo mã band (`B4`…): giữ nguyên tắc của CR-09.

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
