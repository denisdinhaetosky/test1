# SH-03: Dependency và HTML mockup để duyệt thiết kế (CR-06, CR-07)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Setup |
| Ước lượng | 105m (CR-06 90m + CR-07 15m) |
| Phụ thuộc | — |
| Spec | `map-viewer-redesign-spec.md` §3, §4, §5, §7, §8; `raster-style-control-spec.md` §4.3, §8.2, §8.3 |

## Mô tả

As the project owner, I want to see and approve the new Map Viewer look in both themes before any production code changes, so that we do not rebuild the UI twice after another "design too ugly" round.

Bối cảnh: phản hồi về giao diện là phản hồi về hình thức, nên duyệt trên trình duyệt trước khi code (spec §3 #9). Task này cũng thêm hai dependency đã duyệt để các task sau dùng ngay.

## Phạm vi

**Làm:**
1. Thêm `@lucide/vue` (thay `lucide-vue-next` đã deprecated, quyết định 29/12/2026) vào `dependencies` và `@fontsource-variable/inter` vào `dependencies` bằng **npm** (lockfile là `package-lock.json`). Ghi phiên bản đã cài vào mục "Kết quả test".
2. Kiểm tra `npm ci`, `npm run test`, `npm run build` vẫn pass sau khi thêm (chưa import ở đâu).
3. HTML mockup tự chứa `docs/design/map-viewer-mockup.html`:
   - CSS và JS inline, **không** tải gì từ CDN hay mạng ngoài (mở offline được). Font: `Inter` nếu máy có, fallback `system-ui`.
   - Nền map: ảnh chụp Map Viewer hiện tại (Positron và Dark) lưu cạnh mockup (`docs/design/mockup-bg-light.webp`, `mockup-bg-dark.webp`, mỗi file ≤ 150 KB).
   - Nút chuyển theme và các nút chuyển trạng thái để xem từng màn sau:
     a. Tab Layer có 3 layer: 1 vector, 1 raster đang mở rộng (Opacity), 1 layer ẩn, 1 layer có lỗi; dòng Basemap cố định cuối.
     b. Tab Layer trống.
     c. Tab Dataset: danh sách có đủ "Thêm", "Đã thêm", "Không lên map được" (có lý do); trạng thái đang tải (skeleton); lỗi + Thử lại; trống.
     d. Lớp phủ kéo-thả.
     e. Toast: tiến độ (đang gửi %, đang xử lý), thành công, cảnh báo, lỗi.
     f. Basemap popover mở, đang tải một nền.
     g. Banner lỗi basemap.
     h. Panel thu gọn.
     i. Menu "⋯" của một layer đang mở.
     j. (CR-07) Khối Style trong dòng raster mở rộng, 4 biến thể: RGB (R/G/B + Stretch P2–98 + histogram), Color ramp (dải xem trước), Palette (không có stretch), Palette trên file không có bảng màu (thông báo `warning`).
     k. (CR-07) Khối Style đang tải thống kê, lỗi thống kê + "Thử lại", đang cập nhật hiển thị.
   - (CR-07) Một bảng nhỏ hiện 5 color ramp đề xuất (spec CR-07 §4.3) với tên và dải màu để người dùng duyệt danh sách.
   - Hai khung kích thước để xem: 1366 × 768 và 1024 × 768 (nút đổi khung hoặc hướng dẫn resize).
4. Dùng đúng token màu spec §5.2 làm CSS variables trong mockup; nếu chỉnh giá trị để đẹp hơn hoặc đạt tương phản, ghi bảng giá trị cuối trong mục "Kết quả test" để FE-15 cập nhật spec.
5. Chụp ảnh mockup (2 theme × các màn a–k ở 1366 × 768) bằng script `playwright-core` + Chrome trong thư mục tạm ngoài repo, xem lại, rồi gửi người dùng đường dẫn file mockup để duyệt.
6. **Dừng chờ người dùng duyệt.** Ghi ý kiến và các chỉnh sửa vào mục "Kết quả test"; sửa mockup đến khi được duyệt.

**Không làm:**
- Sửa code trong `frontend/src/`.
- Mockup tương tác thật với map (chỉ ảnh nền tĩnh).
- Ảnh xem trước basemap thật (làm ở FE-20; mockup dùng ảnh cắt từ ảnh nền hoặc ô màu).

## Yêu cầu kỹ thuật

- Ảnh nền chụp từ app đang chạy theo cách đã dùng (backend Docker cổng 18000, Vite 15173, không dùng 8000/5173), dữ liệu mẫu có sẵn trong `storage/`. Xoá container/network do task tạo sau khi chụp.
- Mockup chỉ là tài liệu; không được import từ `frontend/`.
- Câu chữ trong mockup theo spec §8.

## Acceptance Criteria

- [x] AC1: Hai dependency có trong `package.json` và `package-lock.json`; test và build pass.
- [x] AC2: Mockup mở offline, không có request mạng ngoài (kiểm bằng script: chặn mọi request không phải `file://`).
- [x] AC3: Mockup có đủ màn a–k ở cả 2 theme, kèm bảng color ramp.
- [x] AC4: Token cuối được ghi lại; mọi cặp chữ/nền chính đạt tương phản spec §5.2 (đo và ghi tỷ lệ).
- [x] AC5: Người dùng đã duyệt mockup và danh sách color ramp (ghi ngày và ý kiến).

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-SH03-01 | Auto | AC1 | Sau khi cài | `npm ci`, `npm run test`, `npm run build` | Pass, không warning mới |
| TC-SH03-02 | Manual | AC2 | Script chặn mạng | Mở mockup qua `file://` | 0 request ngoài `file://`; trang hiển thị đủ |
| TC-SH03-03 | Manual | AC3 | — | Chụp 2 theme × màn a–k | Đủ ảnh, không vỡ bố cục ở 1366 và 1024 |
| TC-SH03-04 | Manual | AC4 | — | Tính tương phản các cặp token (script) | Đạt ngưỡng spec §5.2 |
| TC-SH03-05 | Manual | AC5 | Mockup gửi người dùng | Người dùng xem và phản hồi | Được duyệt |

## Ghi chú / Rủi ro

- Phản hồi của người dùng có thể đổi bố cục hoặc câu chữ: cập nhật spec trước khi làm FE-15.
- FE-15 làm được trong lúc chờ duyệt nếu chỉ khác giá trị màu; FE-16 trở đi phải chờ duyệt (spec §3 #9).
- Trong lúc chờ duyệt, làm BE-09, BE-10, FE-21 của CR-07 (không phụ thuộc giao diện). Nếu người dùng đổi danh sách ramp, cập nhật spec CR-07 §4.3 và `ramps.py`.

## Kết quả test

**Trạng thái (2026-12-29): xong. Mockup và các đề xuất đã được người dùng duyệt (AC5).**

**AC1 — dependency (TC-SH03-01):**
- Cài bằng npm (Windows, giữ `node_modules` hiện có): ban đầu `lucide-vue-next@1.0.0`, sau đó đổi sang `@lucide/vue@1.96.0` (xem dưới); `@fontsource-variable/inter@6.0.1`. `npm ls` đúng 2 gói này, không còn `lucide-vue-next`.
- `npm run test`: 20 file, 195 test pass. `npm run build`: pass, không warning mới.
- Không chạy `npm ci` (lệnh này xoá `node_modules` đang dùng); `npm install` đã cập nhật `package-lock.json` và `npm ls` khớp.
- **Đã quyết định (29/12/2026): dùng `@lucide/vue`.** Lý do: npm báo `lucide-vue-next@1.0.0` đã **deprecated**, bản thay là `@lucide/vue` (1.96.0, ISC, peer `vue >=3.0.1`, cùng bộ icon). Spec CR-06 §3 #6, `frontend/CLAUDE.md` và các task FE-16..FE-20 đang ghi `lucide-vue-next`. Đã cập nhật spec CR-06 §3 #6 và §6, `frontend/CLAUDE.md`, tasks/README §7.5, FE-16. Import dạng `import { Eye } from '@lucide/vue'` (kiểm tra export có tên; kiểm tra tree-shake khi build ở FE-16).

**AC2 — offline (TC-SH03-02):** mở qua `file://` bằng `playwright-core` + Chrome, chặn mọi request không phải `file://`: 0 request ngoài, 0 lỗi console, trên 76 lần chụp (19 màn × 2 theme × 2 khung).

**AC3 — màn a–k (TC-SH03-03):** `docs/design/map-viewer-mockup.html` có đủ a, b, c (4 trạng thái), d, e, f, g, h, i, j (4 biến thể), k (3 trạng thái) và bảng 5 color ramp. Chụp 2 theme × 1366 × 768 và 1024 × 768, đã xem lại; không vỡ bố cục. Ảnh nền: `mockup-bg-light.webp` (107 132 B), `mockup-bg-dark.webp` (106 168 B), chụp từ Map Viewer hiện tại (Positron và Dark, raster Map250k làm nền khó cho tương phản).
- Xem bằng hash: `#screen=a&theme=dark&frame=1366&bg=auto&chrome=1` (`bg`: `auto` theo theme, `light`, `dark`; thanh trên cùng đổi được tất cả).

**AC4 — token cuối và tương phản (TC-SH03-04):** đo bằng script (thư mục tạm) cho từng token trên `surface` và `surface-raised`, trộn với nền map trắng, đen và xám giữa. Đạt chữ ≥ 4.5:1, viền control và focus ring ≥ 3:1 sau khi chỉnh 6 giá trị so với spec §5.2:

| Token | Dark | Light | Thay đổi so với spec §5.2 |
|---|---|---|---|
| `surface` | `rgb(15 23 42 / 0.92)` | `rgb(255 255 255 / 0.94)` | không |
| `surface-raised` | `rgb(255 255 255 / 0.07)` | `rgb(15 23 42 / 0.06)` | **đổi từ màu đặc sang lớp phủ**: màu đặc `#1e293b` gần như trùng `surface` khi map nền sáng, nên hover và tab chọn không thấy |
| `surface-raised-strong` (mới) | `rgb(255 255 255 / 0.12)` | `rgb(15 23 42 / 0.11)` | thêm: hover trên nền đã raised, ô chọn |
| `border` | `#334155` | `#e2e8f0` | không |
| `border-strong` | `#8696ad` (spec `#64748b`: 2.44:1) | `#64748b` (spec `#94a3b8`: 2.27:1) | **đổi cả hai** |
| `text` | `#e2e8f0` | `#0f172a` | không |
| `text-muted` | `#94a3b8` | `#475569` | không |
| `accent` | `#22d3ee` | `#155e75` (spec `#0e7490`: 4.16:1 trên raised) | **đổi light** |
| `accent-solid` / `on-accent` | `#06b6d4` / `#020617` | `#0e7490` / `#ffffff` | không |
| `danger` | `#fca5a5` (spec `#f87171`: 4.21:1) | `#b91c1c` | **đổi dark** |
| `warning` | `#fbbf24` | `#92400e` (spec `#b45309`: 3.90:1) | **đổi light** |
| `success` | `#34d399` | `#065f46` (spec `#047857`: 4.26:1) | **đổi light** |

Tỷ lệ thấp nhất đo được (trên mọi nền và cả `surface-raised`): dark: text 9.44, muted 4.54, accent 6.44, danger 6.13, warning 6.97, success 6.05, border-strong 3.87, chữ trên nút primary 8.31; light: text 13.87, muted 5.89, accent 5.65, danger 5.03, warning 5.51, success 5.97, border-strong 3.70, chữ trên nút primary 5.36. Dark `text-muted` chỉ hơn ngưỡng 0.04: nếu FE-15 đổi `surface` thì đo lại. FE-15 phải cập nhật spec §5.2 theo bảng này.

**Điểm mockup đề xuất khác với spec (cần bạn xác nhận khi duyệt):**
1. Toast và banner căn giữa **vùng map bên phải panel** ở cả 1366 lẫn 1024 (spec §4.2 ghi "căn giữa viewport" cho 768–1023). Lý do: ở 1024 toast rộng 420 px đè lên thân panel (spec chỉ cấm che header).
2. Ô chọn band R/G/B trong mode RGB chỉ hiện số `1 2 3` kèm chữ cái R, G, B (chữ "Band 1" không vừa 3 ô trên một hàng). Nhãn truy cập vẫn đầy đủ ("Band đỏ của …").
3. Chân panel thêm dòng `Basemap: {tên}` kèm ảnh nhỏ (đúng spec §7.3) nhưng ảnh xem trước của 3 nền còn lại (Liberty, Bright, OSM) trong mockup là ô màu giả; ảnh thật chụp ở FE-20.
4. Tooltip nút icon trong danh sách layer sẽ bị cắt bởi vùng cuộn nếu làm bằng CSS thuần; bản thật cần đặt tooltip theo `position: fixed` hoặc teleport.
5. Dải ramp **Spectral** vẽ theo thứ tự ColorBrewer (min = đỏ, max = xanh dương). Matplotlib thường dùng chiều ngược (`Spectral_r`: min = xanh dương). Cần chọn chiều trước BE-09.

**AC5 — duyệt (TC-SH03-05):** 2026-12-29, người dùng duyệt mockup (nhận xét: khá đẹp; đã làm rõ thanh chọn màn phía trên chỉ để chuyển tình huống, khung 1366/1024 chỉ mô phỏng, map thật phủ toàn cửa sổ; Style áp dụng riêng từng raster layer) và chốt cả 6 đề xuất: (1) `@lucide/vue`, (2) bảng token đã chỉnh, (3) Spectral min = đỏ, max = xanh dương, (4) toast/banner căn giữa vùng map bên phải panel ở mọi khung, (5) ô chọn band R/G/B chỉ hiện số kèm chữ cái, (6) mockup tổng thể. Spec CR-06 §4.1, §4.2, §5.2, §3 #6 và CR-07 §4.3 đã cập nhật. Danh sách 5 color ramp đã duyệt từ trước (29/12/2026).

**Ảnh chụp để so sánh với INT-04:** lưu tạm ngoài repo (`%TEMP%\sh03-pw\shots\`, tên `{khung}-{theme}-{màn}.png`); copy sang chỗ khác nếu cần giữ sau khi dọn thư mục tạm.

**Dọn dẹp:** đã dừng backend (container `sh03-backend`, cổng 18000) và Vite (cổng 15173) do task khởi động; container `test-backend-1`, `test-frontend-1` của người dùng không bị đụng tới. Thư mục tạm `%TEMP%\sh03-pw` (playwright-core) đã xoá sau khi mockup được duyệt.
