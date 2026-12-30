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

- [x] AC1: Map toàn màn hình; panel nổi đúng kích thước theo 3 khoảng viewport; chỉ một vùng cuộn trong panel.
- [x] AC2: Thu gọn/mở panel bằng chuột và bàn phím; focus chuyển đúng; map vẫn pan/zoom được dưới vùng panel đã thu gọn.
- [x] AC3: Tabs dùng được bằng ←/→/Home/End; badge số layer đúng; đổi tab không mất trạng thái upload hay danh sách.
- [x] AC4: Nút đổi theme đổi ngay giao diện và nhớ sau khi tải lại; basemap, overlay, camera, tab và trạng thái panel không đổi khi đổi theme.
- [x] AC5: Thông báo upload hiện bằng toast đúng loại; mọi chức năng CR-04/CR-05 hiện có vẫn chạy (upload, thêm/gỡ layer, đổi basemap).
- [x] AC6: Control MapLibre và attribution đúng theme, đọc được; banner lỗi không che panel, nút zoom hay attribution ở 1024 × 768, 1366 × 768, 1920 × 1080.
- [x] AC7: Vitest và build pass.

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

Ngày: 2026-12-30.

| Lệnh / kiểm tra | Kết quả |
|---|---|
| `npx vitest run` | Pass: 25 file, 272 test (không thêm test mới: task này chỉ ghép component và đổi màu class) |
| `npx vue-tsc --noEmit` | Không lỗi (exit 0) |
| `npm run build` | Pass |
| Chrome thật (`playwright-core`, Vite cổng 15173, backend cổng 18000 với dữ liệu riêng: 8 raster, 3 vector, tải lên qua API) | Xem dưới |

TC-FE17-01 (bố cục): 1920 × 1080, 1366 × 768, 1024 × 768, 900 × 700, 375 × 700, cả 2 theme, 3 layer. Panel cách mép 12 px; rộng 360 px ở ≥ 1024, 320 px ở 900, 351 px (= 100% − 24) ở 375. Map luôn đúng kích thước cửa sổ (không có cuộn ngang). Số phần tử cuộn trong panel: 0 ở tab Layer (3 layer), 1 ở tab Dataset (12 dataset) ở mọi kích thước, tức là một vùng cuộn duy nhất (nội dung tab). Ảnh chụp đã xem lại (1366 × 768 hai theme, 1024 × 768 tab Dataset).
TC-FE17-02 (thu gọn): bấm chuột → panel ẩn, focus ở "Mở panel"; Enter → panel mở, focus ở "Thu gọn panel"; Enter → thu gọn, focus ở "Mở panel". Kéo map và cuộn chuột ở vùng panel cũ: thước tỉ lệ đổi từ 2000 km sang 1000 km, map vẫn pan/zoom được. Panel chỉ ẩn bằng `v-show`, nên không mất state.
TC-FE17-03 (tab): → chuyển và kích hoạt tab Dataset, focus theo; Home/End/→ quay vòng đúng. Badge: `Layer 0` → `Layer 2` sau khi thêm 2 layer. Upload file 108 MB (`large_rgb_6000x6000…`) ở tab Dataset, chuyển sang tab Layer lúc đang upload: thanh tiến độ vẫn nằm trong panel Dataset đang ẩn, quay lại thì còn hiển thị.
TC-FE17-04 (theme): đổi sáng → tối → sáng: số layer, tab, basemap (giá trị select), thước tỉ lệ (camera) và trạng thái panel không đổi. Tải lại: giữ `light`.
TC-FE17-05 (toast): upload GeoJSON → toast `success` "Đã tải lên và thêm vào bản đồ."; upload raster không CRS → toast `warning` với lý do "Không có thông tin định vị (CRS)…" ; cả hai nằm trong vùng `aria-live`.
TC-FE17-06 (banner): chặn `openfreemap.org` rồi chọn Bright, ở 1920 × 1080, 1366 × 768, 1024 × 768, 2 theme: banner `role="alert"` căn giữa vùng map bên phải panel, không chồng lên panel, nút zoom; viền màu `danger` đúng theme (`#fca5a5` / `#b91c1c`). Attribution không có ở trạng thái "Không nền" nên chỉ xem được ở ảnh có basemap: đọc được ở cả 2 theme.
Không có lỗi console (không tính favicon).

Ghi chú:
- Lỗi tìm thấy và sửa: class `.mv-float` nằm ngoài `@layer`, nên thắng mọi utility Tailwind và viền `border-danger` của banner/toast lỗi không hiện. Đã đưa vào `@layer components` (cũng sửa cho `UiToast` ở FE-16).
- Tiêu đề "Layer" và "Dataset đã lưu" trong tab còn lặp lại tên tab; FE-18 và FE-19 viết lại hàng và tiêu đề.
- Đã để chỗ cho nút Basemap ở góc phải trên (nhóm zoom bắt đầu cách mép trên 52 px); chưa có nút (FE-20).
- `MapUploadPanel` vẫn tự hiển thị tiến độ và `emit('started')` nhưng `MapView` không còn nghe; FE-19 chuyển tiến độ sang toast.
- Lúc kiểm tra, tôi chạy backend với `-e STORAGE_DIR=/tmp/…` trong Git Bash mà thiếu `MSYS_NO_PATHCONV=1`, nên đường dẫn bị đổi thành đường dẫn Windows và dữ liệu thử (khoảng 375 MB) được ghi vào thư mục lạ `backend/C…`. Đã xoá thư mục này (chỉ chứa dữ liệu thử của tôi), `git status` sạch. Thư mục `storage/` của bạn không bị ghi.
