# INT-03: Kiểm tra đổi basemap theo kịch bản, README và nghiệm thu lại (CR-05)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Integration |
| Ước lượng | 120m |
| Phụ thuộc | FE-12, FE-13, FE-14 |
| Spec | `map-viewer-upgrade-spec.md` §17 (toàn bộ), §13; `raster-viewer-spec.md` §10 |

## Mô tả

As the project owner, I want basemap switching tested under rapid switching, uploads and failures on the demo build, with the results recorded and the README updated, so that I know exactly what works, what does not, and what we chose not to support.

Bối cảnh: FE-12..FE-14 kiểm tra từng phần. Task này chạy các kịch bản K1–K11 (spec §17.6) trên bản demo, ghi kết quả "được / không được / không làm", nghiệm thu §17.7 và chạy lại nghiệm thu MVP §10 và Map Viewer §13 vì `useMapLibre`/`useLayers` đã đổi.

## Phạm vi

**Làm:**
1. Test tự động: pytest (không đổi backend, chỉ để chắc không hỏng), Vitest, `npm run build`.
2. Bản demo Docker trên **bản sao sạch** của repo, cổng 18000 (không dùng 8000/5173). Build thêm một bản với `VITE_BASEMAP_STYLE_URL` để kiểm tra mục "Nền cấu hình".
3. Chạy K1–K11 bằng script `playwright-core` + Chrome trên máy (thư mục tạm ngoài repo, xoá sau khi xong). Chặn mạng và làm chậm mạng qua CDP. Ghi kết quả từng kịch bản vào `tasks/integration/PROGRESS.md`.
4. Nghiệm thu 10 tiêu chí §17.7; chạy lại MVP §10 và Map Viewer §13.
5. Kiểm tra lại URL trong danh mục còn trả 200.
6. README: mục Basemap (danh mục, cách chọn, ghi nhớ, tự chuyển "Không nền", `VITE_BASEMAP_STYLE_URL` thành "Nền cấu hình", lưu ý OSM chỉ dùng demo và bên thứ ba thấy vùng đang xem), bảng biến môi trường, giới hạn đã biết (K11, màu vector trên nền tối nếu thấy khó nhìn, OSM có thể chặn không báo trước).
7. Dọn dẹp: xoá mọi container, network, volume, image và bản sao do task này tạo; kiểm tra cổng đã trống; không đụng container/image của người dùng (`test-*`) và tiến trình người dùng tự chạy.

**Không làm:**
- Tính năng mới; sửa lỗi lớn phát hiện được (ghi lại, hỏi trước khi mở rộng phạm vi). Lỗi nhỏ trong phạm vi CR-05 thì sửa và ghi lại.
- Thêm Playwright/E2E vào repo.
- Xoá dataset đã upload trong `storage/`.

## Yêu cầu kỹ thuật

| Kịch bản | Cách giả lập trong script | Đo/kiểm |
|---|---|---|
| K1 | 10 lần `selectOption` liên tiếp không chờ; giữ phím mũi tên trên ô chọn | Nền hiển thị cuối cùng = giá trị ô chọn (`map.getStyle()` hoặc source id); số overlay và `renderOrder` đúng; không lỗi console; không banner |
| K2 | Upload raster lớn, đổi nền khi đang gửi (%) và khi "Đang xử lý" | Upload hoàn tất; dataset mới lên map |
| K3 | Làm chậm style (CDP) để style đang tải đúng lúc upload xong | Layer mới xuất hiện sau `style.load`; camera về bounds dataset mới |
| K4 | Trong lúc style đang tải (làm chậm): ẩn, opacity, Lên/Xuống, gỡ | So state panel với style-layer trên map sau khi tải xong |
| K5 | Chặn URL style của một nền; mở trang với nền đó đã lưu | Tự chuyển "Không nền", banner, overlay còn; `localStorage` vẫn giữ nền đã chọn |
| K6 | Chặn host tile (không chặn style) | Banner câu kiểm tra mạng, không đổi nền |
| K7 | Đổi nền khi đang `flyTo` và ngay sau khi pan | `getCenter`/`getZoom` không nhảy về giá trị của style |
| K8 | Nền OSM, zoom 20–22 | Không có request tới `tile.openstreetmap.org` với z > 19 |
| K9 | Tải lại; ghi `localStorage` id lạ; chặn `localStorage` (init script ném lỗi) | Khôi phục đúng; hai ca sau về mặc định, không lỗi |
| K10 | Đổi nền rồi chuyển ngay sang `/raster-viewer`, quay lại | Không lỗi console |
| K11 | Hai trang (cùng context) chọn hai nền khác nhau, tải lại | Nền của trang ghi sau; ghi nhận là giới hạn |

Chỉ xem các request tới bên thứ ba ở mức cần cho kịch bản; không chạy quét tile diện rộng (chính sách OSM cấm).

## Acceptance Criteria

- [ ] AC1: Vitest, pytest, build pass.
- [ ] AC2: K1–K10 đạt; K11 đúng như mô tả; mỗi kịch bản có kết quả và bằng chứng ngắn trong `PROGRESS.md`.
- [ ] AC3: 10/10 tiêu chí §17.7 đạt.
- [ ] AC4: MVP §10 (13/13) và Map Viewer §13 (16/16) vẫn đạt.
- [ ] AC5: README cập nhật đúng mục; không viết lại cả file.
- [ ] AC6: Dọn sạch tài nguyên do task tạo; cổng 18000/15173 trống; không đụng tài nguyên của người dùng.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-INT03-01 | Auto | AC1 | — | `docker compose run --rm backend pytest`; `npm run test`; `npm run build` | Pass |
| TC-INT03-02 | Manual | AC2 | Demo cổng 18000, có 2 raster + 1 vector | Chạy K1–K11 | Như bảng Yêu cầu kỹ thuật |
| TC-INT03-03 | Manual | AC3 | Như trên; bản build có `VITE_BASEMAP_STYLE_URL` | Kiểm 10 tiêu chí §17.7 | Đạt |
| TC-INT03-04 | Manual | AC4 | Bản demo | Chạy lại nghiệm thu §10 và §13 (script INT-02) | Đạt |
| TC-INT03-05 | Manual | AC5 | — | Đọc lại README mục Basemap, cấu hình, giới hạn | Đúng với hành vi đã kiểm |
| TC-INT03-06 | Manual | AC6 | Sau khi xong | `docker ps -a`, `docker images`, `netstat` cổng 18000/15173 | Không còn tài nguyên của task |

## Ghi chú / Rủi ro

- Chrome headless cần cờ SwiftShader cho WebGL (như INT-02).
- OpenFreeMap/OSM có thể chậm hoặc chặn trong lúc test; phân biệt lỗi mạng thật với lỗi app bằng cách chạy lại kịch bản.
- Rollback: CR-05 chỉ đổi frontend; revert các commit CR-05 là quay về một nền cố định qua `VITE_BASEMAP_STYLE_URL`. Không có dữ liệu cần migrate (chỉ một key `localStorage`, bị bỏ qua khi revert).

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
