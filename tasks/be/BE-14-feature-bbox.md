# BE-14: Khung bao (`bbox`) của từng feature trong danh sách feature (CR-09)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Backend |
| Ước lượng | 45m |
| Phụ thuộc | BE-11 |
| Spec | `region-index-analysis-spec.md` §3 #15; §5 |

## Mô tả

As a map user who picks a polygon from a vector layer, I want the app to know where that polygon is, so that the Analysis tab only offers rasters that cover it (FE-30).

Bối cảnh: frontend chỉ có `fid` của feature; hình học không lấy từ bản đồ (spec §3 #8, dữ liệu bị cắt theo tile). Tải lại cả `data.geojson` (tới 50 MB) chỉ để tính khung bao thì nặng. Người dùng chọn cách "backend trả bbox" ngày 30/12/2026.

## Phạm vi

**Làm:**
1. `services/vector.py`: mỗi mục của `GET /api/vectors/{id}/features?geometry=polygon` thêm `bbox: [west, south, east, north]` (WGS84), tính trên mọi vòng của mọi phần (MultiPolygon), bỏ qua toạ độ thứ ba.
2. Cập nhật `docs/api-contract.md`.
3. pytest.

**Không làm:**
- Endpoint mới. Đổi các trường đang có. Lọc raster ở backend.

## Acceptance Criteria

- [x] AC1: Mỗi mục có `bbox` đúng cho Polygon (kể cả polygon có lỗ) và MultiPolygon (bao mọi phần).
- [x] AC2: Toạ độ 3 chiều không làm sai `bbox`.
- [x] AC3: Các trường cũ (`fid`, `label`, `geometryType`) không đổi; API contract cập nhật; pytest pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE14-01 | Auto | AC1, AC2 | MultiPolygon hai phần, polygon có toạ độ 3 chiều | GET `/features?geometry=polygon` | `bbox` bao mọi phần, bỏ toạ độ thứ ba |
| TC-BE14-02 | Auto | AC3 | Dữ liệu của TC-BE11-04 | GET `/features?geometry=polygon` | Như trước, thêm `bbox` |
| TC-BE14-03 | Auto | AC3 | — | `docker compose run --rm backend pytest -q` | Pass |

## Kết quả test

**Ngày 2026-12-30. Đạt.** `docker compose run --rm --no-deps backend pytest -q`: **457 passed** (trước: 456).

| TC | Kết quả | Test |
|---|---|---|
| TC-BE14-01 | Đạt | `test_features_bbox_of_multipolygon_and_3d_positions` |
| TC-BE14-02 | Đạt | `test_features_lists_only_polygons_with_labels` (mong đợi thêm `bbox`) |
| TC-BE14-03 | Đạt | pytest toàn bộ |
