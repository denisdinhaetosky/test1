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

- [x] AC1: Vẽ/sửa/xoá cập nhật đúng state (geometry WGS84 hợp lệ, ring đóng).
- [x] AC2: Đổi basemap (kể cả đổi 2 lần nhanh, nền lỗi rơi về "Không nền"): vùng và vùng đang chọn còn nguyên, chế độ được khôi phục; polygon vẽ dở bị huỷ (kết luận SH-04) và hook phát tín hiệu để hiện toast "Vùng đang vẽ dở đã bị huỷ khi đổi basemap." (spec §3 #14).
- [x] AC3: Thêm/xoá/đổi thứ tự layer, đổi Opacity/style: vùng vẽ luôn trên cùng.
- [x] AC4: Không có hai chế độ tương tác cùng lúc.
- [x] AC5: Vitest và build pass.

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

**2026-12-30: AC1–AC5 đạt.**

Code: `src/lib/drawRegions.ts` (state thuần), `src/lib/drawStyle.ts` (màu, nét), `src/lib/drawMessages.ts`, `src/composables/useDraw.ts` (+ `drawKey.ts`), nối vào `MapView.vue` sau `useLayers`. `vite.config.ts`: `chunkSizeWarningLimit` 1100 → 1300 vì chunk Map Viewer tăng 1.076,50 → 1.224,92 kB (gzip 294,35 → 329,13 kB, khớp ước tính SH-04).

Lệnh: `npm run test` 398/398 (thêm 39: `drawRegions.spec.ts` 19, `useDraw.spec.ts` 19, `drawMessages.spec.ts` 1); `vue-tsc -b` và `npm run build` pass. Kiểm đột biến `useDraw`: bỏ gọi `onDraftDiscarded` → 1 test đỏ; bỏ nhánh `action === 'draw'` → 2 test đỏ; bỏ watcher `stack` → 1 test đỏ.

| ID | Kết quả | Ghi chú |
|---|---|---|
| TC-FE25-01 | Đạt | Vitest: ring đóng, tên "Vùng n" không dùng lại số, geometry đổi thì cập nhật, vùng bị Delete biến mất, kinh độ ngoài ±180 được chuẩn hoá hoặc từ chối |
| TC-FE25-02 | Đạt | Vitest với engine giả: `ready` false→true dựng engine mới, nạp lại đúng id, khôi phục chế độ và vùng đang chọn; hai lần đổi nhanh còn đúng một engine sống; engine không dừng được (map đã gỡ) không làm hỏng |
| TC-FE25-03 | Đạt | Chrome thật (`playwright-core` trong thư mục tạm, cổng 18000/15173, backend tạm; đã dọn): qua 6 nền (Positron, Liberty, Bright, Dark, OSM, Không nền) rồi về Positron với chế độ `edit` và 1 vùng đang chọn: 2 vùng cùng id, chế độ và vùng chọn còn, lớp `td-*` trên cùng; hai lần đổi nhanh liên tiếp cũng đúng |
| TC-FE25-04 | Đạt | Chrome thật, có raster + vector: thêm layer, Lên/Xuống, đổi Opacity, ẩn, gỡ rồi thêm lại: 5 lớp `td-*` luôn là 5 lớp cuối. Vitest kiểm cùng việc với map giả |
| TC-FE25-05 | Đạt | Vitest: chế độ là một giá trị duy nhất; chọn vùng từ danh sách khi đang dùng công cụ vẽ thì thoát công cụ |

Chrome thật, thêm: vẽ chữ nhật (2 click) và polygon (3 click + double-click) ra đúng 2 vùng, polygon mới được chọn, công cụ tắt, không có polygon dở sót lại; click vào vùng thì chọn, click vào chỗ trống thì bỏ chọn; kéo đỉnh đổi geometry trong state; phím Delete xoá vùng đang chọn khỏi state (qua `deselect`); outline nét đứt cho vùng thường, nét liền dày cho vùng chọn (`line-dasharray` data-driven hoạt động ở MapLibre 6); đỉnh trắng và điểm giữa cạnh hiện ở chế độ sửa; polygon vẽ dở khi đổi basemap bị huỷ, toast "Vùng đang vẽ dở đã bị huỷ khi đổi basemap." hiện đúng một lần và công cụ vẫn bật. Không có lỗi `pageerror`/`console.error`; chỉ có cảnh báo "GPU stall" của SwiftShader (môi trường chạy thử, không phải của ứng dụng). Ảnh chụp đã xem trực tiếp.

Điểm cần biết cho task sau:
- Vùng đang chọn chỉ được tô nổi ở chế độ `idle` và `edit` (select mode của terra-draw). Khi đang dùng công cụ vẽ (`rectangle`, `polygon`) bản đồ không tô nổi vùng đang chọn dù danh sách vẫn đánh dấu; mockup SH-05 hiển thị tô nổi cả lúc đang vẽ. Chênh lệch nhỏ, chưa sửa.
- Xoá bằng phím Delete được nhận qua `deselect` (đọc lại snapshot) và `change` loại `delete`; sự kiện `change` chưa được kiểm riêng.
- Tên vùng "Vùng n" chưa đổi được; danh sách vùng và diện tích (mockup ghi "14,99 ha") làm ở FE-28.
- `toWgs84Polygon` trả null cho polygon cắt kinh tuyến 180; FE-28 cần báo lỗi rõ khi gặp.
