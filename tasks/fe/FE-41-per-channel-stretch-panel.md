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

- [x] AC1: RGB có hàng "Chỉnh", đổi kênh đổi histogram/slider/ô số và không gửi request; chỉnh tay chỉ đổi kênh đó, ô kênh hiện khoảng mới. — Chrome: đổi kênh R→G→B không gửi request nào; kéo Min R thả → 1 URL tile `min=1552,500,500&max=4000,501,501`; gõ Min G 400 → `min=1552,400,500`; ô kênh hiện khoảng mới (`1552–4000`, `400–501`); preset Tùy chỉnh.
- [x] AC2: Mode 1 band không có hàng "Chỉnh", chạy như trước (chỉ thêm câu mô tả). — Chrome (Gray): không có `<fieldset>`, câu mô tả "…của band.", nhãn slider cũ.
- [x] AC3: Danh sách preset và câu mô tả đúng spec §6.5. — Chrome + Vitest: danh sách `Mặc định, Min–Max, P2–98, Mean ± 2σ`, thêm `Tùy chỉnh` sau khi chỉnh tay; câu mô tả đổi theo preset và "của từng band"/"của band".
- [x] AC4: Bàn phím (Tab vào nhóm radio, ←/→ đổi kênh, Tab tới slider), nhãn đúng, focus thấy rõ; axe không có lỗi `serious`/`critical`; 2 theme; 1024/1366/1920 không tràn. — Chrome: Tab vào nhóm radio, ←/→ đổi kênh, Tab tiếp tới slider kênh đang chọn; axe 0 lỗi ở 1024/1366/1920 × dark/light; không có phần tử tràn (trừ `sr-only`); khớp mockup.
- [x] AC5: Trạng thái tải, lỗi, không có pixel hợp lệ (CR-07 §8.3) vẫn đúng; khôi phục mặc định đặt lại mọi kênh; Vitest, build pass. — Chrome: đang tải → ô kênh "…" và đổi kênh vẫn được; lỗi một band → không có hàng "Chỉnh", thông báo + "Thử lại", Thử lại xong hàng hiện đủ; Khôi phục mặc định → preset Mặc định, khoảng cả 3 kênh về upload; Vitest 641, build pass.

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

**2026-12-31.**

- `npm run test`: 48 file, **641 passed**; `vue-tsc` sạch; `npm run build` pass.
- Vitest mới: `channelAriaLabels`, `channelGroupLabel`, `channelOptionName` (`rasterStyleMessages.spec.ts`), `channelRangeText`, `isEightBit` (`rasterStyleView.spec.ts`).
- Chrome thật (`launchPersistentContext`, profile `%LOCALAPPDATA%\claude-chrome\test-fe41`, backend 18000 storage tạm, Vite 15173, `geotiff_4band_scaled.tif`, 1 band: `geotiff_uint16_nodata`): TC-FE41-01..05 đạt như bảng AC ở trên. Chụp 6 ảnh (3 viewport × 2 theme) khớp mockup: nhãn "Chỉnh" phía trên, ô đang chọn viền dày + dấu ✓ + chữ đậm.
- Kéo thanh trượt trên G không thử được vì mẫu có G chỉ rộng 500–501 (miền slider 1 đơn vị); kiểm bằng kéo kênh R và gõ số ở kênh G.
- **Nhãn truy cập đổi (cho INT-07 cập nhật script):** ở RGB, nhóm "Kênh đang chỉnh của {layer}" (mới), 3 radio tên "R · Band n 301–2950"; slider "Min/Max stretch kênh {R|G|B} (Band n) của {layer}" và ô số "Giá trị Min/Max stretch kênh … của {layer}" (trước là "Min stretch của {layer}"…). Mode 1 band không đổi. Ô Stretch có thêm `aria-describedby` tới câu mô tả.
- Còn lại: nhãn "màu ghép theo thứ tự band" ở hàng Band (CR-12) là FE-42.
