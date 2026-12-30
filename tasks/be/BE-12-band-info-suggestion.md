# BE-12: Thông tin band và gợi ý Red/NIR trong metadata raster (CR-09)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Backend |
| Ước lượng | 75m |
| Phụ thuộc | — |
| Spec | `region-index-analysis-spec.md` §3 #4, #5; §4.2; §6.2 |

## Mô tả

As an analyst using imagery from any sensor, I want to see band names and get a Red/NIR suggestion only when the file says so, so that I pick the right bands without the app guessing.

## Phạm vi

**Làm:**
1. `services/raster.py` (hoặc module riêng nếu phù hợp): `extract_band_info(src)` → `bandInfo` (spec §6.2): `description` (`src.descriptions`), `colorInterp`, `wavelengthUm` (domain `IMAGERY`, `CENTRAL_WAVELENGTH_UM`, nếu có), `scale`, `offset`.
2. `suggest_index_bands(band_info)` → `indexBandSuggestion` theo đúng thứ tự nguồn và quy tắc spec §6.2 (không đoán theo mã band hay số band; nhiều band khớp → `null`).
3. Ghi vào metadata lúc upload; bổ sung cho raster cũ khi đọc metadata (gộp vào cơ chế `ensure_map_metadata` hoặc hàm tương tự, chỉ đọc header).
4. Kiểm tra rasterio của image có `ColorInterp` kiểu NIR không; không có thì bỏ nguồn đó, ghi vào "Kết quả test".
5. API contract; pytest.

**Không làm:**
- Đổi cách chọn render lúc upload (`choose_render`).

## Acceptance Criteria

- [ ] AC1: `bandInfo` đúng cho mẫu có description, có scale/offset, có wavelength, không có gì.
- [ ] AC2: Gợi ý đúng từng nguồn; `B4`/`B04`/`B8` không được dùng để gợi ý; hai band cùng khớp → `null`.
- [ ] AC3: `sentinel2_small.tif` (không tên band) → cả hai `null`.
- [ ] AC4: Raster cũ được bổ sung khi GET, lưu một lần.
- [ ] AC5: API contract cập nhật; pytest pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE12-01 | Auto | AC1, AC2 | Fixture description Blue/Green/Red/NIR | Upload | red 3, nir 4, nguồn `description` |
| TC-BE12-02 | Auto | AC2 | Fixture colorInterp RGB + band 4 không tên | Upload | red 1 (`colorInterp`), nir `null` |
| TC-BE12-03 | Auto | AC2 | Fixture wavelength 0,665 / 0,842 µm | Upload | red, nir theo `wavelength` |
| TC-BE12-04 | Auto | AC2 | Description "B4", "B8" | Upload | cả hai `null` |
| TC-BE12-05 | Auto | AC2 | Hai band description "Red" | Upload | red `null` |
| TC-BE12-06 | Auto | AC1 | Scale 0,0001 offset −0,1 | Upload | `bandInfo` có đúng scale/offset |
| TC-BE12-07 | Auto | AC4 | Metadata dạng cũ | GET 2 lần | Bổ sung một lần |
| TC-BE12-08 | Auto | AC5 | — | pytest | Pass |

## Ghi chú / Rủi ro

- `wavelengthUm` chỉ có ở file theo chuẩn GDAL 3.10+; thiếu là bình thường.

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
