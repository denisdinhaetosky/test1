# BE-18: `min`/`max` theo từng band trên URL map tile (CR-11)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Backend |
| Ước lượng | 60m |
| Phụ thuộc | — |
| Spec | `map-viewer-refinements-spec.md` §6.4; sửa `raster-style-control-spec.md` §6.3 |

## Mô tả

As a map user, I want each RGB channel stretched with its own range, so that I can balance the colours of a multi-band image band by band.

Bối cảnh: `tile_style.parse_tile_style` chỉ nhận một số cho `min`/`max`, và `resolve_stretch` nhân bản cặp đó cho mọi band (`backend/app/services/tile_style.py`). `render.to_png` đã nhận stretch theo từng band (dùng cho stretch lúc upload), nên không cần sửa đường render.

## Phạm vi

**Làm:**
1. `tile_style.py`:
   - `TileStyle.min`/`max` thành danh sách (hoặc kiểu tương đương) một giá trị mỗi band, hoặc `None`.
   - Parse `min`/`max`: một số (áp cho mọi band, như trước) hoặc đúng `len(bands)` số cách nhau dấu phẩy; `min` và `max` cùng số phần tử; mỗi số theo `_NUMBER`, hữu hạn, \|x\| ≤ 1e38; từng cặp `min < max`. Sai → 422 `INVALID_RENDER_PARAMS`, `detail` nêu tham số (ví dụ "min must have 1 or 3 values with mode=rgb.").
   - `resolve_stretch`: có `min`/`max` → một cặp mỗi band theo thứ tự `bands`. Không có và trùng lúc upload → `metadata.render.stretch` (không đổi). Không có và khác lúc upload → **P2–98 của từng band** (`load_stats(…, [band])` cho mỗi band khác nhau, dùng cache hiện có) thay cho P2–98 gộp.
2. `docs/api-contract.md` mục "Tham số style trên map tile (BE-10)": dòng `min`, `max`, câu "Không có `min`/`max`", ghi chú cache trình duyệt (spec CR-11 §6.4).
3. Ghi chú trỏ về CR-11 ở `raster-style-control-spec.md` §6.3.

**Không làm:**
- Đổi endpoint `/stats`, `render.py`, `RENDER_VERSION`, `MAP_RENDER_VERSION`, cache đĩa, tile mặc định.

## Yêu cầu kỹ thuật

- Kiểm tra tại trust boundary như BE-10; không lộ đường dẫn hay stack trace.
- Tile không có tham số style: không đi qua code mới (giữ byte và cache).

## Acceptance Criteria

- [x] AC1: `min`/`max` một số cho kết quả giống hệt trước (byte) với mọi mode.
- [x] AC2: `mode=rgb` với 3 số áp đúng khoảng của từng band (kiểm pixel trên fixture biết trước giá trị).
- [x] AC3: Sai số lượng (2 số với rgb, 3 số với gray), `min`/`max` khác số phần tử, một cặp `min ≥ max`, số sai định dạng → 422 `INVALID_RENDER_PARAMS`.
- [x] AC4: Không có `min`/`max`, tổ hợp khác lúc upload → stretch P2–98 riêng từng band (bằng `presets.p2_98` của `/stats?bands=N` từng band); tổ hợp lúc upload → `metadata.render.stretch` như trước.
- [x] AC5: Tile không có tham số style giống hệt trước (byte, cache đĩa, header); pytest toàn bộ pass.
- [x] AC6: API contract cập nhật.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE18-01 | Auto | AC1 | Fixture RGB uint16 | Tile `mode=rgb&bands=1,2,3&min=a&max=b` so với `min=a,a,a&max=b,b,b` | Byte giống nhau, giống kết quả trước BE-18 |
| TC-BE18-02 | Auto | AC2 | Fixture 3 band có giá trị khác nhau mỗi band | Tile với 3 khoảng khác nhau | Mỗi kênh PNG = `clip((v − minᵢ)/(maxᵢ − minᵢ)·255)` |
| TC-BE18-03 | Auto | AC3 | — | Các ca sai ở AC3 (bảng tham số) | 422 `INVALID_RENDER_PARAMS`, `detail` nêu `min`/`max` |
| TC-BE18-04 | Auto | AC4 | Fixture RGB, tổ hợp `bands=3,2,1` | Tile không có `min`/`max` | Stretch = P2–98 của từng band; tổ hợp lúc upload vẫn dùng `render.stretch` |
| TC-BE18-05 | Auto | AC5 | — | pytest toàn bộ, test regression byte tile mặc định của BE-10 | Pass |

## Ghi chú / Rủi ro

- Đổi stretch dự phòng (gộp → từng band) làm đổi nội dung URL không có `min`/`max` của tổ hợp khác lúc upload; tile có style là `immutable` trong trình duyệt. Chấp nhận theo spec CR-11 §6.4.

## Kết quả test

2026-12-31. `docker compose run --rm backend pytest`: **564 passed** (toàn bộ), trong đó `tests/test_map_tile_style.py` 60 passed gồm 15 ca mới.

| TC | Kết quả |
|---|---|
| TC-BE18-01 | Pass: `min=a&max=b` và `min=a,a,a&max=b,b,b` cho byte giống nhau |
| TC-BE18-02 | Pass: 3 khoảng khác nhau cho (51, 26, 26); đảo `bands=3,2,1` đảo đúng kênh; kênh dưới min của chính nó = 0 |
| TC-BE18-03 | Pass: 12 ca sai (2 hoặc 4 số với rgb, 2–3 số với gray, khác số phần tử, một cặp `min ≥ max`, mục rỗng, sai định dạng, `1e39`) → 422 `INVALID_RENDER_PARAMS`, `detail` nêu `min`/`max`, không lộ đường dẫn |
| TC-BE18-04 | Pass: tổ hợp `3,2,1` không có `min`/`max` khớp P2–98 của `/stats?bands=N` từng band (sai số ≤ 3); ba band có P2–98 khác nhau; tổ hợp lúc upload của raster RGB vẫn dùng `render.stretch` |
| TC-BE18-05 | Pass: test byte tile mặc định của BE-10 và toàn bộ pytest |

Thay đổi: `backend/app/services/tile_style.py` (`TileStyle.min/max` thành danh sách một giá trị mỗi band, `_numbers`, `resolve_stretch`), `backend/tests/test_map_tile_style.py`, `docs/api-contract.md`, `specs/raster-style-control-spec.md` §6.3. `render.py`, `/stats`, version, cache đĩa không đổi. Test cũ không phải sửa.
