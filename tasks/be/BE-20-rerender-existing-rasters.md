# BE-20: Script tính lại mặc định cho raster đã upload (CR-12)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Backend |
| Ước lượng | 75m |
| Phụ thuộc | BE-19 |
| Spec | `default-render-mode-spec.md` §5 |

## Mô tả

As an operator, I want one command that moves already uploaded rasters to the new default rule, with a dry run and a backup, so that old and new rasters look the same and I can undo it.

## Phạm vi

**Làm:**
1. `backend/scripts/rerender_defaults.py` (`python -m scripts.rerender_defaults [--apply]`), chạy trong container backend, dùng `Settings`/`Storage` của app.
2. Mặc định chạy thử: bảng `id`, tên file, trước → sau (mode, band, source); không ghi.
3. `--apply`, mỗi raster `render.version` < 2: sao lưu `metadata.v1.json`, `thumbnail.v1.png` (không ghi đè bản đã có); áp quy tắc BE-19; dựng thumbnail như lúc upload; ghi nguyên tử thumbnail rồi metadata (`render` với version 2 và `source`, `thumbnailUrl` `?v=2`, kích thước thumbnail, `map.renderVersion`, `tileUrlTemplate`).
4. Lỗi một raster → log (không lộ đường dẫn tuyệt đối ra ngoài log máy chủ), bỏ qua, chạy tiếp; tổng kết cuối; exit code ≠ 0 khi có lỗi.
5. README (phần backend): cách chạy, kiểm tra sau khi chạy (spec §5.1), rollback (spec §5.2), xoá tay cache `v1`/`r1-…`.

**Không làm:**
- Xoá cache cũ tự động. Tạo lại overview. Chạy script trên `storage/` của người dùng (chỉ chạy trên bản sao trong test và trên bản demo ở INT-07; chạy trên dữ liệu thật do người dùng quyết định).

## Acceptance Criteria

- [x] AC1: Chạy thử không đổi file nào trong `storage/` (so mtime/hash).
- [x] AC2: `--apply` tính lại đúng, có sao lưu; tile và thumbnail sau đó theo quy tắc mới, URL tile có `v=r2-…`.
- [x] AC3: Chạy lại lần hai không làm gì; raster version 2 (upload mới) bị bỏ qua.
- [x] AC4: Một raster lỗi (file gốc mất) không chặn raster khác; tổng kết và exit code đúng.
- [x] AC5: Rollback bằng bản sao lưu trả lại đúng hiển thị cũ (dùng lại cache v1).

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE20-01 | Auto | AC1 | `storage` tạm với 3 raster version 1 | Chạy thử | Không file nào đổi; bảng có 3 dòng |
| TC-BE20-02 | Auto | AC2 | Như trên | `--apply` | Metadata version 2, `source`, bản sao lưu có; map tile `v=r2-…` |
| TC-BE20-03 | Auto | AC3 | Sau TC-BE20-02 | `--apply` lần hai | Không ghi gì |
| TC-BE20-04 | Auto | AC4 | Một raster mất `original.tif` | `--apply` | Raster khác xong; exit code ≠ 0; tổng kết nêu lỗi |
| TC-BE20-05 | Manual | AC5 | Một raster đã tính lại | Chép bản sao lưu về | Hiển thị như trước khi chạy |

## Kết quả test

2026-12-31. `docker compose run --rm backend pytest`: **587 passed** (trước BE-20: 580; thêm `tests/test_rerender_defaults.py` 7 ca). `python -m scripts.rerender_defaults --help` chạy được trong container. Script **chưa chạy** trên `storage/` của người dùng (chỉ chạy trên storage tạm trong test).

| TC | Kết quả |
|---|---|
| TC-BE20-01 | Pass: 3 raster version 1 (4 band có tên, 4 band không thông tin, RGB); chạy thử không đổi file nào (so hash toàn bộ `storage`); bảng có 3 dòng, đúng `fallback-gray 1 -> rgb 3,2,1 (description)`, `rgb 1,2,3 (bandOrder)`, dòng RGB là `SAME` |
| TC-BE20-02 | Pass: metadata version 2 có `source`, `thumbnailUrl` `?v=2`, `map.renderVersion` `r2-m1`; thumbnail dựng lại (LA → RGBA); `metadata.v1.json` và `thumbnail.v1.png` đúng bằng bản trước; map tile `v=r2-m1` 200 và cache vào `map-tiles/r2-m1/`; tile legacy cache vào `tiles/v2/` |
| TC-BE20-03 | Pass: `--apply` lần hai không đổi file nào (hash), 0 cập nhật, 4 bỏ qua (gồm 1 raster upload mới đã version 2); bản sao lưu đã có không bị ghi đè |
| TC-BE20-04 | Pass: một raster mất `original.tif` → raster khác xong, raster lỗi không bị ghi gì (kể cả sao lưu), dòng `ERROR` không lộ đường dẫn, tổng kết `failed 1`, `main()` trả 1; không lỗi trả 0; mặc định (không `--apply`) là chạy thử |
| TC-BE20-05 | Pass (tự động hoá): chép `*.v1.*` về → `GET /api/rasters/{id}` và thumbnail giống hệt trước khi chạy; cache `r1-m1` còn nguyên. Kiểm tra thủ công trên bản demo để ở INT-07 |

Thay đổi: `backend/scripts/rerender_defaults.py` (mới), `backend/tests/test_rerender_defaults.py` (mới), `README.md` (mục "Raster cũ và quy tắc hiển thị mặc định mới", dòng rollback CR-12).
