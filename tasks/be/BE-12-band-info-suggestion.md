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

- [x] AC1: `bandInfo` đúng cho mẫu có description, có scale/offset, có wavelength, không có gì.
- [x] AC2: Gợi ý đúng từng nguồn; `B4`/`B04`/`B8` không được dùng để gợi ý; hai band cùng khớp → `null`.
- [x] AC3: `sentinel2_small.tif` (không tên band) → cả hai `null`.
- [x] AC4: Raster cũ được bổ sung khi GET, lưu một lần.
- [x] AC5: API contract cập nhật; pytest pass.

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

**Ngày 2026-12-30. Đạt.** `docker compose run --rm backend pytest -q`: **365 passed** (trước BE-12: 315). Mới: `backend/tests/test_bands.py` (50 test, gồm tham số hoá); `CONTRACT_KEYS` trong `test_api_rasters.py` thêm `bandInfo`, `indexBandSuggestion`.

| TC | Kết quả | Test |
|---|---|---|
| TC-BE12-01 | Đạt | `test_description_gives_red_and_nir` |
| TC-BE12-02 | Đạt | `test_color_interpretation_gives_red_and_leaves_an_unnamed_band` |
| TC-BE12-03 | Đạt | `test_wavelength_gives_red_and_nir` (thẻ `IMAGERY` ghi và đọc lại qua file GeoTIFF thật) |
| TC-BE12-04 | Đạt | `test_band_codes_are_not_used` (`B2/B3/B4/B8` và `B02…B08`) |
| TC-BE12-05 | Đạt | `test_two_matching_bands_give_null` |
| TC-BE12-06 | Đạt | `test_scale_and_offset_per_band` |
| TC-BE12-07 | Đạt | `test_old_raster_gets_band_info_once` (lưu đúng 1 lần qua GET, GET, list), thêm: lỗi đọc tạm thời không lưu, file mất lưu `bandInfo: []`, 8 luồng đọc cùng lúc |
| TC-BE12-08 | Đạt | pytest toàn bộ |

Thêm: thứ tự nguồn (`colorInterp` > `description` > `wavelength`), vai trò độc lập, khớp cả chuỗi (`Red Edge`, `Red (665 nm)`, `Near_Infrared` không khớp), biên bước sóng (0,62 / 0,69 / 0,76 / 0,90 gồm hai đầu), raster không có CRS. Kiểm chứng test bắt được lỗi: bỏ `break` khi nguồn đầu khớp nhiều band → 3 test fail; đã khôi phục.

**Bước 4 của task (kiểu NIR của `ColorInterp`):** có. rasterio 1.5.2, GDAL 3.12.2 trong image có `ColorInterp.nir`; nguồn `colorInterp` cho NIR được dùng (`test_nir_color_interpretation_is_available` ghi và đọc lại kiểu này).

**Phát hiện (AC3):** chạy hàm trên `original.tif` của các raster đang có trong `storage/` (chỉ đọc, không ghi): `sentinel2_small.tif` thật **có tên band** `blue, green, red, nir` nên gợi ý **3/4 từ `description`**, không phải `null` như task và ghi chú dự án viết ("không tên band"). Hành vi này đúng quy tắc; AC3 (file không tên band → `null`) được kiểm bằng file tổng hợp `test_file_without_any_band_information`. Raster RGB cho `red = 1` (từ `colorInterp`) và `nir = null`; ảnh DEM và ảnh 1 band cho `null`.

**Điểm diễn giải spec (cần người dùng biết):** spec §6.2 "lấy nguồn đầu tiên cho đúng một band" và "nhiều band khớp → `null`" có thể đọc theo hai cách. Đã chọn: nguồn đầu tiên có band khớp quyết định; nếu nguồn đó khớp nhiều band thì `null`, không thử nguồn sau. Lý do: metadata tự mâu thuẫn không nên được "cứu" bằng nguồn yếu hơn. Đổi sang cách kia chỉ là bỏ một dòng `break`.

**Thay đổi ngoài danh sách:** `_is_permanent_read_failure` trong `geo.py` đổi tên công khai `is_permanent_read_failure` để `bands.py` dùng chung (không import tên private). Module mới `services/bands.py`; `api/rasters.py` thêm `_complete()` (gọi `ensure_map_metadata` rồi `ensure_band_info`) cho list và get. Endpoint map tile chỉ gọi `ensure_map_metadata` như trước (không cần band).
