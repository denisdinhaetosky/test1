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

- [ ] AC1: Upload mới: mọi feature có `id` = fid tăng dần; `id` gốc nằm ở `sourceId`; `properties`, `geometry` không đổi.
- [ ] AC2: Dataset cũ được bổ sung một lần, giữ nguyên nội dung khác; gọi lại không ghi lại.
- [ ] AC3: `id` trùng, chuỗi, thiếu, số lớn → `fid` vẫn duy nhất; `sourceId` giữ đúng giá trị.
- [ ] AC4: `GET /features` chỉ trả polygon, `label` đúng thứ tự ưu tiên; 404 khi vector không có.
- [ ] AC5: Đồng thời 8 request trên dataset cũ: không lỗi, file hợp lệ, `fid` giống nhau.
- [ ] AC6: API contract cập nhật; pytest pass.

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

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
