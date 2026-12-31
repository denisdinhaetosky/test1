# FE-41: Khối Style — hàng "Chỉnh", danh sách preset mới, câu mô tả (CR-11)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 120m |
| Phụ thuộc | FE-40, mockup SH-07 đã duyệt |
| Spec | `map-viewer-refinements-spec.md` §6.5, §6.6 |

## Mô tả

As a map user, I want to pick which RGB channel I am stretching and always see the range of every channel, so that per-band editing stays clear and compact.

## Phạm vi

**Làm:**
1. `RasterStylePanel.vue`, mode RGB: hàng "Chỉnh" (`<fieldset>` + `<legend>`, 3 radio gốc `R · Band n` + khoảng đã định dạng, "…" khi chưa có) giữa câu mô tả và histogram; kênh đang chọn (mặc định R, về R khi đổi mode) điều khiển histogram, vạch min/max, slider, ô số.
2. Câu mô tả preset dưới ô Stretch (mọi mode trừ Palette), nối với `UiSelect` qua `describedby`.
3. Danh sách preset theo FE-40 (không "Không stretch", "Tùy chỉnh" chỉ khi đang chỉnh tay).
4. Nhãn truy cập ở RGB: hàng "Chỉnh" "Kênh đang chỉnh của {layer}"; slider/ô số "Min stretch kênh R (Band 3) của {layer}"… (spec §6.6). Mode 1 band giữ nhãn cũ. Ghi danh sách nhãn đổi vào "Kết quả test" để INT-07 cập nhật script.
5. Kiểu ô kênh theo mockup (token, 2 theme, không chỉ dựa vào màu).
6. `frontend/CLAUDE.md` mục khối Style của raster: hàng "Chỉnh", khoảng theo kênh, preset ẩn.

**Không làm:**
- Preset khác nhau theo kênh; thêm preset.

## Acceptance Criteria

- [ ] AC1: RGB có hàng "Chỉnh", đổi kênh đổi histogram/slider/ô số và không gửi request; chỉnh tay chỉ đổi kênh đó, ô kênh hiện khoảng mới.
- [ ] AC2: Mode 1 band không có hàng "Chỉnh", chạy như trước (chỉ thêm câu mô tả).
- [ ] AC3: Danh sách preset và câu mô tả đúng spec §6.5.
- [ ] AC4: Bàn phím (Tab vào nhóm radio, ←/→ đổi kênh, Tab tới slider), nhãn đúng, focus thấy rõ; axe không có lỗi `serious`/`critical`; 2 theme; 1024/1366/1920 không tràn.
- [ ] AC5: Trạng thái tải, lỗi, không có pixel hợp lệ (CR-07 §8.3) vẫn đúng; khôi phục mặc định đặt lại mọi kênh; Vitest, build pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE41-01 | Manual | AC1 | Chrome, raster RGB uint16 | P2–98 → chọn G → kéo Min G → thả | 0 request khi đổi kênh, 1 lần tải tile sau khi thả; URL chỉ đổi số thứ 2; preset Tùy chỉnh; ô G hiện khoảng mới |
| TC-FE41-02 | Manual | AC2 | Raster 1 band | Gray, Color ramp | Không có hàng "Chỉnh"; câu mô tả có |
| TC-FE41-03 | Manual | AC3 | — | Mở danh sách preset trước và sau khi chỉnh tay | Không có "Không stretch"; "Tùy chỉnh" chỉ ở lần sau |
| TC-FE41-04 | Manual | AC4 | — | Luồng bàn phím; axe; 2 theme × 3 viewport; so với mockup | Đạt |
| TC-FE41-05 | Manual | AC5 | Chặn `/stats` một band qua CDP | Mở khối Style | Lỗi + Thử lại; Thử lại thành công khi bỏ chặn |

## Ghi chú / Rủi ro

- Đổi nhãn truy cập: theo quy ước `frontend/CLAUDE.md`, ghi lại và cập nhật kịch bản kiểm tra.

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
