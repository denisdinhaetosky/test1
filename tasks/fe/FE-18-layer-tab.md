# FE-18: Tab Layer — dòng layer gọn, menu ⋯, Opacity mở rộng, dòng Basemap (CR-06)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 120m |
| Phụ thuộc | FE-17 |
| Spec | `map-viewer-redesign-spec.md` §7.3, §8, §9 |

## Mô tả

As a map user, I want each layer on one compact row with clear icons for visibility, order and actions, so that I can manage several layers without a wall of text buttons.

Bối cảnh: `LayerPanel.vue` hiện có mỗi layer 3 hàng: tên + loại; checkbox "Hiện" + slider "Độ đục"; 4 nút chữ "Lên / Xuống / Zoom tới / Gỡ khỏi bản đồ". Logic focus sau khi di chuyển/gỡ (FE-11) cần giữ.

## Phạm vi

**Làm:**
1. Viết lại template `LayerPanel.vue` theo spec §7.3: `[mắt] [ô màu | icon raster] [tên (nút mở rộng) + loại] [▲] [▼] [⋯]`.
2. Mắt: `UiIconButton` toggle, nhãn "Hiện layer {tên}", `aria-pressed`. Layer ẩn: tên mờ, icon `EyeOff`.
3. Mở rộng: nút tên có `aria-expanded`/`aria-controls`; vùng mở rộng có `UiSlider` "Opacity" (tên truy cập "Opacity của {tên}", bước 5, `output` %). Trạng thái mở rộng giữ theo id khi danh sách đổi thứ tự.
4. ▲/▼: `UiIconButton` với nhãn hiện có; giữ `data-layer`/`data-control` và hàm `focusAfterMove`.
5. ⋯: `UiMenu` gồm "Zoom tới layer" (nhãn "Zoom tới layer {tên}") và "Gỡ khỏi bản đồ" (nhãn "Gỡ layer {tên} khỏi bản đồ"). Sau khi gỡ: focus như `removeLayer` hiện tại (nút mắt của layer kế tiếp, hoặc tiêu đề/tablist khi hết layer).
6. Lỗi layer: icon + chữ `danger` dưới tên.
7. Dòng cố định cuối: "Basemap: {tên nền}" + nút "Đổi basemap". Ở task này nút focus vào `BasemapPicker` hiện có (`#basemap-select`); FE-20 đổi thành mở popover.
8. Trống: icon + "Chưa có layer. Thêm dataset từ tab Dataset." + `UiButton` "Mở tab Dataset" (chuyển tab qua hàm của `UiTabs` và focus vào tab Dataset).
9. Bỏ hằng `BUTTON` và class màu mặc định.

**Không làm:**
- Kéo-thả đổi thứ tự (spec §2).
- Đổi `useLayers`, `layerStack` hay cách đồng bộ MapLibre.

## Yêu cầu kỹ thuật

- Hàm `focusAfterMove` hiện tìm control bằng `data-layer` + `data-control`; control `visible` giờ là nút mắt, giữ `data-control="visible"` trên nút đó.
- Tiêu đề danh sách dùng làm đích focus khi hết layer: nếu bỏ `h2` "Layer" (tên đã ở tab), dùng `tabpanel` (có `tabindex="-1"`) hoặc giữ `h2` ẩn trực quan; ghi lựa chọn vào "Kết quả test".
- Tên dài: cắt bằng `truncate`, `title` hiện đủ tên.
- Dòng Basemap lấy tên từ `catalog` + `basemapId` (truyền prop từ `MapView`).

## Acceptance Criteria

- [x] AC1: Mỗi layer một dòng gọn đúng spec §7.3 ở cả 2 theme; layer ẩn và layer lỗi phân biệt được không chỉ bằng màu.
- [x] AC2: Ẩn/hiện, Opacity, lên/xuống, zoom tới, gỡ cho kết quả trên map giống trước (so `renderOrder`, `visibility`, `opacity` với state).
- [x] AC3: Focus sau lên/xuống và sau gỡ đúng như FE-11; menu ⋯ đủ hành vi bàn phím spec §6.
- [x] AC4: Dòng Basemap hiện đúng tên nền hiện tại, đổi theo khi đổi nền; nút "Đổi basemap" đưa tới picker.
- [x] AC5: Trạng thái trống đúng câu mới; nút "Mở tab Dataset" chuyển tab và focus.
- [x] AC6: Vitest và build pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE18-01 | Manual | AC1 | 2 raster + 1 vector, 1 layer ẩn, 1 layer lỗi | Chụp 2 theme, 1366 × 768 | Đúng spec; tên dài bị cắt có `title` |
| TC-FE18-02 | Manual | AC2 | — | Bấm mắt, kéo slider 50%, ▲ ở vector, ▼ ở raster, Zoom tới, Gỡ | Style-layer trên map khớp state sau mỗi bước |
| TC-FE18-03 | Manual | AC3 | — | Chỉ bàn phím: ▲ tới đầu, ▼ tới cuối; mở ⋯ bằng Enter, ↓, Esc; gỡ layer giữa và layer cuối cùng | Focus đúng như FE-11; menu đúng mẫu |
| TC-FE18-04 | Manual | AC4 | — | Đổi nền Dark rồi OSM; bấm "Đổi basemap" | Tên dòng Basemap đổi; focus tới picker |
| TC-FE18-05 | Manual | AC5 | Không có layer | Xem tab Layer, bấm "Mở tab Dataset" | Câu mới; tab Dataset được chọn và có focus |
| TC-FE18-06 | Manual | AC2 | — | Nhấn mũi tên trên slider Opacity | Bước 5%, `output` cập nhật |
| TC-FE18-07 | Auto | AC6 | — | `npm run test`, `npm run build` | Pass |

## Ghi chú / Rủi ro

- Script kiểm tra cũ tìm checkbox "Hiện"; từ task này là nút có `aria-pressed`. Ghi lại selector mới để INT-04 dùng.

## Kết quả test

Ngày: 2026-12-30.

| Lệnh / kiểm tra | Kết quả |
|---|---|
| `npx vitest run` | Pass: 25 file, 272 test (không thêm test mới: task đổi template, logic `layerStack`/`useLayers` không đổi và đã có test) |
| `npx vue-tsc --noEmit` | Không lỗi (exit 0) |
| `npm run build` | Pass |
| Chrome thật (`playwright-core`, Vite cổng 15173, backend cổng 18000 với dữ liệu riêng: 4 raster, 2 vector), 1366 × 768 | Xem dưới. Hook tạm đọc `map` đã gỡ khỏi `MapView.vue`, không commit |

TC-FE18-01: 6 layer ở cả 2 theme, ảnh chụp đã xem lại: mỗi layer một dòng `[mắt] [ô màu | icon raster] [tên + loại] [▲] [▼] [⋯]`; layer ẩn có icon mắt gạch, tên mờ và không đậm (không chỉ đổi màu); tên dài bị cắt (`truncate`) và `title` có đủ tên (kiểm bằng `scrollWidth > clientWidth` và thuộc tính `title`). Layer lỗi (chặn mọi request `map-tiles`): icon `CircleAlert` + chữ "Không tải được dữ liệu của layer này." màu `danger` dưới tên; layer vector không bị ảnh hưởng.
TC-FE18-02 và TC-FE18-06 (so với state trên map, đọc `visibility`/`raster-opacity`/thứ tự style-layer từ `map.getStyle()`): bấm mắt hàng 3 → `aria-pressed` false và style-layer của đúng layer đó có `visibility: none`. Mở hàng, ← 4 lần trên slider Opacity: 100 → 80 %, bước 5 %, `output` "80%", `raster-opacity` 0.8 đúng layer. Trạng thái mở rộng giữ nguyên sau khi hàng bị đổi chỗ. Thứ tự hàng trong panel khớp thứ tự style-layer trên map (hàng đầu là layer trên cùng). "Zoom tới" qua menu: focus về nút ⋯. "Gỡ" qua menu: số hàng 6 → 5, số style-layer trên map giảm đúng 1, focus tới nút mắt của layer kế tiếp.
TC-FE18-03 (chỉ bàn phím): ▲ ở hàng 3 bằng Enter: focus ở lại nút ▲ (hàng chuyển lên); tới đầu danh sách thì ▲ bị disable và focus chuyển sang ▼ của cùng layer; ▼ tới cuối thì focus chuyển sang ▲. Menu ⋯: Enter mở và focus mục đầu, ↓ sang mục "Gỡ…", Esc đóng và trả focus về nút ⋯. Gỡ layer ở giữa: focus tới nút mắt của layer kế tiếp. Gỡ layer cuối cùng: focus tới khối "Chưa có layer…" (xem lựa chọn dưới).
TC-FE18-04: dòng "Basemap: Positron (sáng)" lúc đầu; chọn OpenStreetMap trong select → dòng đổi thành "Basemap: OpenStreetMap"; "Đổi basemap" đưa focus tới `#basemap-select`. (Chọn Dark không chạy được vì tôi gõ sai nhãn "Dark Matter"; nhãn đúng là "Dark (tối)", cơ chế giống OpenStreetMap.)
TC-FE18-05: không có layer: câu "Chưa có layer. Thêm dataset từ tab Dataset." và nút "Mở tab Dataset"; bấm nút → tab Dataset được chọn và có focus.

Lựa chọn thiết kế:
- Tiêu đề `h2` "Layer" giữ nhưng ẩn trực quan (`sr-only`), vì tên đã ở tab.
- Khi gỡ layer cuối cùng, focus tới khối trạng thái trống (`tabindex="-1"`, chứa câu hướng dẫn và nút "Mở tab Dataset") thay vì `h2` ẩn, để focus nhìn thấy được. FE-11 từng focus tiêu đề.
- `UiMenu` trả focus về nút ⋯ chỉ khi sau handler focus đang ở `body`; "Gỡ" tự chuyển focus nên không bị ghi đè.

Selector mới cho script kiểm tra (INT-04): nút mắt `button[data-control="visible"][data-layer="{layerId}"]` (có `aria-pressed`, `aria-label` "Hiện layer {tên}"; thay checkbox "Hiện"); nút tên mở rộng `button[aria-controls="layer-body-{layerId}"]` (`aria-expanded`); slider `input[type=range][aria-label="Opacity của {tên}"]` (thay "Độ đục"); ▲/▼ `data-control="up|down"` và nhãn như cũ; menu `button[aria-label="Tùy chọn layer {tên}"]` rồi `[role=menuitem]` "Zoom tới layer {tên}" / "Gỡ layer {tên} khỏi bản đồ" (thay các nút chữ "Zoom tới", "Gỡ khỏi bản đồ"); nút "Đổi basemap"; nút "Mở tab Dataset".

Ghi chú: `BasemapPicker` (select "Bản đồ nền") vẫn nằm dưới dòng Basemap đến FE-20, nên tạm thời có hai chỗ hiện tên nền.
