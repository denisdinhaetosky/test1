# FE-25: `useDraw` — state vùng vẽ, terra-draw, đổi basemap, thứ tự lớp (CR-09)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 180m |
| Phụ thuộc | SH-04 đạt, mockup SH-05 đã duyệt (2026-12-30) |
| Spec | `region-index-analysis-spec.md` §3 #7, #8, #10; §7.1 |

## Mô tả

As a map user, I want regions I draw to stay on the map and on top of every layer, even when I change the basemap, so that I never lose my work.

## Phạm vi

**Làm:**
1. Module thuần `src/lib/drawRegions.ts`: kiểu `DrawRegion`, danh sách vùng, chọn vùng, đặt tên mặc định ("Vùng 1"…), chuyển chế độ (`idle` | `rectangle` | `polygon` | `edit` | `pickFeature`), quy tắc "kết quả đã cũ" khi vùng đổi; Vitest.
2. `src/composables/useDraw.ts`: tạo `TerraDraw` + adapter theo kết luận SH-04; đồng bộ sự kiện terra-draw → state; `ready` tắt → chụp + dừng, `ready` bật → khởi động lại + nạp lại + khôi phục chế độ (sau `useLayers.flush`).
3. Giữ lớp vẽ trên cùng theo cách đã chốt ở SH-04; sửa `useLayers`/`layerSync` tối thiểu nếu cần `beforeId`.
4. Một chế độ tương tác tại một thời điểm: chế độ vẽ tắt hover/click khác trên map.
5. Màu vùng vẽ (thường/đang chọn) ở module dữ liệu bản đồ (như `vectorStyle.ts`), Vitest kiểm ≥ 3:1.
6. Cập nhật `frontend/CLAUDE.md` (quy ước vùng vẽ).

**Không làm:**
- Toolbar (FE-26), chọn feature (FE-27), tab Phân tích (FE-28).

## Acceptance Criteria

- [ ] AC1: Vẽ/sửa/xoá cập nhật đúng state (geometry WGS84 hợp lệ, ring đóng).
- [ ] AC2: Đổi basemap (kể cả đổi 2 lần nhanh, nền lỗi rơi về "Không nền"): vùng và vùng đang chọn còn nguyên, chế độ được khôi phục; polygon vẽ dở bị huỷ (kết luận SH-04) và hook phát tín hiệu để hiện toast "Vùng đang vẽ dở đã bị huỷ khi đổi basemap." (spec §3 #14).
- [ ] AC3: Thêm/xoá/đổi thứ tự layer, đổi Opacity/style: vùng vẽ luôn trên cùng.
- [ ] AC4: Không có hai chế độ tương tác cùng lúc.
- [ ] AC5: Vitest và build pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE25-01 | Auto | AC1 | — | Vitest `drawRegions` | Pass |
| TC-FE25-02 | Auto | AC2 | Map giả | `ready` false→true | Vùng được nạp lại sau overlay |
| TC-FE25-03 | Manual | AC2 | 2 vùng | Đổi qua 6 nền | Vùng còn, trên cùng |
| TC-FE25-04 | Manual | AC3 | 1 vùng | Thêm raster, vector, Move Up/Down | Vùng trên cùng |
| TC-FE25-05 | Auto | AC4 | — | Đổi chế độ liên tiếp | Chỉ một chế độ |

## Ghi chú / Rủi ro

- Thứ tự watcher `ready`: overlay phải được thêm trước lớp vẽ; test bằng map giả.

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
