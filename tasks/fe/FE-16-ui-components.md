# FE-16: Bộ component dùng chung (CR-06)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 135m (CR-06 120m + CR-07 `UiSelect` 15m) |
| Phụ thuộc | FE-15; mockup đã duyệt (SH-03 AC5) |
| Spec | `map-viewer-redesign-spec.md` §5.3, §6, §9; `raster-style-control-spec.md` §8.2 |

## Mô tả

As a developer of the Map Viewer, I want a small set of accessible, token-based UI components, so that every panel looks and behaves the same and new screens do not reinvent buttons, menus or messages.

Bối cảnh: mỗi component hiện tự viết class nút (ví dụ hằng `BUTTON` trong `LayerPanel.vue`). Repo không có thư viện UI và không có môi trường DOM cho Vitest (môi trường `node`, không có `@vue/test-utils`); logic tách được đặt trong module thuần để test.

## Phạm vi

**Làm:**
1. `frontend/src/components/ui/`: `UiButton.vue`, `UiIconButton.vue`, `UiPanel.vue`, `UiTabs.vue`, `UiMenu.vue`, `UiToast.vue` + `UiToastRegion.vue`, `UiSlider.vue`, `UiBadge.vue` theo spec §6; thêm `UiSelect.vue` cho CR-07 (`<select>` gốc style lại theo token, giữ hành vi phím và nhãn gốc, có trạng thái disabled).
2. Module thuần:
   - `frontend/src/lib/rovingFocus.ts`: chỉ số kế tiếp cho ←/→/↑/↓/Home/End, bỏ qua mục disabled, quay vòng (dùng cho Tabs và Menu).
   - `frontend/src/lib/toasts.ts`: hàng đợi toast (thêm, cập nhật theo id, đóng, tự tắt sau 5 s cho `info`/`success`, tạm dừng/tiếp tục đếm, giới hạn số toast hiện cùng lúc là 4: bỏ toast tự tắt cũ nhất trước). Thời gian qua tham số để test với fake timers.
3. Composable `frontend/src/composables/useToasts.ts` (provide/inject từ `MapView`, giống `layersKey`).
4. Icon: import từng icon từ `@lucide/vue`, `aria-hidden="true"` trên icon trang trí.
5. Vitest cho `rovingFocus.ts` và `toasts.ts`.
6. Cập nhật `frontend/CLAUDE.md`: tên và props chính của từng component, biến thể, cách dùng `useToasts`; bỏ các ghi chú "có từ FE-16".

**Không làm:**
- Dùng component trong màn hình thật (FE-17..FE-20).
- Thêm `@vue/test-utils`, jsdom, Storybook.

## Yêu cầu kỹ thuật

- `UiIconButton`: prop `label` bắt buộc → `aria-label`; tooltip là phần tử hiển thị khi `:hover` và `:focus-visible`, `aria-hidden` (nhãn đã có trong `aria-label`).
- `UiTabs`: mẫu WAI-ARIA Tabs, kích hoạt tự động; expose hàm chọn tab để nơi khác chuyển tab (nút "Mở tab Dataset").
- `UiMenu`: mẫu Menu Button (spec §6); mục menu là `role="menuitem"`; đóng khi chọn mục, Esc, Tab, click ra ngoài; trả focus về nút trừ khi mục đã chuyển focus đi nơi khác (ví dụ "Gỡ" chuyển focus theo FE-11).
- `UiToastRegion`: luôn có trong DOM; vùng `aria-live="polite"` cho info/success/warning/progress; toast lỗi `role="alert"` là phần tử mới mỗi lần (như `errorKey` của FE-09) để được đọc lại.
- `UiSlider`: style `<input type="range">` gốc (track, thumb, focus) cho Chrome/Edge (`::-webkit-slider-*`) và Firefox (`::-moz-range-*`).
- Mọi component dùng token FE-15; focus ring theo spec §5.3.

## Acceptance Criteria

- [x] AC1: `rovingFocus` đúng cho mọi phím, bỏ qua disabled, quay vòng, danh sách rỗng hoặc toàn disabled không lỗi.
- [x] AC2: `toasts`: thêm/cập nhật/đóng đúng; `info`/`success` tự tắt sau 5 s, tạm dừng khi hover/focus; `error`/`warning`/`progress` không tự tắt; quá 4 toast thì bỏ toast tự tắt cũ nhất.
- [x] AC3: Các component build được, có props/emit có kiểu, dùng token; không có class màu Tailwind mặc định (`gray-*`, `blue-*`) trong `components/ui/`.
- [x] AC4: Vitest và build pass.
- [x] AC5: `frontend/CLAUDE.md` mô tả đúng bộ component vừa làm.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE16-01 | Auto | AC1 | — | `nextIndex` cho ←/→/Home/End ở đầu, giữa, cuối; có mục disabled | Đúng chỉ số; quay vòng |
| TC-FE16-02 | Auto | AC1 | — | Danh sách rỗng, toàn disabled | Trả `-1`, không ném lỗi |
| TC-FE16-03 | Auto | AC2 | Fake timers | Thêm `success`, chờ 5 s | Toast bị xoá |
| TC-FE16-04 | Auto | AC2 | Fake timers | Thêm `info`, tạm dừng ở 3 s, chờ 10 s, tiếp tục, chờ 2 s | Còn sau 10 s; mất sau 2 s kể từ khi tiếp tục |
| TC-FE16-05 | Auto | AC2 | — | Thêm `progress`, cập nhật %, đổi thành `success` | Cùng id, nội dung đổi, bắt đầu đếm tự tắt |
| TC-FE16-06 | Auto | AC2 | — | Thêm 5 toast (2 `error`, 3 `info`) | 4 toast; `info` cũ nhất bị bỏ |
| TC-FE16-07 | Auto | AC3, AC4 | — | `npm run test`, `npm run build`; tìm `gray-\|blue-` trong `components/ui/` | Pass; không có |

## Ghi chú / Rủi ro

- Tương tác chuột/bàn phím của component được kiểm trên màn thật ở FE-17..FE-20 (Chrome thật qua `playwright-core`), vì repo không có môi trường DOM cho test component.

## Kết quả test

Ngày: 2026-12-30.

| Lệnh / kiểm tra | Kết quả |
|---|---|
| `npx vitest run` | Pass: 25 file, 272 test. Mới: `rovingFocus.spec.ts` 9 (TC-FE16-01, 02), `toasts.spec.ts` 12 (TC-FE16-03..06), `menuPlacement.spec.ts` 4 |
| `npx vue-tsc --noEmit` | Không lỗi (exit 0) |
| `npm run build` | Pass |
| TC-FE16-07: tìm `gray-`, `blue-`, `red-`, `amber-`, `green-`, `slate-`, `zinc-` + số trong `components/ui/` | 0 kết quả |
| Kiểm tra trên Chrome thật (`playwright-core`, Vite cổng 15173), trang thử tạm `ui-check.html` + `src/uiCheck.ts` dựng mọi component trong `.mv-root`; đã xoá, không commit | Xem dưới |

Kết quả trên Chrome thật (cả 2 theme, ảnh chụp đã xem lại):
- `UiTabs`: → chuyển và kích hoạt tab kế, quay vòng, Home/End đúng; `tabindex` 0 cho tab chọn, -1 cho tab còn lại; badge hiện; panel của tab không chọn bị `hidden`, panel chọn hiện.
- `UiMenu`: Enter mở và focus mục đầu, ↑ mở và focus mục cuối, ↓/↑ di chuyển và quay vòng, Esc đóng và trả focus về nút (`aria-expanded` đổi đúng), chọn mục phát `select` rồi trả focus về nút, click ra ngoài và Tab đều đóng. Menu nằm trong `.mv-root` (có token).
- `UiToastRegion`: `info`/`success` tự tắt sau 5 s; toast đang bị hover không tắt, rời chuột thì đếm tiếp; `error` là `role="alert"` và là phần tử mới sau mỗi `update`; toast `progress` có `role="progressbar"` với `aria-valuenow`, `aria-valuetext`, nút "Hủy" chạy đúng, không có nút đóng.
- `UiSlider`: ←/→ đổi giá trị (bước 5), phát `update:modelValue` rồi `change`, phần tô theo giá trị. `UiSelect`: giá trị số vẫn là số, mục và select disabled đúng.
- `UiButton`: `ariaDisabled` không phát `click` nhưng vẫn focus được; `UiIconButton`: `aria-pressed` đúng cho toggle, không có cho nút thường, tooltip hiện khi `:focus-visible`.
- Chưa kiểm tra bằng mắt: tương phản của từng token trên map thật (đã đo ở SH-03), và Firefox (`::-moz-range-*` viết theo mockup nhưng chưa chạy).

Ghi chú:
- `UiTabs` cần `idPrefix` (id duy nhất của tab và panel) và nhận nội dung từng tab qua slot tên là id tab; mọi panel luôn được mount để giữ trạng thái khi đổi tab.
- `UiMenu` dùng Teleport vào `.mv-root` và `position: fixed` (hàm `placeMenu`, có test) vì danh sách layer cuộn trong panel và sẽ cắt menu nếu để `absolute`.
- Toast chỉ có một hàng đợi; khi quá 4 toast thì bỏ lần lượt `info`/`success` cũ nhất, rồi `warning`, rồi `error`; không bao giờ bỏ `progress` (spec chỉ nói toast tự tắt; hai mức sau là bổ sung để hàng đợi không phình ra).
- Lỗi tìm thấy và sửa trong lúc làm: `UiMenu` truyền hàm `close(returnFocus)` trực tiếp làm listener `resize`, nên sự kiện được hiểu là `returnFocus = true`; đã đổi sang `onResize`. `vue-tsc` phát hiện, `npm run build` không bắt được (build không chạy type-check).
