# FE-20: Basemap picker nổi với ảnh xem trước (CR-06)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 90m |
| Phụ thuộc | FE-17, FE-18 |
| Spec | `map-viewer-redesign-spec.md` §3 #5, #8, §7.5, §8; `map-viewer-upgrade-spec.md` §17.3–§17.6 |

## Mô tả

As a map user, I want to pick a basemap from small preview images in a button on the map, so that I can see what each background looks like and switch without hunting through a dropdown.

Bối cảnh: `BasemapPicker.vue` hiện là `<select>` gốc trong tab Layer. `useMapLibre` cung cấp `catalog`, `basemapId`, `basemapLoading`, `basemapError`, `setBasemap`; bộ điều khiển đổi nền (`basemapSwitcher.ts`) chỉ giữ lần chọn cuối. Hành vi CR-05 không đổi.

## Phạm vi

**Làm:**
1. Ảnh xem trước `frontend/src/assets/basemaps/{id}.webp` cho `positron`, `liberty`, `bright`, `dark`, `osm`: 192 × 120 px, ≤ 20 KB mỗi ảnh.
   - Chụp một lần bằng script `playwright-core` (thư mục tạm ngoài repo) trên app đang chạy, cùng khung nhìn: tâm `[105.85, 21.03]`, zoom 11, không overlay; thu nhỏ và nén webp. Ghi lệnh/cách làm vào "Kết quả test".
2. Module `frontend/src/lib/basemapThumbnails.ts`: `thumbnailFor(id): string | null` (import ảnh qua Vite). `basemaps.ts` không đổi.
3. Viết lại `BasemapPicker.vue` theo spec §7.5:
   - Nút nổi góc phải trên (chỗ đã chừa ở FE-17): icon `Layers`, chữ "Basemap", ảnh nhỏ nền hiện tại; `aria-haspopup="dialog"`, `aria-expanded`.
   - Popover `role="dialog"`, `aria-label="Chọn basemap"`; nhóm theo `groupForPicker` (Vector, Raster, rồi "Không nền"/"Nền cấu hình"); mỗi nhóm `role="group"` có tiêu đề.
   - Lựa chọn là `<input type="radio" name="basemap">` gốc (ẩn trực quan, giữ focus) bọc trong `<label>` chứa ảnh + tên. `change` → `setBasemap`. Nền không có ảnh → icon (`Ban` cho "Không nền", `Globe` cho "Nền cấu hình").
   - Mở → focus vào radio đang chọn; Esc / click ra ngoài → đóng, focus về nút. Chọn bằng chuột không tự đóng (người dùng so sánh được); có nút đóng.
   - Đang tải: spinner trên ô đang chọn; dòng `role="status"` luôn trong DOM với `BASEMAP_LOADING_MESSAGE`.
4. Dòng "Basemap: …" ở tab Layer (FE-18): nút "Đổi basemap" mở popover này.
5. Câu chữ spec §8: nhãn "Basemap", "Đang tải basemap…", banner `Không tải được basemap "{name}"…`. Cập nhật `basemapMessages.ts` và Vitest.
6. Bỏ `<select>` cũ và slot `BasemapPicker` trong `LayerPanel`.
7. README hoặc ghi chú trong `basemapThumbnails.ts`: ảnh xem trước là ảnh chụp bản đồ © OpenStreetMap contributors, OpenMapTiles, OpenFreeMap.

**Không làm:**
- Đổi danh mục, tên nền, cơ chế đổi nền, ghi nhớ, tự chuyển "Không nền".
- Ảnh cho "Nền cấu hình" (URL thay đổi theo env).
- Đổi basemap theo theme.

## Yêu cầu kỹ thuật

- Radio cùng `name`: ←/→/↑/↓ đổi lựa chọn và phát `change` mỗi lần — chấp nhận như `<select>` của CR-05 (bộ điều khiển chỉ giữ lần cuối).
- Khi FE-13 tự chuyển "Không nền", radio "Không nền" được chọn (giá trị theo `basemapId`).
- Popover không che nút zoom khi đóng; khi mở nằm dưới nút, không tràn khỏi viewport ở 1024 × 768.
- Ảnh có `alt=""` (tên nền đã là chữ trong label), kích thước khai báo để không nhảy bố cục.

## Acceptance Criteria

- [x] AC1: Picker liệt kê đúng danh mục, nhóm và thứ tự như CR-05 (có "Nền cấu hình" khi đặt env); ảnh đúng nền; nền không ảnh có icon.
- [x] AC2: Chọn bằng chuột và bằng bàn phím đổi nền ngay; radio phản ánh `basemapId`, kể cả khi tự chuyển "Không nền".
- [x] AC3: Mở/đóng đúng hành vi focus; Esc và click ra ngoài đóng; nút có `aria-expanded` đúng.
- [x] AC4: Trạng thái tải và banner dùng câu mới, được đọc (`role`); banner tắt khi chọn nền khác.
- [x] AC5: K1 (đổi liên tục bằng phím mũi tên), K5, K6 vẫn đạt với picker mới.
- [x] AC6: Mỗi ảnh ≤ 20 KB; tổng ảnh ≤ 100 KB; Vitest và build pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE20-01 | Auto | AC1 | — | `thumbnailFor` cho 5 id có ảnh, `none`, `configured`, id lạ | URL cho 5 id; `null` cho phần còn lại |
| TC-FE20-02 | Auto | AC4 | — | `basemapErrorMessage` 2 loại lỗi; `BASEMAP_LOADING_MESSAGE` | Câu mới đúng spec §8 |
| TC-FE20-03 | Manual | AC1, AC2 | Dev 15173 + backend 18000; bản build có `VITE_BASEMAP_STYLE_URL` | Mở picker, chọn lần lượt bằng chuột; xem "Nền cấu hình" | Nhóm/thứ tự đúng; nền đổi |
| TC-FE20-04 | Manual | AC2, AC5 | — | Focus radio, giữ ArrowRight 10 lần nhanh (K1) | Nền cuối = radio đang chọn; overlay đủ; không lỗi console |
| TC-FE20-05 | Manual | AC2, AC4, AC5 | Chặn `tiles.openfreemap.org` | Chọn Bright (K5) | Radio "Không nền"; banner câu mới; chọn OSM → banner tắt |
| TC-FE20-06 | Manual | AC4, AC5 | Chặn `tile.openstreetmap.org` | Chọn OSM (K6) | Banner câu kiểm tra mạng; radio vẫn OSM |
| TC-FE20-07 | Manual | AC3 | — | Mở bằng Enter, Esc; mở bằng chuột, click ra map; mở từ dòng Basemap ở tab Layer | Focus đúng; `aria-expanded` đúng |
| TC-FE20-08 | Manual | AC3 | — | Chụp popover mở ở 1024 × 768 và 1920 × 1080, 2 theme | Không tràn, không che control |
| TC-FE20-09 | Auto | AC6 | — | Kích thước file ảnh; `npm run test`, `npm run build` | Trong giới hạn; pass |

## Ghi chú / Rủi ro

- Ảnh xem trước dựa trên dữ liệu OSM: ghi nguồn (mục 7). Attribution trên map vẫn theo nền đang hiện.
- Nếu OpenFreeMap đổi style, ảnh có thể lệch nhẹ so với nền thật: chấp nhận, chụp lại khi cần.

## Kết quả test

Ngày 2026-12-30. Auto: `npm run build` (gồm `vue-tsc -b`) pass; `npx vitest run` 323 pass / 31 file (mới: `basemapThumbnails.spec` gồm kiểm tra kích thước 5 ảnh ≤ 20 KB và tổng ≤ 100 KB; `basemapMessages.spec` cập nhật theo câu mới).

**Ảnh xem trước (TC-FE20-09):** chụp một lần bằng trang MapLibre tạm + `playwright-core` (thư mục tạm ngoài repo, đã xoá): viewport 576 × 360, tâm `[105.85, 21.03]`, zoom 11, không overlay, hạ xuống 192 × 120 bằng canvas và nén webp (`toBlob`, quality 0,8). Kích thước: positron 4.896 B, liberty 7.570 B, bright 7.220 B, dark 2.986 B, osm 8.346 B (tổng 31 KB). Nguồn ghi trong `basemapThumbnails.ts`: © OpenStreetMap contributors, OpenMapTiles, OpenFreeMap. Style Liberty/Bright báo vài cảnh báo filter và thiếu ảnh `wood-pattern` ở bản MapLibre 6.23; không ảnh hưởng ảnh chụp.

Chrome thật (`playwright-core`, backend + Vite cổng 18000/15173): 49 kiểm tra, 0 fail, không lỗi console.

| TC | Kết quả |
|---|---|
| TC-FE20-01, 02 | Pass (Vitest) |
| TC-FE20-03 | Pass: thứ tự Vector (Positron, Liberty, Bright, Dark) → Raster (OpenStreetMap) → Không nền; mỗi nhóm `role=group` có tên; 5 ảnh tải được, "Không nền" dùng icon; chọn bằng chuột đổi nền (đã thấy request style của từng nền) và popover vẫn mở. Build có `VITE_BASEMAP_STYLE_URL` (chạy Vite với biến môi trường): "Nền cấu hình" đứng đầu nhóm Vector, dùng icon, được chọn mặc định |
| TC-FE20-04 (K1) | Pass: Enter mở, focus vào radio đang chọn, ArrowRight ×10 nhanh → radio cuối = nền đã lưu (`osm`), không lỗi console |
| TC-FE20-05 (K5) | Pass: chặn `tiles.openfreemap.org`, chọn Bright → radio "Không nền", banner `Không tải được basemap "Bright". Đang hiển thị không nền.`; gỡ chặn, chọn OSM → banner tắt |
| TC-FE20-06 (K6) | Pass: chặn `tile.openstreetmap.org`, chọn OSM → radio vẫn OSM, banner `Không tải được basemap "OpenStreetMap". Kiểm tra kết nối mạng.` |
| TC-FE20-07 | Pass: Enter mở / Esc đóng, focus về nút, `aria-expanded` đúng; click ra map đóng; nút bật tắt; nút đóng (X) trả focus về nút; "Đổi basemap" ở tab Layer mở popover và focus vào radio đang chọn, bấm lần nữa khi đang mở thì vẫn mở. Lỗi tìm thấy: Esc không đóng khi focus đang ở nút "Đổi basemap" (nằm ngoài popover) → chuyển lắng nghe Esc lên `document` |
| TC-FE20-08 | Pass: 1920 × 1080, 1366 × 768, 1024 × 768 × 2 theme: popover nằm trong viewport (320 × 630), khi đóng nút không che nút zoom. Chưa chụp 768 × 1024 |
| Loading | Pass: spinner trên ô đang chọn và dòng `role=status` "Đang tải basemap…" (luôn có trong DOM), hết thì xoá |

Quyết định nhỏ: click ra ngoài đóng popover nhưng KHÔNG kéo focus về nút (focus ở nơi người dùng vừa click); Esc và nút đóng thì trả focus về nút. Spec §7.5 viết chung "Esc hoặc click ra ngoài → đóng, focus về nút"; nếu muốn đúng từng chữ thì đổi một dòng.

Thay đổi: bỏ `<select id="basemap-select">` và slot trong `LayerPanel`; dòng "Basemap: …" phát `change-basemap`, `MapView` giữ `basemapOpen`. Câu chữ theo spec §8 ("Basemap", "Đang tải basemap…", banner `Không tải được basemap "{name}"…`).

Selector cho INT-04: nút `#mv-basemap-button` (tên "Basemap", `aria-haspopup=dialog`, `aria-expanded`), `getByRole('dialog', { name: 'Chọn basemap' })`, radio `name=basemap` (nhãn là tên nền), nút "Đóng chọn basemap", nút "Đổi basemap" ở tab Layer.

Chưa kiểm tra: màn hình 768 × 1024. Dọn dẹp: dừng `fe20-backend` và Vite, xoá thư mục tạm.
