# FE-26: Toolbar vẽ (CR-09)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 120m |
| Phụ thuộc | FE-25 |
| Spec | `region-index-analysis-spec.md` §7.2; §7.6 |

## Mô tả

As a map user, I want a small toolbar to draw a rectangle or polygon, edit it and delete it, so that I can define the area I want to analyse.

## Phạm vi

**Làm:**
1. Component `src/components/DrawToolbar.vue` theo mockup: nhóm `mv-float`, 4 `UiIconButton` ("Vẽ hình chữ nhật", "Vẽ polygon", "Chỉnh sửa vùng", "Xoá vùng đang chọn"), `pressed` theo chế độ.
2. Hướng dẫn ngắn trong toolbar khi một chế độ đang bật (phím theo kết luận SH-04).
3. Câu chữ ở `src/lib/drawMessages.ts` + Vitest.
4. Esc thoát chế độ; focus trả về nút đã bật chế độ.
5. Xoá vùng đang dùng cho kết quả → đánh dấu kết quả đã cũ (qua state FE-25).

**Không làm:**
- Danh sách vùng (nằm trong tab Phân tích, FE-28).

## Acceptance Criteria

- [x] AC1: Mỗi nút bật/tắt đúng chế độ; `aria-pressed`, tooltip, nhãn đúng.
- [x] AC2: "Xoá vùng đang chọn" disabled (`ariaDisabled`) khi chưa chọn vùng.
- [x] AC3: Hướng dẫn hiện đúng chế độ; không dùng dòng trạng thái rời.
- [x] AC4: Đúng token, 2 theme, 3 viewport; focus thấy rõ; axe không có lỗi `serious`/`critical`.
- [x] AC5: Vitest và build pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE26-01 | Manual | AC1 | — | Bấm từng nút, Tab/Enter | Chế độ đúng, `aria-pressed` đúng |
| TC-FE26-02 | Manual | AC2 | Không có vùng chọn | Focus nút Xoá | Focus được, không xoá |
| TC-FE26-03 | Manual | AC4 | — | Chụp 2 theme × 1024/1366/1920; axe | Khớp mockup, không lỗi |
| TC-FE26-04 | Auto | AC5 | — | `npm run test`, `npm run build` | Pass |
| TC-FE26-05 | Auto | Phạm vi 4 | — | Vitest `drawKeys` | Esc chỉ thoát công cụ khi không có popover/menu giữ phím |

## Kết quả test

**2026-12-30: AC1–AC5 đạt.**

Code: `src/components/DrawToolbar.vue`, `src/lib/drawKeys.ts` (luật Esc), câu chữ mới ở `src/lib/drawMessages.ts`; `UiIconButton` có thêm `tooltipSide` (`left`); `MapView.vue` thêm tab "Phân tích", mount toolbar khi tab đó mở và gọi `setMode('idle')` khi rời tab.

Lệnh: `npm run test` 405/405 (thêm 7), `vue-tsc -b` và `npm run build` pass (chunk Map Viewer 1.229,41 kB, gzip 330,49).

| ID | Kết quả | Ghi chú |
|---|---|---|
| TC-FE26-01 | Đạt | Chrome thật: 4 nút đúng tên; ba nút công cụ là toggle (`aria-pressed` đúng, chỉ một nút bật, bấm lại thì tắt); Enter và Space bật/tắt; hướng dẫn hiện trong toolbar (vùng `role="status"` có sẵn, rỗng khi không có công cụ) |
| TC-FE26-02 | Đạt | Nút Xoá có `aria-disabled` khi chưa chọn vùng, focus được, Enter không làm gì và focus ở nguyên đó; vẽ xong một hình chữ nhật thì nút bật, bấm xoá được vùng, nút lại `aria-disabled` và vẫn giữ focus |
| TC-FE26-03 | Đạt | 2 theme × 1024/1366/1920: toolbar nằm dưới control zoom (top 125 px so với zoom kết thúc ở 112 px), trong cửa sổ, không chồng nút Basemap; focus thấy rõ (viền accent); tooltip hiện bên trái nút. axe-core: không có lỗi `serious`/`critical` (dark 1366 với công cụ bật, light 1366). Ảnh chụp đã xem trực tiếp, khớp mockup đã duyệt |
| TC-FE26-04 | Đạt | Lệnh ở trên |
| TC-FE26-05 | Đạt | Vitest; Chrome thật: Esc khi đang đặt đỉnh polygon thoát công cụ, không tạo vùng, focus về `#mv-draw-polygon`; Esc trong popover Basemap chỉ đóng popover, công cụ vẫn bật |

Chrome thật, thêm: rời tab Phân tích khi đang vẽ dở thì chế độ về `idle`, toolbar biến mất, quay lại thì không nút nào bật và không có vùng sót lại. Không có lỗi console.

Điểm cần biết:
- Tab "Phân tích" mới chỉ có một dòng hướng dẫn tạm; FE-28 thay bằng form phân tích. Câu đó là chữ tạm, không phải câu chữ cuối.
- Popover Basemap dùng `v-show`, nên sau khi đóng vẫn còn trong DOM (ẩn). Kịch bản kiểm tra phải dùng `isVisible()`, không đếm phần tử.
- Hướng dẫn công cụ hình chữ nhật và chỉnh sửa có thêm "Esc để thoát" so với mockup (vì Esc thực sự thoát công cụ).
