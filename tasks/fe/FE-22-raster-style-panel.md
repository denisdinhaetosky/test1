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

- [x] AC1: Khối Style đúng mockup ở 2 theme, 1366 × 768 và 1024 × 768.
- [x] AC2: Mọi mode chọn được trên cả 4 loại raster mẫu; map đổi đúng (spec §11 mục 2).
- [x] AC3: Mọi preset cho min/max đúng thống kê; kéo/gõ → Custom; không request tile trong lúc kéo (đếm request).
- [x] AC4: Khôi phục mặc định đúng, disabled khi đã mặc định.
- [x] AC5: Đủ trạng thái spec §8.3.
- [x] AC6: Dùng được chỉ bằng bàn phím; nhãn đầy đủ có tên layer; slider đọc giá trị đã định dạng.
- [x] AC7: Style giữ khi đổi basemap, theme, thứ tự, ẩn/hiện, opacity, thu gọn/mở rộng dòng.
- [x] AC8: Vitest và build pass.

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

Ngày 2026-12-30. Auto: `npx vue-tsc --noEmit` 0 lỗi; `npx vitest run` 295 pass (27 file; thêm `rasterStyleMessages`, `rasterStyleView`, 3 test `updating` trong `useLayers`); `npm run build` pass.

Chrome thật (`playwright-core`, backend + Vite cổng 18000/15173, dữ liệu riêng `/tmp/fe22`), 4 raster: RGB 3857 1024², gray uint16 có nodata, Palette uint8 có bảng màu (sinh bằng rasterio), 4 band float32 không RGB. Cả 3 script chạy lại sau lần sửa cuối: 25 + 24 + 11 kiểm tra, 0 fail, không có lỗi console (ngoài lỗi 500 cố ý chèn).

| TC | Kết quả |
|---|---|
| TC-FE22-01 | Pass: 4 raster × 2 theme × (1366, 1024), không thanh cuộn ngang, không phần tử tràn. Xem ảnh: R/G/B vừa một hàng. **Sửa sau khi xem ảnh:** ô số Min/Max 76 px cắt chữ (`-248.9` hiện `-248`) → nới 92 px, ẩn nút tăng/giảm gốc |
| TC-FE22-02 | Pass: cả 5 mode trên 4 raster đều gửi đúng tham số (vd Palette trên raster không bảng màu → `mode=gray` + thông báo "File không có bảng màu…"; RGB trên 1 band → `bands=1,1,1`; multi-band RGB → `bands=1,2,3`) |
| TC-FE22-03 | Pass: Mặc định, Min–Max, P2–98, Mean ± 2σ khớp `/stats` (sai số ≤ 1) trên gray uint16 |
| TC-FE22-04 | Pass: kéo Min 2 s (40 bước × 50 ms) → 0 request tile; thả → 20 request; ô số đổi theo thời gian thực; Stretch tự về Tùy chỉnh |
| TC-FE22-05 | Pass: Min kéo quá Max dừng ở Max−1 (4925/4926); gõ "-" bị trả lại giá trị cũ; Max 9000 và Min −500 (ngoài khoảng thống kê) được nhận và vào URL; Min gõ 99999 > Max → kẹp ở Max−1 |
| TC-FE22-06 | Pass: Khôi phục → URL tile về `?v=r1-m1`, Stretch = Mặc định, nút chuyển trạng thái disabled |
| TC-FE22-07 | Pass: `/stats` 500 → "Không tải được thống kê." + Thử lại (Mode vẫn dùng được); Thử lại → có slider; stats chậm 2,5 s → "Đang tải thống kê…" trong `role=status`; tile chậm 2,5 s → "Đang cập nhật hiển thị…" rồi tự xoá; `validCount=0` → "Raster không có pixel hợp lệ…" |
| TC-FE22-08 | Pass: thứ tự Tab Mode → Band → Stretch → Min → ô Min → Max → ô Max → Khôi phục → dòng kế; mũi tên đổi Mode và Min; focus ring 2 px; Khôi phục bằng Enter. **Lỗi tìm thấy:** nút Khôi phục dùng `disabled` nên focus rơi về `body` sau khi bấm → đổi sang `ariaDisabled`, focus giữ trên nút |
| TC-FE22-09 | Pass: Min=2000 giữ (UI và URL tile) sau đổi basemap, đổi theme, ▼ (thứ tự thật sự đổi), ẩn/hiện, đổi opacity, thu gọn/mở rộng dòng |
| TC-FE22-10 | Pass (xem Auto ở trên) |

Selector cho INT-04 (tên truy cập, `{tên}` = tên file): `Mode của {tên}`, `Band của {tên}`, `Band đỏ|xanh lá|xanh dương của {tên}`, `Ramp của {tên}`, `Stretch của {tên}`, `Min stretch của {tên}` / `Max stretch của {tên}` (slider), `Giá trị Min stretch của {tên}` / `Giá trị Max stretch của {tên}` (ô số), nút `Khôi phục mặc định cho {tên}`, nút `Thử lại`. Thân dòng: `#layer-body-layer-raster-{rasterId}`. Menu layer: nút `Tùy chọn layer {tên}`, mục `Zoom tới layer {tên}`.

Ghi chú: raster `rgb_1000x700.tif` trong `storage/samples` không có CRS nên không lên được map (đúng thiết kế), tôi dùng `geotiff_rgb_3857_1024.tif` làm mẫu RGB. Chưa kiểm tra thủ công Spectral/Terrain từng ramp và bảng màu mockup (đã làm ở SH-03). Dọn dẹp: dừng container `fe22-backend`, Vite, xoá thư mục tạm.
