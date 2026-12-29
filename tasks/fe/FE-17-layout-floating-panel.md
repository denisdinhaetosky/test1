# FE-17: Bố cục map-first, panel nổi có tab, theme toggle, control MapLibre và toast (CR-06)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 120m |
| Phụ thuộc | FE-16 |
| Spec | `map-viewer-redesign-spec.md` §4, §7.1, §7.2, §7.6, §9 |

## Mô tả

As a map user, I want the map to fill the screen with a compact floating panel I can collapse, switch between Layer and Dataset tabs, and change the theme, so that I see more of the map and find controls quickly.

Bối cảnh: `MapView.vue` hiện là `aside` rộng 320 px xếp dọc Upload → Layer (+ Basemap) → Dataset, cạnh `main` chứa map. `uploadNotice` là một dòng chữ trong sidebar.

## Phạm vi

**Làm:**
1. `MapView.vue`: map `absolute inset-0` toàn màn hình; `UiPanel` nổi góc trái trên theo spec §4.1/§4.2 (360 px ≥ 1024, 320 px ở 768–1023, gần 100% dưới 768).
2. Header panel: "Map Viewer" (`h1`), `UiIconButton` đổi theme (`useTheme`), `UiIconButton` "Thu gọn panel". Thu gọn → nút nổi "Mở panel" góc trái trên; focus chuyển qua lại theo spec §4.1.
3. `UiTabs` với 2 tab "Layer" (badge số layer) và "Dataset". Tab mặc định: Layer.
   - Tab Layer: `LayerPanel` (kèm `BasemapPicker` như hiện tại, tới FE-20).
   - Tab Dataset: `MapUploadPanel` ở đầu, rồi `DatasetList`.
   - Chỉ nội dung tab cuộn; bỏ `max-h-*`/`overflow-y-auto` lồng nhau trong `LayerPanel` và `DatasetList`.
   - Cả hai tab panel được giữ trong DOM khi ẩn (`v-show`/`hidden`), để `DatasetList.refresh()` và trạng thái upload không mất khi đổi tab.
4. Footer panel: link "Raster Viewer (legacy)" (spec §7.1).
5. Đổi class màu mặc định (`gray-*`, `blue-*`, `red-*`, `amber-*`) trong `LayerPanel`, `DatasetList`, `MapUploadPanel`, `BasemapPicker` sang token, **chỉ để đọc được ở cả 2 theme**. Không đổi cấu trúc control (FE-18..FE-20 làm).
6. `UiToastRegion` trong `MapView`; thay dòng `uploadNotice` bằng toast: `UPLOADED_AND_ADDED_MESSAGE` → `success`, `uploadedNotDisplayableMessage` → `warning`. Bỏ ref `uploadNotice`.
7. Style lại `NavigationControl`, `ScaleControl`, attribution theo token (selector trong `.mv-root`), attribution vẫn `compact: false`. Đặt control góc phải trên sao cho còn chỗ cho nút Basemap ở FE-20 (đặt chỗ trống, chưa có nút).
8. Banner lỗi basemap: thẻ `role="alert"` theo spec §7.6, vị trí theo §4.1 (bên phải panel khi panel mở).

**Không làm:**
- Đổi hàng layer, dataset, upload, picker (FE-18..FE-20).
- Đổi câu chữ trong module `*Messages.ts` (FE-19, FE-20).

## Yêu cầu kỹ thuật

- Giữ `aria-label="Bảng điều khiển"` cho panel và `aria-label="Bản đồ"` cho map container.
- Giữ wrapper định kích thước quanh map container (maplibre-gl.css ép `position: relative` lên phần tử map).
- Khi panel thu gọn/mở hoặc viewport đổi: map không cần `resize()` vì kích thước map không đổi (map luôn toàn màn hình). Kiểm tra lại.
- Ghi nhận cho FE-18: nút "Mở tab Dataset" cần hàm chọn tab của `UiTabs`.

## Acceptance Criteria

- [ ] AC1: Map toàn màn hình; panel nổi đúng kích thước theo 3 khoảng viewport; chỉ một vùng cuộn trong panel.
- [ ] AC2: Thu gọn/mở panel bằng chuột và bàn phím; focus chuyển đúng; map vẫn pan/zoom được dưới vùng panel đã thu gọn.
- [ ] AC3: Tabs dùng được bằng ←/→/Home/End; badge số layer đúng; đổi tab không mất trạng thái upload hay danh sách.
- [ ] AC4: Nút đổi theme đổi ngay giao diện và nhớ sau khi tải lại; basemap, overlay, camera, tab và trạng thái panel không đổi khi đổi theme.
- [ ] AC5: Thông báo upload hiện bằng toast đúng loại; mọi chức năng CR-04/CR-05 hiện có vẫn chạy (upload, thêm/gỡ layer, đổi basemap).
- [ ] AC6: Control MapLibre và attribution đúng theme, đọc được; banner lỗi không che panel, nút zoom hay attribution ở 1024 × 768, 1366 × 768, 1920 × 1080.
- [ ] AC7: Vitest và build pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE17-01 | Manual | AC1 | Dev 15173 + backend 18000, 3 layer + nhiều dataset | Chụp 1920 × 1080, 1366 × 768, 1024 × 768, 900 × 700, 375 × 700; đếm phần tử cuộn trong panel | Đúng bố cục; 1 vùng cuộn |
| TC-FE17-02 | Manual | AC2 | — | Thu gọn bằng chuột và bằng Enter; mở lại; kéo map ở vùng panel cũ | Focus đúng nút; map kéo được |
| TC-FE17-03 | Manual | AC3 | — | Bàn phím trên tablist; đang upload thì đổi tab rồi quay lại | Đúng tab; tiến độ còn |
| TC-FE17-04 | Manual | AC4 | 2 layer, basemap Liberty | Đổi theme 2 lần, tải lại | Theme nhớ; nền vẫn Liberty; layer, opacity, camera giữ |
| TC-FE17-05 | Manual | AC5 | — | Upload GeoJSON; upload raster không CRS | Toast `success`; toast `warning` có lý do |
| TC-FE17-06 | Manual | AC6 | Chặn `tiles.openfreemap.org`, chọn Bright | Chụp 3 kích thước, 2 theme | Banner đúng chỗ; control và attribution đọc được |
| TC-FE17-07 | Auto | AC7 | — | `npm run test`, `npm run build` | Pass |

## Ghi chú / Rủi ro

- Sau task này giao diện ở trạng thái trung gian (hàng layer/dataset cũ trong bố cục mới). Commit được vì chức năng đầy đủ; người dùng có thể xem nhưng chưa phải bản cuối.

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
