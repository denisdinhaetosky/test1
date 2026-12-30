# Map Viewer — Đặc tả thiết kế lại giao diện (CR-06)

**Ngày:** 29/12/2026  
**Bối cảnh:** nhận phản hồi "design quá xấu" cho Map Viewer (route `/`). Bản phân tích ngày 29/12/2026 chỉ ra nguyên nhân chính: chưa có design system (chỉ `@import "tailwindcss"`, màu/font mặc định), sidebar một cột dài không có thứ bậc, thanh cuộn lồng nhau, control dạng form (nút chữ có viền, checkbox, `<input type=file>` và `<select>` gốc), thông báo dễ bị bỏ qua, trộn ngôn ngữ.  
**Phạm vi:** chỉ frontend của Map Viewer. Không đổi backend, API, storage, logic trong `frontend/src/lib/` (trừ câu chữ và module mới nêu dưới đây). Raster Viewer cũ (`/raster-viewer`) giữ nguyên giao diện.  
**Liên quan:** CR-07 ([`raster-style-control-spec.md`](raster-style-control-spec.md)) làm song song: thêm khối Style vào dòng raster mở rộng (§7.3), thêm `UiSelect` (§6), dùng chung mockup (SH-03) và nghiệm thu (INT-04). Thay đổi backend/API của CR-07 không thuộc CR-06.

Tài liệu này bổ sung [`map-viewer-upgrade-spec.md`](map-viewer-upgrade-spec.md). Mọi hành vi của CR-04 và CR-05 (layer, upload hai giai đoạn, đổi basemap, ghi nhớ, tự chuyển "Không nền", attribution đầy đủ) phải giữ nguyên; CR-06 chỉ đổi cách trình bày và cách thao tác.

## 1. Mục tiêu

1. Bản đồ là trung tâm: map chiếm toàn màn hình, control nằm trên các panel nổi.
2. Giao diện nhất quán nhờ design tokens và bộ component dùng chung.
3. Hai theme sáng/tối, người dùng đổi qua lại được; mặc định **tối**; nhớ lựa chọn.
4. Thao tác gọn: layer một dòng với icon, upload bằng nút hoặc kéo-thả vào map, chọn basemap bằng ảnh xem trước, thông báo dạng toast.
5. Không giảm khả năng truy cập hiện có (nhãn, bàn phím, focus, live region).

## 2. Phạm vi

**Làm:**
- Design tokens 2 theme, font Inter, icon Lucide.
- Bộ component `frontend/src/components/ui/`: Button, IconButton, Panel, Tabs, Menu, Toast, Slider, Badge.
- Bố cục mới của `MapView`: panel nổi bên trái (tab **Layer** / **Dataset**), nút basemap nổi góc phải trên, vùng toast, lớp phủ kéo-thả.
- Thiết kế lại Layer list, Dataset list, Upload, Basemap picker; style lại control của MapLibre và banner lỗi basemap.
- Thống nhất câu chữ (mục 8).
- HTML mockup để duyệt trước khi code (SH-03).

**Không làm:**
- Raster Viewer cũ (giao diện, font, màu).
- Mobile dưới 768 px (không tối ưu, chỉ cần không vỡ chức năng).
- Kéo-thả để đổi thứ tự layer; upload nhiều file một lần; tìm kiếm/lọc dataset; xoá dataset.
- Đổi basemap theo theme; đổi bảng màu vector theo theme hoặc nền.
- Branding (logo, màu thương hiệu). Tên sản phẩm giữ "Map Viewer".
- Thêm thư viện UI component, Pinia, Storybook, `@vue/test-utils`, Playwright/E2E vào repo.

## 3. Quyết định đã chốt (29/12/2026)

| # | Chủ đề | Quyết định |
|---|---|---|
| 1 | Hướng thiết kế | Phương án B: map-first, panel nổi |
| 2 | Phạm vi | Chỉ Map Viewer. Legacy giữ nguyên, kể cả font và màu |
| 3 | Branding | Không. Tên "Map Viewer" |
| 4 | Theme | Sáng/tối đổi qua lại; mặc định **tối** cho lần mở đầu; ghi nhớ trong `localStorage`. Không theo cài đặt hệ điều hành |
| 5 | Theme và basemap | Độc lập. Logic basemap mặc định của CR-05 không đổi |
| 6 | Dependency | Được thêm `@lucide/vue` (icon; thay `lucide-vue-next` vì gói này đã deprecated, quyết định 29/12/2026) và `@fontsource-variable/inter` (font, tự host trong bundle) |
| 7 | Ngôn ngữ | Tiếng Việt, giữ thuật ngữ GIS tiếng Anh (Layer, Dataset, Basemap, Upload, Zoom, Opacity), dùng thống nhất |
| 8 | Ảnh xem trước basemap | Ảnh tĩnh chụp một lần, commit vào repo (webp nhỏ). "Nền cấu hình" và "Không nền" dùng icon |
| 9 | Duyệt mockup | Có. HTML mockup được người dùng duyệt trước khi bắt đầu FE-16 |
| 10 | Kích thước màn hình | Desktop ≥ 1024 px là chính; 768–1023 px panel đè lên map, thu gọn được; < 768 px không tối ưu |
| 11 | Kéo-thả | 1 file mỗi lần; thả nhiều file → báo lỗi. Đổi thứ tự layer bằng icon lên/xuống |
| 12 | Link legacy | Link nhỏ ở chân panel |
| 13 | Phạm vi token và font | Chỉ trong gốc Map Viewer; legacy không bị ảnh hưởng |

Thay thế: quyết định §17.8 #8 của CR-05 (`<select>` gốc cuối mục Layer) được thay bằng mục 7.5 dưới đây. Hành vi đổi nền (§17.3, §17.4) giữ nguyên.

## 4. Bố cục

### 4.1. Desktop (≥ 1024 px)

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ ┌──────────────────────┐                         [banner lỗi]  [▦ Basemap]│
│ │ Map Viewer   ☾  «    │  ← header: tên, đổi theme, thu gọn       [ + ]  │
│ │ [Layer 3] [Dataset]  │  ← tabs                                  [ − ]  │
│ │──────────────────────│                                                 │
│ │ 👁 ■ roads.geojson ▲▼⋯│                                                 │
│ │ 👁 ▦ dem_3857.tif  ▲▼⋯│                 MAP (toàn màn hình)             │
│ │   Opacity ━━━━○ 80%  │  ← dòng đang mở rộng                            │
│ │ ⌀ ▦ ortho.tif     ▲▼⋯│  ← layer đang ẩn (mờ)                           │
│ │ ─ Basemap: Positron ⇄│  ← dòng cố định cuối, mở picker                 │
│ │                      │                                                 │
│ │──────────────────────│           ┌─────────────────────────┐           │
│ │ Raster Viewer (legacy)│           │ ⬆ big.tif  ━━━━━  42%  ✕│ ← toast   │
│ └──────────────────────┘           └─────────────────────────┘  thước ┃ ©│
└──────────────────────────────────────────────────────────────────────────┘
```

- Panel: cách mép 12 px, rộng 360 px, cao tối đa bằng viewport trừ lề. **Chỉ phần nội dung tab cuộn**; header, tabs, footer cố định. Không có thanh cuộn lồng nhau.
- Thu gọn: panel ẩn, còn nút nổi "Mở panel" ở góc trái trên (focus chuyển sang nút này). Mở lại thì focus về nút thu gọn. Trạng thái thu gọn không ghi nhớ (mỗi lần mở trang panel mở).
- Góc phải trên: nút Basemap, dưới đó là nút zoom của MapLibre. Góc phải dưới: thước tỉ lệ và attribution (không thu gọn, như CR-05).
- Toast: giữa phía dưới vùng map **bên phải panel** (viewport khi panel thu gọn), trên attribution, rộng tối đa 420 px, xếp chồng (mới nhất ở dưới cùng).
- Banner lỗi basemap: căn giữa vùng map **bên phải panel** khi panel mở, không che panel hay nút Basemap.

### 4.2. Màn hình 768–1023 px

- Panel rộng 320 px, đè lên map (map vẫn toàn màn hình phía sau). Mặc định mở, thu gọn được như desktop.
- Toast và banner căn giữa vùng map bên phải panel như 4.1 (mockup SH-03 cho thấy căn giữa viewport làm toast 420 px đè lên thân panel); không che panel hay nút Basemap. Banner rộng tối đa 340 px ở khung này.

### 4.3. Dưới 768 px

Không tối ưu. Yêu cầu tối thiểu: mọi control vẫn dùng được (panel rộng 100% trừ lề, thu gọn được để xem map).

## 5. Design tokens

### 5.1. Cách khai báo

- CSS variables tiền tố `--mv-` khai báo trong `style.css` dưới selector `.mv-root[data-theme="dark"]` và `.mv-root[data-theme="light"]`.
- Tailwind v4 `@theme inline` ánh xạ sang utility (ví dụ `--color-surface: var(--mv-surface)` → `bg-surface`). Utility được sinh toàn cục nhưng biến chỉ có giá trị bên trong `.mv-root`, nên legacy không bị ảnh hưởng.
- `.mv-root` là phần tử gốc của `MapView`. Đặt thêm `color-scheme: dark | light` để thanh cuộn và control gốc khớp theme.
- Font: import `@fontsource-variable/inter` trong `MapView` (chunk lazy của route `/`), `font-family` chỉ đặt trên `.mv-root`. Bộ ký tự `latin` + `latin-ext` + `vietnamese`.

### 5.2. Màu theo vai trò

Giá trị chốt ở SH-03 (29/12/2026, mockup đã duyệt), đã đo tương phản trên nền map trắng, đen và xám với cả `surface` lẫn `surface-raised`: chữ ≥ 4.5:1, viền control và focus ring ≥ 3:1. FE-15 kiểm tra lại nếu đổi `surface`.

| Token | Dùng cho | Dark | Light |
|---|---|---|---|
| `surface` | Nền panel, popover, toast | `rgb(15 23 42 / 0.92)` (slate-900) | `rgb(255 255 255 / 0.94)` |
| `surface-raised` | Dòng hover, ô nhập, tab đang chọn (lớp phủ trong suốt lên `surface`, vì màu đặc gần trùng `surface` khi map nền sáng) | `rgb(255 255 255 / 0.07)` | `rgb(15 23 42 / 0.06)` |
| `surface-raised-strong` | Hover trên nền đã raised, ô được chọn | `rgb(255 255 255 / 0.12)` | `rgb(15 23 42 / 0.11)` |
| `border` | Viền panel, phân cách | `#334155` (slate-700) | `#e2e8f0` (slate-200) |
| `border-strong` | Viền control (slider track, ô chọn) | `#8696ad` | `#64748b` (slate-500) |
| `text` | Chữ chính | `#e2e8f0` (slate-200) | `#0f172a` (slate-900) |
| `text-muted` | Chữ phụ, ghi chú | `#a9b6c9` (chỉnh ở INT-04 từ slate-400 `#94a3b8`, vì chỉ 3,85:1 trên ô raised-strong khi map nền trắng) | `#475569` (slate-600) |
| `accent` | Focus ring, tab chọn, trạng thái chọn | `#22d3ee` (cyan-400) | `#155e75` (cyan-800) |
| `accent-solid` / `on-accent` | Nút primary | `#06b6d4` / `#020617` | `#0e7490` / `#ffffff` |
| `danger` | Lỗi | `#fca5a5` (red-300) | `#b91c1c` (red-700) |
| `warning` | Cảnh báo (raster không lên map được) | `#fbbf24` (amber-400) | `#92400e` (amber-800) |
| `success` | Thành công | `#34d399` (emerald-400) | `#065f46` (emerald-800) |

Yêu cầu tương phản (WCAG 2.2 AA), đo trên nền `surface` đã trộn với nền map sáng nhất và tối nhất có thể gặp:
- Chữ thường ≥ 4.5:1; chữ ≥ 18.66 px đậm hoặc ≥ 24 px ≥ 3:1.
- Viền control cần để nhận biết (slider, ô chọn, focus ring) ≥ 3:1.

### 5.3. Các token khác

| Nhóm | Giá trị |
|---|---|
| Font | `Inter Variable`, fallback `system-ui, sans-serif`; số dùng `tabular-nums` |
| Cỡ chữ | 12 (ghi chú), 13 (dòng phụ), 14 (mặc định), 16 (tiêu đề panel) px |
| Khoảng cách | Lưới 4 px |
| Bo góc | 6 px (control), 10 px (dòng, ô ảnh), 14 px (panel, popover, toast) |
| Đổ bóng | 1 mức cho panel/popover/toast, đủ tách khỏi map ở cả 2 theme |
| Hiệu ứng nền | `backdrop-filter: blur(12px)` trên `surface`; không hỗ trợ thì dùng nền đặc (alpha 1) |
| Chuyển động | 150–200 ms; tắt khi `prefers-reduced-motion: reduce` |
| Focus | Ring 2 px màu `accent`, offset 2 px, chỉ `:focus-visible` |
| Lớp (z-index) | map < banner < panel, nút nổi < popover, menu < lớp phủ kéo-thả < toast |

## 6. Bộ component dùng chung

Thư mục `frontend/src/components/ui/`, tiền tố `Ui`. Không dùng thư viện UI. Icon import từng cái từ `@lucide/vue` (tree-shake). Logic có thể tách ra (điều hướng phím, hàng đợi toast) đặt trong `frontend/src/lib/` để test bằng Vitest.

| Component | Biến thể / trạng thái | Yêu cầu truy cập |
|---|---|---|
| `UiButton` | `primary`, `secondary`, `ghost`, `danger`; `sm`/`md`; disabled; `aria-disabled` | `<button type="button">` gốc |
| `UiIconButton` | như trên + `pressed` (toggle) | `label` bắt buộc → `aria-label`; tooltip hiện khi hover và focus; toggle dùng `aria-pressed` |
| `UiPanel` | — | Vùng có `aria-label` do nơi dùng truyền vào |
| `UiTabs` | tab có badge số | Mẫu WAI-ARIA Tabs: `tablist`/`tab`/`tabpanel`, roving `tabindex`, ←/→, Home/End, kích hoạt tự động |
| `UiMenu` | nút mở + danh sách mục | Mẫu Menu Button: Enter/Space/↓ mở và focus mục đầu, ↑/↓ di chuyển, Esc đóng và trả focus về nút, click ra ngoài thì đóng |
| `UiToast` + vùng toast | `info`, `success`, `warning`, `error`, `progress` | Vùng `aria-live="polite"` luôn có trong DOM; lỗi dùng `role="alert"`; thông tin/thành công tự tắt sau 5 s (dừng đếm khi hover hoặc focus); lỗi, cảnh báo và tiến độ không tự tắt, có nút đóng (trừ tiến độ) |
| `UiSlider` | — | `<input type="range">` gốc được style lại (giữ hành vi phím và nhãn gốc) |
| `UiBadge` | `neutral`, `accent`, `warning`, `danger` | Chữ, không chỉ dựa vào màu |
| `UiSelect` (CR-07) | disabled | `<select>` gốc được style lại (giữ hành vi phím và nhãn gốc) |

## 7. Chi tiết từng khu vực

### 7.1. Header và footer của panel

- Header: tiêu đề "Map Viewer"; `UiIconButton` đổi theme (icon mặt trời/mặt trăng, nhãn "Chuyển sang theme sáng" / "Chuyển sang theme tối"); `UiIconButton` thu gọn ("Thu gọn panel").
- Footer: link chữ nhỏ "Raster Viewer (legacy)" tới route `gallery`. Không có link nào khác sang legacy (giữ quyết định của FE-11).

### 7.2. Theme

- Module thuần `frontend/src/lib/theme.ts`: `THEME_STORAGE_KEY = 'mapViewer.theme'`, giá trị `'dark' | 'light'`, mặc định `'dark'`; giá trị lạ hoặc `localStorage` bị chặn → mặc định, không lỗi. Đọc/ghi qua storage truyền vào (dễ test), giống `basemaps.ts`.
- Theme đọc đồng bộ trước khi render `MapView`, nên không nhấp nháy theme khác.
- Đổi theme không đổi basemap, không vẽ lại overlay, không mất trạng thái panel.

### 7.3. Tab Layer

- Nhãn tab "Layer" kèm badge số layer.
- Mỗi layer một dòng: `[mắt] [ô màu vector | icon raster] [tên + loại] [▲] [▼] [⋯]`.
  - Mắt: `UiIconButton` toggle, nhãn "Hiện layer {tên}", `aria-pressed` theo trạng thái hiện. Layer ẩn: tên mờ, icon mắt gạch.
  - Tên là nút mở rộng (`aria-expanded`): phần mở rộng có `UiSlider` Opacity ("Opacity của {tên}", bước 5, hiện %) và loại layer. Nhiều dòng có thể mở cùng lúc. Với raster, dưới Opacity có khối Style của CR-07 (spec CR-07 §8.2, task FE-22).
  - ▲/▼: `UiIconButton` với nhãn hiện có "Đưa layer {tên} lên trên/xuống dưới"; disabled ở đầu/cuối; giữ cách trả focus của FE-11.
  - ⋯: `UiMenu` gồm "Zoom tới layer" và "Gỡ khỏi bản đồ" (nhãn đầy đủ "Zoom tới layer {tên}", "Gỡ layer {tên} khỏi bản đồ"). Gỡ xong focus như FE-11 (layer kế tiếp, hoặc tiêu đề danh sách).
  - Lỗi của layer: icon + chữ màu `danger` dưới tên.
- Dòng cố định cuối danh sách: "Basemap: {tên nền}" (không di chuyển được), có nút "Đổi basemap" mở picker ở 7.5. Thay cho dòng chữ "Bản đồ nền luôn ở dưới cùng".
- Trống: icon + "Chưa có layer. Thêm dataset từ tab Dataset." + `UiButton` "Mở tab Dataset" (chuyển tab và focus vào tab Dataset). Sửa lỗi câu "ở trên" hiện tại.

### 7.4. Tab Dataset và Upload

- Đầu tab: `UiButton` primary "Upload GeoTIFF / GeoJSON" mở `<input type="file">` ẩn (input vẫn có nhãn để trình đọc màn hình và script tìm được); ghi chú `MAP_UPLOAD_NOTE`; dòng "hoặc kéo-thả file vào bản đồ".
- Danh sách: mỗi dataset một dòng `[badge Raster/Vector] [tên] [thông tin] [nút]`.
  - Nút thêm: `UiIconButton` "+" với nhãn hiện có "Thêm {tên} vào bản đồ".
  - Đã thêm: icon dấu tích, `aria-disabled`, nhãn "{tên}: đã thêm vào bản đồ" (giữ hành vi focus của FE-11).
  - Không lên map được: nút disabled, lý do (`mapReasonMessage`) màu `warning` dưới tên.
- Trạng thái: đang tải → 3 dòng skeleton + `role="status"` "Đang tải…"; lỗi → thông báo + "Thử lại"; trống → "Chưa có dataset." + nút Upload.
- Kéo-thả:
  - Kéo file vào cửa sổ → lớp phủ toàn map "Thả file để upload" (viền nét đứt màu `accent`). Kéo nội dung không phải file thì không hiện.
  - Thả 1 file → cùng luồng với chọn file (`checkFileBeforeUpload`, `uploadRasterWithProgress`/`uploadVectorWithProgress`).
  - Thả nhiều file → toast lỗi "Chỉ upload được 1 file mỗi lần." và không upload file nào.
  - Thả khi đang có upload → toast lỗi "Đang có upload khác. Hãy chờ xong hoặc hủy trước." Không upload.
  - Rời cửa sổ hoặc Esc → ẩn lớp phủ.
- Tiến độ: toast `progress` gồm tên file, thanh tiến độ hai giai đoạn (giữ `role="progressbar"`, nhãn "Tiến độ upload", `aria-valuenow` khi gửi, `aria-valuetext` "Đang xử lý trên máy chủ" khi xử lý), nút "Hủy". Bắt đầu upload bằng nút thì focus chuyển sang "Hủy" (như FE-09); bắt đầu bằng kéo-thả thì không cướp focus. Kết thúc: focus về nút Upload nếu đang ở "Hủy" hoặc `body`.
- Kết quả: thành công → toast `success` "Đã upload và thêm vào bản đồ."; raster không lên map được → toast `warning` với lý do; lỗi → toast `error` (câu từ `uploadErrorMessage`); hủy → toast `info` (câu hiện có của FE-09). Toast thay cho dòng `uploadNotice` hiện tại.
- Tab Dataset vẫn làm mới danh sách sau upload/hủy như hiện tại.

### 7.5. Basemap picker

- Nút nổi góc phải trên: icon layers + chữ "Basemap" + ảnh nhỏ của nền hiện tại; `aria-haspopup="dialog"`, `aria-expanded`.
- Bấm → popover (`role="dialog"`, `aria-label="Chọn basemap"`): nhóm "Vector", "Raster", rồi "Không nền" (và "Nền cấu hình" nếu có, đúng thứ tự `groupForPicker`). Mỗi lựa chọn là ô ảnh 2 cột + tên.
- Mỗi nhóm là `<input type="radio">` gốc chung `name` được style thành ô ảnh: mũi tên đổi lựa chọn và **đổi nền ngay** (giống `<select>` của CR-05, bộ điều khiển chỉ giữ lần cuối). Focus vào nền đang chọn khi mở. Esc hoặc click ra ngoài → đóng, focus về nút.
- Đang tải: spinner trên ô đang chọn và dòng `role="status"` luôn có trong DOM (câu `BASEMAP_LOADING_MESSAGE`).
- Ảnh: `frontend/src/assets/basemaps/{id}.webp`, 192 × 120 px, ≤ 20 KB mỗi ảnh, chụp một lần ở cùng khung nhìn (ghi trong FE-20). Map id → ảnh trong module riêng `basemapThumbnails.ts`; `basemaps.ts` (danh mục, kiểm tra hợp lệ) không đổi. Id không có ảnh → icon chung.
- Dòng "Basemap: …" ở tab Layer mở cùng popover này.

### 7.6. Control của MapLibre và banner

- Nút zoom (`NavigationControl`, không compass), thước tỉ lệ, attribution: style lại theo token (nền `surface`, viền `border`, bo góc, icon và chữ đủ tương phản). Selector CSS giới hạn trong `.mv-root`.
- Attribution luôn hiện đầy đủ, đọc được ở cả 2 theme (chính sách tile OSM, CR-05).
- Banner lỗi basemap: thẻ `role="alert"` màu `danger`, icon cảnh báo, câu giữ theo `basemapErrorMessage` (sau khi đổi thuật ngữ ở mục 8), vị trí theo 4.1/4.2.

### 7.7. Trạng thái cần có

| Khu vực | Đang tải | Trống | Lỗi | Thành công |
|---|---|---|---|---|
| Tab Layer | — | 7.3 | Lỗi từng layer | Danh sách |
| Tab Dataset | Skeleton + status | 7.4 | Thông báo + Thử lại | Danh sách |
| Upload | Toast tiến độ | — | Toast lỗi | Toast thành công/cảnh báo |
| Basemap | Spinner + status | — | Banner | Ô được chọn |
| Kéo-thả | — | — | Toast lỗi (nhiều file, đang bận, file sai) | Upload bắt đầu |

## 8. Câu chữ và thuật ngữ

Giữ tiếng Anh: Layer, Dataset, Basemap, Upload, Zoom, Opacity, Raster, Vector. Phần còn lại tiếng Việt.

| Hiện tại | Mới |
|---|---|
| Nhãn "Bản đồ nền" (picker) | "Basemap" |
| "Đang tải bản đồ nền…" | "Đang tải basemap…" |
| Banner `Không tải được bản đồ nền "{name}"…` | `Không tải được basemap "{name}"…` (phần sau giữ nguyên) |
| "Độ đục" | "Opacity" |
| Checkbox "Hiện" | Icon mắt, nhãn "Hiện layer {tên}" |
| "Dataset đã lưu" | Tab "Dataset" |
| "Tải GeoTIFF hoặc GeoJSON" | Nút "Upload GeoTIFF / GeoJSON" (input ẩn giữ nhãn này) |
| "Đã tải lên và thêm vào bản đồ." | "Đã upload và thêm vào bản đồ." |
| "Tiến độ tải lên" | "Tiến độ upload" |
| Link "Raster Viewer (cũ)" | "Raster Viewer (legacy)" ở chân panel |

Tên nền trong danh mục (`Positron (sáng)`, `Không nền`, …) **không đổi** trong CR-06 để giữ test và dữ liệu đã lưu của CR-05. Câu trong các module `*Messages.ts` đổi thì cập nhật Vitest tương ứng. Câu khác giữ nguyên trừ khi mockup đã duyệt đổi.

## 9. Truy cập và bàn phím

- Thứ tự Tab: header panel → tabs → nội dung tab → footer → map → nút Basemap → nút zoom → attribution.
- Mọi nút chỉ có icon có `aria-label` và tooltip. Không truyền đạt thông tin chỉ bằng màu.
- Giữ tên truy cập của control còn tồn tại (bảng ở mục 8 và 7.3–7.5). Control đổi loại (checkbox → toggle button, `<select>` → radio) thì INT-04 cập nhật script kiểm tra.
- Live region: toast, trạng thái tải basemap, trạng thái danh sách dataset luôn có trong DOM trước khi có chữ.
- Không có bẫy focus ngoài popover/menu đang mở; popover không phải modal (không khoá phần còn lại).

## 10. Không đổi

- Backend, API contract, storage, Docker, cách serve bản build.
- Logic: `layerStack`, `layerSync`, `useLayers`, `basemapSwitcher`, `basemaps` (danh mục), `uploadRequest`, `uploadProgress`, `datasets`, `mapReasonMessages` (trừ câu ở mục 8).
- Giới hạn upload, hành vi Hủy, đổi basemap giữ overlay và camera, tự chuyển "Không nền", ghi nhớ basemap, attribution đầy đủ.
- Route và giao diện legacy. Bundle của route legacy không chứa font Inter, Lucide hay MapLibre.

## 11. Rủi ro và cách giảm

| Rủi ro | Cách giảm |
|---|---|
| `backdrop-filter` trên map WebGL làm giật khi pan | Đo khi pan có panel mở (INT-04); chậm rõ thì tắt blur, dùng nền đặc |
| Style đè CSS của MapLibre vỡ khi nâng cấp | Selector giới hạn trong `.mv-root`, chỉ đè class công khai (`.maplibregl-ctrl-*`) |
| Đổi control làm script kiểm tra cũ hỏng | Giữ tên truy cập; INT-04 cập nhật script và chạy lại K1–K11, §13 |
| Kéo-thả xung đột với thao tác kéo map | Chỉ phản ứng khi `dataTransfer.types` có `Files` |
| Bundle tăng | Icon import từng cái; font tự host theo `unicode-range`; INT-04 so kích thước chunk trước/sau |
| Toast hoặc panel che attribution/thước | Kiểm ảnh chụp ở 1024 × 768, 1366 × 768, 1920 × 1080 |

**Rollback:** chỉ đổi frontend; revert các commit CR-06 là về giao diện cũ. Không có thay đổi dữ liệu. Key `localStorage` mới (`mapViewer.theme`) vô hại khi revert.

## 12. Tiêu chí nghiệm thu CR-06

- [ ] 1. Mockup được người dùng duyệt; giao diện thực tế khớp mockup (khác biệt có ghi lý do).
- [ ] 2. Map toàn màn hình; panel nổi có tab Layer/Dataset, thu gọn/mở lại được, chỉ một vùng cuộn.
- [ ] 3. Đổi theme sáng/tối; mặc định tối; nhớ sau khi tải lại; giá trị lạ hoặc storage bị chặn → tối; basemap và overlay không đổi khi đổi theme.
- [ ] 4. Legacy không đổi giao diện; bundle legacy không có Inter/Lucide/MapLibre.
- [ ] 5. Layer: ẩn/hiện, opacity, lên/xuống, zoom tới, gỡ hoạt động như CR-04; focus sau khi di chuyển/gỡ như FE-11; dòng Basemap cố định cuối.
- [ ] 6. Dataset: thêm, đã thêm, không lên map được (có lý do), đang tải, lỗi + thử lại, trống.
- [ ] 7. Upload bằng nút và kéo-thả; tiến độ hai giai đoạn + Hủy trong toast; nhiều file / đang bận / file sai → toast lỗi, không upload.
- [ ] 8. Basemap picker có ảnh xem trước, dùng được bằng chuột và bàn phím; mọi hành vi CR-05 (K1–K11, §17.7) vẫn đạt.
- [ ] 9. Tương phản đạt mục 5.2 ở cả 2 theme; focus thấy rõ; mọi nút icon có nhãn; dùng được hoàn toàn bằng bàn phím.
- [ ] 10. Không control nào bị che ở 1024 × 768, 1366 × 768, 1920 × 1080; 768 × 1024 dùng được.
- [ ] 11. Nghiệm thu Map Viewer §13 và MVP §10 vẫn đạt; Vitest, build, pytest pass.
- [ ] 12. README cập nhật (giao diện, theme, kéo-thả, giới hạn đã biết).
