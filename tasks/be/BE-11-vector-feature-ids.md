# BE-11: Định danh feature cố định (`fid`) cho vector, danh sách feature (CR-09)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Backend |
| Ước lượng | 120m |
| Phụ thuộc | — |
| Spec | `region-index-analysis-spec.md` §3 #9; §5; §9 |

## Mô tả

As a map user picking a field polygon, I want each feature to have an ID that never changes, so that the server always analyses exactly the polygon I clicked.

Bối cảnh: `data.geojson` giữ `id` gốc (có thể thiếu, trùng, là chuỗi). MapLibre không bật `generateId`/`promoteId`.

## Phạm vi

**Làm:**
1. `services/vector.py`: lúc upload gán `fid` 0..n−1 theo thứ tự trong file vào `id` (số nguyên) của từng feature trong `data.geojson`; `id` gốc (nếu có) → foreign member `sourceId`. Metadata thêm `"featureIds": "fid-v1"`.
2. Bổ sung cho dataset cũ: hàm `ensure_feature_ids(storage, metadata)` gọi ở list/get/data/features: đọc `data.geojson`, gán `fid` như trên, ghi nguyên tử, rồi lưu metadata. Lỗi đọc/ghi tạm thời không lưu trạng thái (như `ensure_map_metadata`).
3. Hàm dùng chung `load_feature(storage, vector_id, fid)` → feature (dùng ở BE-13); `fid` không có → `FEATURE_NOT_FOUND` 404.
4. Endpoint `GET /api/vectors/{id}/features?geometry=polygon` → `{ items: [{ fid, label, geometryType }] }` cho feature Polygon/MultiPolygon; `label` theo spec §5. Tham số `geometry` khác `polygon` → 422 `INVALID_REQUEST` (hoặc mã hiện có tương đương).
5. Cập nhật API contract (field, endpoint, mã lỗi, thay đổi `id` trong `data.geojson`).
6. pytest.

**Không làm:**
- Sửa `original.*`. API sửa feature.

## Yêu cầu kỹ thuật

- `fid` không phụ thuộc thứ tự sau upload: không bao giờ gán lại cho dataset đã có `featureIds`.
- Bổ sung chạy đúng một lần kể cả khi nhiều request đồng thời (khoá theo đường dẫn như `cached_file`, trong một process).
- ETag của `data.geojson` đổi sau khi bổ sung (file mới) → trình duyệt không dùng bản cũ.

## Acceptance Criteria

- [x] AC1: Upload mới: mọi feature có `id` = fid tăng dần; `id` gốc nằm ở `sourceId`; `properties`, `geometry` không đổi.
- [x] AC2: Dataset cũ được bổ sung một lần, giữ nguyên nội dung khác; gọi lại không ghi lại.
- [x] AC3: `id` trùng, chuỗi, thiếu, số lớn → `fid` vẫn duy nhất; `sourceId` giữ đúng giá trị.
- [x] AC4: `GET /features` chỉ trả polygon, `label` đúng thứ tự ưu tiên; 404 khi vector không có.
- [x] AC5: Đồng thời 8 request trên dataset cũ: không lỗi, file hợp lệ, `fid` giống nhau.
- [x] AC6: API contract cập nhật; pytest pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE11-01 | Auto | AC1 | GeoJSON 3 feature có `id` "a", 7, không có | Upload, đọc `data.geojson` | `id` 0,1,2; `sourceId` "a", 7, không có |
| TC-BE11-02 | Auto | AC2 | Dataset dạng cũ (không `featureIds`) | GET metadata 2 lần | Ghi đúng 1 lần; metadata có `featureIds` |
| TC-BE11-03 | Auto | AC3 | `id` trùng | Upload | `fid` duy nhất |
| TC-BE11-04 | Auto | AC4 | Point + Polygon + MultiPolygon, có `name`/`NAME` | GET `/features?geometry=polygon` | 2 mục, label đúng |
| TC-BE11-05 | Auto | AC5 | Dataset cũ | 8 thread GET data | 200, cùng nội dung |
| TC-BE11-06 | Auto | AC6 | — | `docker compose run --rm backend pytest -q` | Pass |

## Ghi chú / Rủi ro

- Thay đổi có chủ đích của dữ liệu đã lưu (spec §8). Frontend hiện không dùng `id`.

## Kết quả test

**Ngày 2026-12-30. Đạt.** `docker compose run --rm backend pytest -q`: **315 passed** (trước BE-11: 301). Mới: `backend/tests/test_vector_feature_ids.py` (14 test) và sửa `test_vector.py` (metadata upload thêm `featureIds`).

| TC | Kết quả | Test |
|---|---|---|
| TC-BE11-01 | Đạt | `test_upload_numbers_features_and_keeps_the_original_id`, `test_single_feature_and_bare_geometry_are_numbered` |
| TC-BE11-02 | Đạt | `test_old_dataset_is_numbered_once` (ghi đúng 1 lần qua 4 lần đọc; `original.*` giữ nguyên sha256), `test_numbering_changes_the_etag_of_the_data`, `test_every_read_endpoint_numbers_an_old_dataset` (list/get/data/features) |
| TC-BE11-03 | Đạt | `test_odd_ids_still_give_unique_fids` (trùng, chuỗi, số thực, 2^62, `true`, `null`, `"0"`: `sourceId` đúng giá trị và kiểu) |
| TC-BE11-04 | Đạt | `test_features_lists_only_polygons_with_labels` và 2 test lỗi/rỗng |
| TC-BE11-05 | Đạt | `test_concurrent_requests_number_an_old_dataset_once` (8 luồng, 50 feature: cùng nội dung, ghi 1 lần) |
| TC-BE11-06 | Đạt | pytest toàn bộ |

Kiểm chứng test bắt được lỗi: bỏ khoá theo đường dẫn → test đồng thời fail; bỏ marker `featureIds` trong `data.geojson` → `test_a_stop_between_data_and_metadata_does_not_number_twice` fail. Đã khôi phục code.

**Quyết định kỹ thuật ngoài task (cần biết):**
- `FeatureCollection` trong `data.geojson` mang thêm `"featureIds": "fid-v1"`. Lý do: ghi `data.geojson` rồi mới ghi metadata; nếu tiến trình dừng giữa hai bước, không có marker thì lần sau sẽ coi `fid` là `id` gốc và đánh số lại (`sourceId` sai). Test `test_a_stop_between_…` khoá hành vi này.
- Lỗi đọc/ghi lúc đánh số: `list/get/data` vẫn trả như cũ (không có `featureIds`, không lưu trạng thái); `/features` và `load_feature` trả 500 `INTERNAL_ERROR` vì cần `fid`. Không thêm mã lỗi mới.
- `storage.py` thêm hàm công khai `path_lock(path)` (bọc khoá theo đường dẫn của `cached_file`) để `vector.py` dùng chung, không import tên private.
- Giới hạn đã biết: `data.geojson` có `Cache-Control: public, max-age=86400` (giữ nguyên); trình duyệt đã tải bản cũ trước CR-09 có thể giữ bản thiếu `id` tới 24 giờ. FE-27 nên coi feature thiếu `id` là chưa chọn được và không crash.
- Lần đầu gọi `GET /api/vectors` sau khi triển khai sẽ đọc và ghi lại mọi dataset cũ (tối đa 50 MB mỗi cái).
- Chưa chạy trên `storage/` thật của người dùng: test dùng thư mục tạm. Chưa kiểm trên bind mount Windows (khoá chỉ trong một process, như `cached_file`).
