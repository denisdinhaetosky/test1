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

- [ ] AC1: `readTheme` trả `dark` khi không có giá trị, giá trị lạ, hoặc storage ném lỗi; trả đúng giá trị đã ghi.
- [ ] AC2: Mở `/` lần đầu → `data-theme="dark"`; đặt `light` trong storage và tải lại → `light`; không nhấp nháy theme khác khi tải.
- [ ] AC3: Trong `.mv-root` font là Inter; `/raster-viewer` vẫn font hệ thống và màu cũ (so ảnh chụp trước/sau).
- [ ] AC4: Build: chunk của legacy không chứa Inter; Vitest và build pass.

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

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
