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

- [ ] AC1: Mỗi nút bật/tắt đúng chế độ; `aria-pressed`, tooltip, nhãn đúng.
- [ ] AC2: "Xoá vùng đang chọn" disabled (`ariaDisabled`) khi chưa chọn vùng.
- [ ] AC3: Hướng dẫn hiện đúng chế độ; không dùng dòng trạng thái rời.
- [ ] AC4: Đúng token, 2 theme, 3 viewport; focus thấy rõ; axe không có lỗi `serious`/`critical`.
- [ ] AC5: Vitest và build pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE26-01 | Manual | AC1 | — | Bấm từng nút, Tab/Enter | Chế độ đúng, `aria-pressed` đúng |
| TC-FE26-02 | Manual | AC2 | Không có vùng chọn | Focus nút Xoá | Focus được, không xoá |
| TC-FE26-03 | Manual | AC4 | — | Chụp 2 theme × 1024/1366/1920; axe | Khớp mockup, không lỗi |
| TC-FE26-04 | Auto | AC5 | — | `npm run test`, `npm run build` | Pass |

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
