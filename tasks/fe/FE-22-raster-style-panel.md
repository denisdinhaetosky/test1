# FE-22: Khối Style trong dòng raster layer (CR-07)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 150m |
| Phụ thuộc | FE-18, FE-21 (`UiSelect` từ FE-16) |
| Spec | `raster-style-control-spec.md` §5, §8.2, §8.3, §8.4 |

## Mô tả

As a map user, I want a Style section in each raster layer's expanded row with the mode, bands, ramp and stretch controls, so that I can change how the raster looks directly from the layer list.

Bối cảnh: FE-18 làm dòng layer gọn có phần mở rộng chứa Opacity. Khối Style nằm ngay dưới Opacity, chỉ cho raster, theo mockup đã duyệt (SH-03 màn j).

## Phạm vi

**Làm:**
1. Component `frontend/src/components/RasterStylePanel.vue` (nhận layer, metadata, ramps; gọi `useLayers.setStyle`/`commitStyle`), đặt trong phần mở rộng của `LayerPanel.vue`.
2. Control theo spec §8.2: Mode, Band hoặc R/G/B, Ramp + dải xem trước (CSS gradient từ stop của API), Stretch, histogram SVG (`aria-hidden`, vạch min/max), Min/Max (`UiSlider` + ô số), ghi chú "Thống kê ước lượng từ ảnh thu nhỏ", nút "Khôi phục mặc định".
3. Ẩn/hiện control theo mode; preset "Mặc định" chỉ khi trùng lúc upload (`availablePresets`).
4. Slider: `input` → `setStyle` (debounce), `change` → `commitStyle`. Ô số: áp khi Enter hoặc rời ô; giá trị không hợp lệ → trả lại giá trị cũ.
5. Tải thống kê khi mở phần mở rộng lần đầu hoặc khi đổi band (dùng `getRasterStats`); tải ramps một lần cho cả panel.
6. Trạng thái spec §8.3: đang tải thống kê, lỗi + "Thử lại", đang cập nhật tile, lỗi tile (dùng lỗi layer sẵn có), thông báo Palette không có bảng màu, không có pixel hợp lệ.
7. Nhãn truy cập spec §8.4; live region luôn có trong DOM. Câu chữ (nhãn, trạng thái, thông báo Palette) trong `frontend/src/lib/rasterStyleMessages.ts` + Vitest.
8. Kiểm tra bằng `playwright-core` + Chrome trên 4 loại raster mẫu (RGB, gray 16-bit, palette, nhiều band không RGB).

**Không làm:**
- Ghi nhớ style; min/max riêng từng band; thêm ramp ngoài danh sách đã duyệt.

## Yêu cầu kỹ thuật

- Chỉ dùng token và component của CR-06 (không class màu Tailwind mặc định).
- Histogram chuẩn hoá theo cột cao nhất; trục tuyến tính.
- Số hiển thị theo `formatValue` của `rasterStyle.ts`, `tabular-nums`.
- Panel 360 px: R/G/B ba ô trên một hàng không bị cắt; khối Style không làm xuất hiện thanh cuộn ngang.

## Acceptance Criteria

- [ ] AC1: Khối Style đúng mockup ở 2 theme, 1366 × 768 và 1024 × 768.
- [ ] AC2: Mọi mode chọn được trên cả 4 loại raster mẫu; map đổi đúng (spec §11 mục 2).
- [ ] AC3: Mọi preset cho min/max đúng thống kê; kéo/gõ → Custom; không request tile trong lúc kéo (đếm request).
- [ ] AC4: Khôi phục mặc định đúng, disabled khi đã mặc định.
- [ ] AC5: Đủ trạng thái spec §8.3.
- [ ] AC6: Dùng được chỉ bằng bàn phím; nhãn đầy đủ có tên layer; slider đọc giá trị đã định dạng.
- [ ] AC7: Style giữ khi đổi basemap, theme, thứ tự, ẩn/hiện, opacity, thu gọn/mở rộng dòng.
- [ ] AC8: Vitest và build pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE22-01 | Manual | AC1 | 4 raster trên map | Mở rộng từng dòng, chụp 2 theme × 2 kích thước | Khớp mockup; không cắt chữ |
| TC-FE22-02 | Manual | AC2 | — | Trên mỗi raster chọn lần lượt 5 mode | Tile đổi đúng; Palette trên raster không bảng màu hiện thông báo |
| TC-FE22-03 | Manual | AC3 | Raster gray 16-bit | Chọn từng preset; so số với `/stats` | Khớp |
| TC-FE22-04 | Manual | AC3 | — | Kéo slider Min 2 s rồi thả, đếm request map-tile | Không request khi đang kéo; 1 loạt sau khi thả |
| TC-FE22-05 | Manual | AC3 | — | Kéo Min qua Max; gõ "abc", gõ số ngoài khoảng | Min dừng dưới Max; "abc" bị trả lại; số ngoài khoảng được nhận |
| TC-FE22-06 | Manual | AC4 | Style đã đổi | Bấm Khôi phục | URL tile về template gốc; nút disabled |
| TC-FE22-07 | Manual | AC5 | Chặn `/stats` (500) qua CDP; làm chậm map-tile | Mở dòng; đổi style | Lỗi + Thử lại hoạt động; trạng thái "Đang cập nhật hiển thị…" |
| TC-FE22-08 | Manual | AC6 | — | Chỉ bàn phím: mở dòng, đổi Mode, Band, Stretch, chỉnh Min bằng mũi tên, Khôi phục | Làm được; focus thấy rõ |
| TC-FE22-09 | Manual | AC7 | Style Custom | Đổi basemap, theme, ▲▼, ẩn/hiện, opacity, đóng/mở dòng | Style và URL tile giữ |
| TC-FE22-10 | Auto | AC8 | — | `npm run test`, `npm run build` | Pass |

## Ghi chú / Rủi ro

- Ghi selector (tên truy cập) của các control mới để INT-04 dùng.

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
