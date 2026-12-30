# INT-05: Regression, README, nghiệm thu chọn vùng và NDVI (CR-09)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Integration |
| Ước lượng | 150m |
| Phụ thuộc | SH-04, SH-05, BE-11..BE-14, FE-25..FE-28, FE-30 (FE-29 hoãn) |
| Spec | `region-index-analysis-spec.md` §10 |

## Mô tả

As the product owner, I want the whole CR-09 flow checked on a clean build together with the existing features, so that the sprint can be closed with confidence.

## Phạm vi

**Làm:**
1. Chạy toàn bộ pytest, Vitest, build; Docker demo build từ bản sao sạch.
2. Kịch bản trên Chrome (script `playwright-core` tạm, cổng 18000/15173): toàn bộ tiêu chí spec §10, 2 theme, 3 viewport, bàn phím, axe.
3. Regression: upload, style raster (CR-07), style vector (CR-08), đổi basemap K1–K11 (CR-05) có vùng vẽ và feature đang chọn, legacy.
4. Kiểm tra dataset vector cũ trong `storage/` được bổ sung `fid` đúng và vẫn hiển thị.
5. README: chọn vùng, tính NDVI, chọn band, scale/offset (kể cả trường hợp file thiếu tag), giới hạn đã biết (vẽ cần chuột, không kiểm polygon tự cắt trong dataset, kết quả chỉ trong phiên).
6. Tick spec §10, PROGRESS, dọn dẹp thư mục tạm/container do lần chạy tạo.

**Không làm:**
- Tính năng mới.

## Acceptance Criteria

- [x] AC1: Spec §10 đạt 10/10 (ghi bằng chứng từng mục; mục 8 hoãn cùng FE-29).
- [x] AC2: Regression không có lỗi mới.
- [x] AC3: README cập nhật.
- [x] AC4: Dọn dẹp xong; không đụng container/cổng của người dùng.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-INT05-01 | Auto | AC2 | — | pytest, Vitest, build | Pass |
| TC-INT05-02 | Manual | AC1 | Bản build sạch | Kịch bản spec §10 | Đạt |
| TC-INT05-03 | Manual | AC2 | — | Kịch bản đổi basemap CR-05 có vùng vẽ | Đạt |
| TC-INT05-04 | Manual | AC3 | — | Đọc README | Đủ mục |

## Kết quả test

**Ngày 2026-12-30. Đạt.** Phạm vi: CR-09 trừ FE-29 (lưu vùng thành Dataset, hoãn theo quyết định của người dùng cùng ngày).

**Môi trường.** Bản sao sạch bằng `git archive HEAD` vào thư mục tạm ngoài repo; storage riêng trong bản sao (copy `storage/samples`, dataset nạp bằng API). Image demo build từ `Dockerfile` (target `demo`), chạy bằng `docker run` ở cổng **18000** (container `claude-int05-demo`). Như INT-03/INT-04: phần cần đối tượng map chạy trên Vite dev của cùng mã nguồn (cổng 15173, `git status` sạch) proxy tới backend của bản demo; phần chỉ dùng DOM chạy thẳng trên bản demo. Chrome thật qua `playwright-core` (`launchPersistentContext`, profile cố định), SwiftShader. Lần chạy cuối trên commit `36a40e8` (image demo build lại từ bản sao sạch của commit này): **69/69** kiểm tra đạt.

**TC-INT05-01 (AC2):** `docker compose run --rm --no-deps backend pytest -q`: **457 passed**. `npm run test`: **528 passed** (44 file). `npm run build` (gồm `vue-tsc -b`): sạch, chunk Map Viewer 1.269,78 kB (giới hạn cảnh báo 1.300 kB).

**TC-INT05-02 (AC1): spec §10**

| # | Kết quả | Bằng chứng |
|---|---|---|
| 1 | Đạt | Chrome: vẽ chữ nhật (vùng mới được chọn, công cụ về `idle`), polygon 3 đỉnh khép bằng bấm đỉnh đầu, kéo đỉnh ở chế độ sửa làm đổi hình học, xoá vùng đang chọn. Bản demo (bundle production): vẽ chữ nhật bằng chuột và tính được |
| 2 | Đạt | 8 lần đổi nền (6 nền, thêm 2 lần đổi nhanh không chờ) khi có 2 vùng vẽ và feature fid 0 đang chọn: vùng, vùng đang chọn, feature giữ nguyên; layer `td-*` (5) và `pick-fill`/`pick-outline` nằm trên mọi overlay (chỉ số 54 > 51). Thêm raster và vector sau đó: lớp vẽ vẫn trên cùng |
| 3 | Đạt | Click chọn đúng fid 2; danh sách fid 0/3/4. Dataset dạng trước CR-09 (`id` gốc 1, 1, "vung-d", null, 7, 8, 9, không có `featureIds`): sau khi đọc, `data.geojson` giống hệt bản upload mới (`id` = fid, `sourceId` = id gốc), metadata có `featureIds`, `GET /features` giống hệt, tính fid 3 trên dataset cũ ra 7 500 pixel, mean 0,5. 7 dataset vector có sẵn trong `storage/` của người dùng (kiểm tra chỉ đọc): đã được đánh số, `id` 0..n−1, thuộc tính và hình học khớp từng feature với `original.geojson` |
| 4 | Đạt | pytest `test_analysis.py` (raster EPSG:32648, sai số 1e-6): từng khối, NoData, mẫu số 0, lỗ, MultiPolygon, một phần ngoài raster, CRS địa lý. Chrome: khối A 0,50; khối D 0,80; fid 3 có lỗ 7 500 px; fid 4 MultiPolygon 0,65 trên 20 000 px; raster EPSG:3857 tính được; vùng nửa ngoài raster: "Chỉ ≈ 50 % diện tích vùng nằm trong raster" |
| 5 | Đạt | Raster có scale 0,0001 / offset −0,1 trong file: fid 0 mean 0,50 (áp đúng một lần), kết quả ghi "Band 3: scale 0,0001 · offset −0,1 (từ file)". Ghi đè 1 / 0: mean 0,33, ghi "(ghi đè)". pytest `test_scale_and_offset_from_the_file_and_overrides`, `test_file_scale_of_zero_asks_for_an_override` |
| 6 | Đạt | Tên band → 3/4 kèm "Gợi ý: Red từ tên band, NIR từ tên band"; RGB EPSG:3857 → Red 1 từ kiểu màu, NIR không đoán; file không tên band → để trống, nút Tính bị chặn. `sentinel2_small.tif` không có trong `storage/samples` và thật ra có tên band (BE-12), nên dùng `geotiff_4band_no_names.tif` |
| 7 | Đạt | Trạng thái trống (chưa có raster, chưa có vùng, không raster nào phủ vùng), đang tính (nút Hủy có focus, "Đang tính NDVI…" trong `role=status`; Hủy trả focus về nút Tính), lỗi (fid 6 chỉ NoData → toast "Không có pixel hợp lệ…", kết quả cũ giữ và "Đã cũ"; mất mạng → toast "Không kết nối được máy chủ"), thành công, đã cũ (đổi vùng, ghi đè). Mọi mã lỗi: pytest `test_invalid_*`, `test_not_found_errors`, … và Vitest `analysisMessages.spec.ts` |
| 8 | Hoãn | Cùng FE-29 |
| 9 | Đạt | 2 theme × 1024/1366/1920: Enter trên nút Tính tính và trả focus về nút; phím mũi tên đổi nguồn vùng; chọn feature bằng phím; Enter trên "Chọn trên bản đồ" rồi Esc trả về `idle` và focus về nút; focus thấy rõ; không tràn ngang; axe không có lỗi `serious`/`critical` trên cả trang (toolbar + tab Phân tích). Bản demo: axe sạch |
| 10 | Đạt | TC-INT05-01; regression bên dưới |
| 11 | Đạt | README: mục "Chọn vùng và tính NDVI", biến `MAX_ANALYSIS_PIXELS`/`MAX_ANALYSIS_VERTICES`, file mẫu NDVI, "Giới hạn riêng của chọn vùng và NDVI", cách quay về bản trước CR-09 |

**TC-INT05-03 (AC2): regression.** Style raster (CR-07): xám band 2 đổi URL tile (`mode=gray&bands=2`). Style vector (CR-08): màu và độ dày áp vào paint. Upload (CR-06): `POST /api/vectors` 201, layer được thêm, toast "Đã upload và thêm vào bản đồ.", dataset có trong tab Dataset. Đổi basemap: như mục §10.2 (gồm đổi nhanh liên tiếp). Legacy trên bản demo: gallery (7 ảnh) và trang chi tiết tile hiển thị, không lỗi console. Không có lỗi console ở mọi trang (trừ request tile ra ngoài bị chặn trong môi trường kiểm tra). Bộ K1–K11 đầy đủ của CR-05 không chạy lại (script INT-03 đã xoá; CR-09 chỉ thêm việc dừng/dựng lại terra-draw quanh `setStyle`, được kiểm ở §10.2); phần còn lại để INT-04.

**Lỗi tìm thấy và sửa trong INT-05** (commit `36a40e8`): dòng scale/offset của thẻ kết quả làm tròn 2 chữ số, nên scale 0,0001 hiện "scale 0". Đổi sang `resultScalingText` (`lib/analysis.ts`, không làm tròn, dấu trừ thật), có Vitest.

**TC-INT05-04 (AC3):** README cập nhật như mục 11.

**AC4: dọn dẹp.** Đã xoá: container `claude-int05-demo`, image `claude-int05-demo`, tiến trình Vite cổng 15173 của lần chạy, thư mục tạm (bản sao sạch, script). Giữ profile Chrome cố định `%LOCALAPPDATA%\claude-chrome\test`. Không đụng container `test-frontend-1`, `test-backend-1`, cổng 8000/5173, hay `storage/` của người dùng (chỉ đọc).

**Chưa kiểm tra:** HiDPI; trình đọc màn hình thật; Chrome có cửa sổ (WebGL dùng SwiftShader); `docker compose --profile demo` (thay bằng `docker build` + `docker run` cùng Dockerfile vì compose gắn cổng 8000 của người dùng).
