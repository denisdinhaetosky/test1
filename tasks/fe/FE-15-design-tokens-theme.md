# FE-15: Design tokens hai theme, font và cơ chế đổi theme (CR-06)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 60m |
| Phụ thuộc | SH-03 (dependency; giá trị token theo mockup) |
| Spec | `map-viewer-redesign-spec.md` §3 #4, #5, #13, §5, §7.2, §10 |

## Mô tả

As a map user, I want the Map Viewer to use one consistent set of colours and type in a dark or light theme that it remembers, so that the interface looks coherent and suits my preference.

Bối cảnh: `style.css` hiện chỉ có `@import "tailwindcss"`. Task này đặt nền móng (token, font, theme); các component chưa dùng token đầy đủ cho tới FE-16..FE-20.

## Phạm vi

**Làm:**
1. `frontend/src/style.css`: CSS variables `--mv-*` cho 2 theme dưới `.mv-root[data-theme="dark"|"light"]`; `@theme inline` ánh xạ sang utility Tailwind (màu, bo góc, đổ bóng, font); `color-scheme` theo theme; `prefers-reduced-motion`. Giá trị theo mockup đã duyệt (SH-03).
2. Module thuần `frontend/src/lib/theme.ts`: `Theme = 'dark' | 'light'`, `THEME_STORAGE_KEY = 'mapViewer.theme'`, `DEFAULT_THEME = 'dark'`, `readTheme(storage)`, `writeTheme(storage, theme)`, `nextTheme(theme)`. Storage lỗi hoặc giá trị lạ → mặc định, không ném lỗi.
3. Composable `frontend/src/composables/useTheme.ts`: `theme` (ref, đọc đồng bộ khi khởi tạo), `toggleTheme()` (ghi storage).
4. `MapView.vue`: phần tử gốc thêm class `mv-root`, `:data-theme="theme"`, nền/chữ theo token; import `@fontsource-variable/inter` (và subset cần) **trong MapView**, không trong `main.ts`.
5. Cập nhật spec §5.2 nếu giá trị token cuối khác bảng hiện tại.
6. Vitest cho `theme.ts`.

**Không làm:**
- Nút đổi theme trên giao diện (FE-17). Trong task này kiểm bằng cách đặt `localStorage` rồi tải lại.
- Style lại component hiện có.

## Yêu cầu kỹ thuật

- Không đặt `data-theme` hay font lên `<html>`/`<body>`: legacy phải giữ nguyên (spec §3 #13).
- Theme đọc trước lần render đầu của `MapView` (không nhấp nháy).
- Font chỉ nằm trong chunk lazy của route `/`; kiểm bằng cách xem `dist/assets` sau build: chunk legacy không tham chiếu file font Inter.

## Acceptance Criteria

- [x] AC1: `readTheme` trả `dark` khi không có giá trị, giá trị lạ, hoặc storage ném lỗi; trả đúng giá trị đã ghi.
- [x] AC2: Mở `/` lần đầu → `data-theme="dark"`; đặt `light` trong storage và tải lại → `light`; không nhấp nháy theme khác khi tải.
- [x] AC3: Trong `.mv-root` font là Inter; `/raster-viewer` vẫn font hệ thống và màu cũ (so ảnh chụp trước/sau).
- [x] AC4: Build: chunk của legacy không chứa Inter; Vitest và build pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE15-01 | Auto | AC1 | Storage giả | `readTheme` với rỗng, `'light'`, `'blue'`, storage ném lỗi | `dark`, `light`, `dark`, `dark` |
| TC-FE15-02 | Auto | AC1 | Storage giả | `writeTheme` rồi `readTheme`; `writeTheme` với storage ném lỗi | Đọc lại đúng; không ném lỗi |
| TC-FE15-03 | Auto | AC1 | — | `nextTheme('dark')`, `nextTheme('light')` | `light`, `dark` |
| TC-FE15-04 | Manual | AC2 | Dev 15173 + backend 18000 | Xoá storage, mở `/`; đặt `light`, tải lại | `data-theme` đúng; ảnh chụp ngay sau load đúng theme |
| TC-FE15-05 | Manual | AC3 | — | `getComputedStyle` font trên `/` và `/raster-viewer`; chụp `/raster-viewer` trước/sau | Inter chỉ ở `/`; legacy không đổi |
| TC-FE15-06 | Auto | AC4 | — | `npm run test`, `npm run build`, tìm tên file font trong chunk legacy | Pass; không tìm thấy |

## Ghi chú / Rủi ro

- Tailwind v4 sinh utility toàn cục; utility dùng biến `--mv-*` bên ngoài `.mv-root` sẽ không có giá trị. Chỉ dùng các utility này trong Map Viewer.

## Kết quả test

Ngày: 2026-12-30.

| Lệnh / kiểm tra | Kết quả |
|---|---|
| `npx vitest run` | Pass: 22 file, 246 test (mới: `theme.spec.ts` 5 test, TC-FE15-01..03) |
| `npx vue-tsc --noEmit` | Không lỗi |
| `npm run build` | Pass (TC-FE15-06). `dist/assets` có đúng 3 file font (latin, latin-ext, vietnamese, tổng 140 KB). CSS toàn cục (`index-*.css`) không có `@font-face` hay `woff2`; chỉ `MapView-*.css` có |
| TC-FE15-04 (Chrome thật, `playwright-core`, Vite cổng 15173, backend cổng 18000) | Không có storage → `data-theme="dark"`; `light` → `light`; `dark` → `dark`; giá trị lạ `blue` → `dark`. `MutationObserver` cài trước khi tải trang chỉ thấy đúng một giá trị theme mỗi lần (`["light"]`, `["dark"]`), không có theme khác lúc tải. `color-scheme` và biến `--mv-*` đúng bảng spec §5.2 ở cả 2 theme |
| TC-FE15-05 | `.mv-root` có `font-family: "Inter Variable", system-ui, sans-serif` và font Inter đã tải; `html`/`body` vẫn font hệ thống, không có `data-theme`, không có biến `--mv-*`. Ảnh chụp `/raster-viewer` trước (stash) và sau FE-15 **giống từng byte** (cùng SHA-256) |

Ghi chú:
- Font khai báo trong `frontend/src/styles/inter.css` (3 subset, copy luật `unicode-range` từ `@fontsource-variable/inter/wght.css`) thay vì import `wght.css`, vì `wght.css` kéo cả 8 subset (kể cả Cyrillic, Greek). File này chỉ được import trong `MapView.vue`.
- Giá trị token giữ nguyên bảng spec §5.2 đã chốt ở SH-03; không cần sửa spec.
- Khác task: `MapView.vue` chưa đặt nền/màu chữ theo token trên phần tử gốc. Giao diện hiện tại (sidebar nền trắng, chữ `gray-*`) chưa dùng token, nên đặt `color` theo theme tối lúc này sẽ làm chữ khó đọc cho tới FE-17. Phần nền/chữ theo token làm ở FE-17 khi panel được style lại.
- `--font-sans` của Tailwind không bị đổi; font Map Viewer dùng token mới `--font-mv` (utility `font-mv`).
