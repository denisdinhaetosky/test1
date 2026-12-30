# BE-09: Thống kê theo band và danh sách color ramp (CR-07)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Backend |
| Ước lượng | 90m |
| Phụ thuộc | — (làm được trong lúc chờ duyệt mockup SH-03) |
| Spec | `raster-style-control-spec.md` §4.2, §4.3, §6.1, §6.2, §7 |

## Mô tả

As a map user tuning a raster's contrast, I want the data range, presets and histogram of the bands I am viewing, so that the stretch controls start from sensible values and I can see where the data lies.

Bối cảnh: `compute_stretch` (`render.py`) chỉ tính P2–98 riêng từng band cho các band render lúc upload và lưu vào `metadata.render.stretch`. CR-07 cần thống kê **gộp** cho bất kỳ 1–3 band nào người dùng chọn, nên tính theo yêu cầu thay vì lưu thêm vào metadata (không cần tính bù cho raster cũ, metadata không phình với raster nhiều band).

## Phạm vi

**Làm:**
1. `backend/app/services/ramps.py`: 5 ramp của spec §4.3 (id, tên, stop), hàm `ramp_lut(id) -> np.ndarray (256, 3) uint8` nội suy tuyến tính giữa các stop. Ghi nguồn từng ramp trong docstring.
2. `backend/app/services/stats.py`: đọc thu nhỏ các band yêu cầu (dùng lại `fit_size`/`read_data` hoặc tương đương, resampling `average`), lấy pixel hợp lệ, gộp mọi band, tính `validCount`, `min`, `max`, `mean`, `std`, `presets` (`minmax`, `p2_98`, `mean_std2` cắt trong [min, max]), `histogram` 128 bin trên [min, max]; `hasColormap` (dtype uint8/uint16 + có colormap band 1, dùng lại `_has_colormap`), `dtype` của band đầu, `estimated: true`.
3. Ca biên theo spec §6.1: không có pixel hợp lệ; `min == max`.
4. Cache JSON `storage/{id}/cache/stats/s{STATS_VERSION}/{bands}.json` (ví dụ `1-2-3.json`) qua `cached_file`. Thêm `Storage.stats_path` kiểm tra tên an toàn.
5. Endpoint `GET /api/rasters/{id}/stats?bands=…` và `GET /api/render/ramps` (router mới hoặc trong `rasters.py`, theo cách tổ chức hiện có). Parse `bands` tại endpoint: 1–3 số nguyên, trong `1..bandCount` → sai thì 422 `INVALID_RENDER_PARAMS`.
6. Cập nhật `docs/api-contract.md` (hai endpoint, mã lỗi mới).
7. pytest.

**Không làm:**
- Tham số style trên map tile (BE-10).
- Ghi thống kê vào `metadata.json`.

## Yêu cầu kỹ thuật

- Percentile tính trên mảng pixel hợp lệ gộp (`np.percentile`), float loại thêm giá trị không hữu hạn, giống `compute_stretch`.
- Số trong JSON là float Python thường (không có NaN/Inf); dtype nguyên vẫn trả số (có thể có phần thập phân với mean/std).
- Đọc file mở reader riêng mỗi request (GDAL không chia sẻ giữa thread).
- `ETag` + `Cache-Control: no-cache` cho stats; `public, max-age=3600` cho ramps (dùng helper trong `responses.py` nếu phù hợp).

## Acceptance Criteria

- [x] AC1: Thống kê gộp đúng trên fixture biết trước giá trị (min, max, mean, std, percentile, tổng `counts` = `validCount`).
- [x] AC2: NoData, mask, NaN bị loại; không có pixel hợp lệ và `min == max` xử lý đúng spec §6.1.
- [x] AC3: `bands` sai (0, quá `bandCount`, 4 số, chữ, rỗng) → 422 `INVALID_RENDER_PARAMS`; raster không tồn tại → 404.
- [x] AC4: Lần gọi thứ hai đọc từ cache (không mở lại raster); gọi đồng thời không lỗi.
- [x] AC5: `/api/render/ramps` trả 5 ramp đúng thứ tự, `ramp_lut` đúng màu đầu/cuối và có 256 dòng.
- [x] AC6: `hasColormap` đúng cho fixture palette, gray, RGB.
- [x] AC7: API contract cập nhật; pytest pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE09-01 | Auto | AC1 | Raster float 1 band giá trị 0..99 đều | `GET /stats?bands=1` | min 0, max 99, P2/P98 khớp `np.percentile`, tổng counts = validCount |
| TC-BE09-02 | Auto | AC1 | Raster 3 band khác khoảng giá trị | `bands=1,2,3` và `bands=2` | Gộp khác riêng; min/max của gộp bao cả 3 band |
| TC-BE09-03 | Auto | AC2 | Raster có NoData và NaN | `bands=1` | Giá trị NoData/NaN không ảnh hưởng min/max |
| TC-BE09-04 | Auto | AC2 | Raster toàn NoData; raster hằng số | `bands=1` | `validCount 0`, preset `{0,1}`; hằng số → `max = min + 1` |
| TC-BE09-05 | Auto | AC3 | — | Các giá trị `bands` sai; id không tồn tại | 422 `INVALID_RENDER_PARAMS`; 404 `RASTER_NOT_FOUND` |
| TC-BE09-06 | Auto | AC4 | — | Gọi 2 lần (đếm số lần mở raster); 8 thread cùng gọi | Lần 2 không mở raster; mọi request 200 |
| TC-BE09-07 | Auto | AC5 | — | `GET /api/render/ramps`; `ramp_lut('viridis')` | 5 mục; LUT 256 × 3, đầu/cuối đúng stop |
| TC-BE09-08 | Auto | AC6 | Fixture palette, gray, RGB | `GET /stats?bands=1` | `hasColormap` true/false/false |
| TC-BE09-09 | Auto | AC7 | — | `docker compose run --rm backend pytest -q` | Pass |

## Ghi chú / Rủi ro

- Thời gian tính trên raster lớn phụ thuộc overview (BE-05 tạo `.ovr` cho raster > 1024 px). Đo một lần trên mẫu lớn nhất trong `storage/samples` và ghi vào "Kết quả test".

## Kết quả test

**2026-12-29 — xong.**

- `docker compose run --rm --no-deps backend pytest -q`: **253 passed** (toàn bộ suite, gồm 25 test mới ở `backend/tests/test_stats.py`: TC-BE09-01..08 và phụ). Không có thư mục lạ trong repo sau khi chạy (`git status` chỉ gồm file của task).
- Module mới: `services/ramps.py`, `services/stats.py`, `api/render.py`; sửa `api/rasters.py` (endpoint `/stats`), `main.py` (router), `services/storage.py` (`Storage.stats_path`), `services/raster.py` (`_has_colormap` thành `has_colormap` để `stats.py` dùng lại; không đổi hành vi).
- Quyết định nhỏ trong lúc làm (đã ghi ở API contract): `bands` trong response là danh sách đã sắp xếp và bỏ trùng; chuỗi `bands` chặt chẽ (chỉ số nguyên dương không số 0 đứng đầu, không khoảng trắng, tối đa 3 số, kể cả khi lặp); thiếu tham số `bands` cũng là `INVALID_RENDER_PARAMS` (không phải `INVALID_REQUEST`); raster không tồn tại kiểm tra trước `bands`.
- Ramp: viridis và inferno lấy mẫu 10 điểm đều của colormap matplotlib, terrain 6 điểm theo định nghĩa matplotlib, spectral và rdylgn 11 lớp ColorBrewer, đều khai báo ở `ramps.py` (stop có vị trí, nội suy tuyến tính thành bảng 256 màu). Chiều spectral: min = đỏ, max = xanh dương (đã chốt 2026-12-29).
- Đo thời gian `compute_stats` (bands một và ba, trong container, ảnh thu nhỏ cạnh dài 512): raster 22784 × 15635 4 band uint8 377 MB có `.ovr`: 0,03 s; 10012 × 10012 float32 293 MB: 0,02 s; mẫu `large_rgb_6000x6000_about_100MB.tif` (không nén, không overview): 1,4 đến 1,5 s. Lần gọi sau đọc từ cache JSON nên không đọc lại raster.
- Chưa kiểm tra bằng trình duyệt vì task chỉ có API. Kiểm tra qua `TestClient` (cùng ứng dụng FastAPI).
