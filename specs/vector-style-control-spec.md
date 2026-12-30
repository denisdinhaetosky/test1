# Map Viewer — Đặc tả chỉnh hiển thị vector khi xem (CR-08)

**Ngày:** 30/12/2026  
**Bối cảnh:** vector layer (GeoJSON) hiện được tự gán một màu từ bảng 6 màu cố định khi thêm lên map (`nextVectorColor`, `layerStack.ts`). Độ dày nét (line 2 px, viền vùng 1,5 px), cỡ điểm (bán kính 5 px) và độ đục vùng tô (25 %) cố định trong `vectorDefinition` (`layerStyles.ts`). Người xem chỉ chỉnh được Opacity chung của layer.  
**Yêu cầu:** người xem chọn được màu của từng vector layer; kèm độ dày nét, cỡ điểm và độ đục vùng tô (gói B, người dùng chọn 30/12/2026).  
**Phạm vi:** Map Viewer (route `/`). Chỉ frontend. Raster Viewer cũ, backend, dữ liệu đã lưu không đổi.

Tài liệu này bổ sung [`map-viewer-upgrade-spec.md`](map-viewer-upgrade-spec.md) (CR-04, vector layer), [`map-viewer-redesign-spec.md`](map-viewer-redesign-spec.md) (CR-06, dòng layer mở rộng §7.3) và theo cùng khuôn với khối Style của raster ([`raster-style-control-spec.md`](raster-style-control-spec.md), CR-07 §8).

## 1. Mục tiêu

1. Người xem đổi được màu của từng vector layer, thấy kết quả ngay trên map.
2. Chỉnh được độ dày nét, cỡ điểm và độ đục vùng tô theo loại hình học có trong layer.
3. Màu có sẵn nhìn rõ trên cả basemap sáng và tối.
4. Có nút "Khôi phục mặc định" để về đúng hiển thị lúc thêm layer.

## 2. Phạm vi

**Làm:**
- State style theo vector layer, áp lên MapLibre bằng `setPaintProperty` (không tải lại dữ liệu).
- Khối "Style" trong dòng vector layer mở rộng (dưới Opacity), giống vị trí khối Style của raster.
- Bảng màu 8 màu đã đo tương phản, kèm ô chọn màu tùy ý.

**Không làm:**
- Ghi nhớ style sau khi tải lại trang (như raster CR-07 §3 #6).
- Tô màu theo thuộc tính, nhãn theo thuộc tính, xem thuộc tính feature (popup), nét đứt, màu viền và màu tô khác nhau, màu viền điểm, xuất file. Có thể làm ở CR sau.
- Đổi backend, API, dữ liệu GeoJSON đã lưu.

## 3. Quyết định

| # | Chủ đề | Quyết định |
|---|---|---|
| 1 | Gói | Màu + độ dày nét + cỡ điểm + độ đục vùng tô (gói B, chốt 30/12/2026) |
| 2 | Lưu style | Chỉ trong phiên, theo layer. Tải lại trang, hoặc gỡ layer rồi thêm lại → mặc định (chốt 30/12/2026) |
| 3 | Thứ tự | Làm CR-08 trước, INT-04 nghiệm thu chung CR-06 + CR-07 + CR-08 một lượt (chốt 30/12/2026) |
| 4 | Một màu | Một màu cho cả vùng tô, viền vùng, line và điểm (như hiện tại). Viền trắng của điểm giữ nguyên |
| 5 | Bảng màu | 8 màu ở mục 4.1, mỗi màu tương phản ≥ 3:1 với nền basemap sáng nhất và tối nhất (WCAG 1.4.11, đồ họa không phải chữ). **Đề xuất:** dùng luôn bảng này cho màu tự gán khi thêm layer (thay bảng 6 màu cũ, trong đó cam và xanh ngọc chỉ đạt 2,2 và 2,0 trên nền sáng). Chờ người dùng xác nhận |
| 6 | Màu tùy ý | Có, bằng `<input type="color">` gốc. Không kiểm tương phản màu tùy ý (người dùng tự chọn) |
| 7 | Nút khôi phục | Có: "Khôi phục mặc định", về màu đã tự gán lúc thêm layer và giá trị mặc định ở mục 4.2 |

## 4. Giá trị

### 4.1. Bảng màu

Đo với nền basemap sáng nhất (`#f2f3f0` Positron, `#f8f4f0` Liberty, `#f2efe9` OSM, `#f3f4f6` Không nền) và tối nhất (`#0c0c0c` Dark). Số là tương phản nhỏ nhất với nhóm nền sáng / với nền tối.

| Thứ tự | Mã | Tên (nhãn truy cập) | Sáng | Tối |
|---|---|---|---|---|
| 1 | `#d62728` | Đỏ | 4,38 | 3,89 |
| 2 | `#1f77b4` | Xanh dương | 4,20 | 4,06 |
| 3 | `#2e8b2e` | Xanh lá | 3,77 | 4,52 |
| 4 | `#9467bd` | Tím | 3,71 | 4,60 |
| 5 | `#e65100` | Cam | 3,30 | 5,16 |
| 6 | `#00897b` | Xanh ngọc | 3,76 | 4,53 |
| 7 | `#d81b60` | Hồng | 4,31 | 3,95 |
| 8 | `#ad7a00` | Vàng đất | 3,29 | 5,18 |

Bốn màu đầu trùng hoặc gần trùng bảng cũ (xanh lá tối hơn: `#2ca02c` → `#2e8b2e`, vì `#2ca02c` chỉ đạt 2,96 trên nền sáng).

### 4.2. Thuộc tính chỉnh được

| Thuộc tính | Áp lên | Khoảng | Bước | Mặc định (= hiện tại) |
|---|---|---|---|---|
| Màu | `fill-color`, `line-color` (viền vùng, line), `circle-color` | Bảng màu hoặc `#rrggbb` | — | Màu tự gán lúc thêm |
| Độ dày nét `w` | `line-width` của line = `w`; viền vùng = `0,75 × w` | 0,5–8 px | 0,5 | 2 (viền vùng 1,5) |
| Cỡ điểm | `circle-radius` | 2–12 px | 1 | 5 |
| Độ đục vùng tô | `fill-opacity` = giá trị × Opacity của layer | 0–100 % | 5 % | 25 % |

## 5. Quy tắc hành vi

1. Style là của từng layer, không ảnh hưởng layer khác hay dataset trên server.
2. Đổi bất kỳ thuộc tính nào → áp ngay lên map (đổi paint, không tạo lại source). Slider áp trong lúc kéo (không có request mạng nên không cần debounce).
3. Opacity của layer vẫn nhân với độ đục vùng tô như hiện tại; line và điểm dùng Opacity của layer.
4. Ô màu ở dòng layer (cạnh tên) luôn hiện màu hiện tại.
5. Chỉ hiện control phù hợp với `geometryTypes` của dataset: Độ dày nét khi có line hoặc vùng; Cỡ điểm khi có điểm; Độ đục vùng tô khi có vùng. Màu luôn hiện.
6. Style giữ nguyên khi đổi basemap (overlay được thêm lại, CR-05), đổi theme, đổi thứ tự, ẩn/hiện, đổi Opacity, thu gọn/mở rộng dòng. Mất khi gỡ layer hoặc tải lại trang.
7. Màu tự gán cho layer thêm mới: màu đầu tiên trong bảng chưa layer vector nào dùng (tính theo màu hiện tại, kể cả màu người dùng đã đổi); hết thì quay vòng (như `nextVectorColor` hiện tại).
8. "Khôi phục mặc định" về mục 4.2; disabled (`aria-disabled`, giữ focus như CR-07) khi đang ở mặc định.

## 6. Frontend

### 6.1. State và đồng bộ

- Module thuần `frontend/src/lib/vectorStyle.ts`: kiểu `VectorStyle` (`color`, `lineWidth`, `pointRadius`, `fillOpacity`), `defaultVectorStyle(color)`, `isDefaultVectorStyle`, kẹp giá trị vào khoảng, kiểm `#rrggbb`, `vectorStylePaint(layer)` → danh sách `PaintChange`, `VECTOR_PALETTE` (mã + tên).
- `layerStack.ts`: `LogicalLayer.vectorStyle?` (và màu mặc định để khôi phục), `setVectorStyle`; `VECTOR_COLORS` lấy từ bảng mục 4.1 (nếu quyết định #5 được xác nhận).
- `layerStyles.ts`: `vectorDefinition` nhận style; `opacityPaint` dùng `fillOpacity` thay hằng `VECTOR_FILL_RATIO`.
- `useLayers.ts`: `setVectorStyle(id, patch)` cập nhật layer, cập nhật definition (để `flush` sau đổi basemap dùng style hiện tại, như `applyStyleNow` của raster), gọi `setPaintProperty`.
- Với style mặc định, paint tạo ra giống hệt hiện tại (kiểm bằng Vitest).

### 6.2. Giao diện (trong dòng vector mở rộng, CR-06 §7.3)

```text
│ 👁 ■ roads.geojson          ▲ ▼ ⋯ │
│   Opacity ━━━━━━━━━○ 100%         │
│   ── Style ─────────────────────  │
│   Màu     ● ● ● ● ● ● ● ●  [▣]    │  ← 8 ô màu + ô màu tùy ý
│   Độ dày nét ━━━○━━━━━━━  2 px    │
│   Cỡ điểm    ━━━━○━━━━━━  5 px    │
│   Tô vùng    ━━○━━━━━━━━  25%     │
│   [Khôi phục mặc định]            │
```

- Màu: nhóm radio gốc (`role` mặc định của radio, chung `name` theo layer), mỗi ô là một radio ẩn trực quan trong `<label>` có ô màu; ô đang chọn có dấu tích (không truyền thông tin chỉ bằng màu). Ô thứ 9 là `<input type="color">`. Màu tùy ý đang dùng không thuộc bảng → ô thứ 9 được đánh dấu.
- Độ dày nét, Cỡ điểm, Tô vùng: `UiSlider` (`valueText` có đơn vị: "2 px", "25%"), giá trị hiện bên phải (`tabular-nums`).
- Khôi phục: `UiButton` `secondary`, `ariaDisabled` khi đang mặc định.
- Component `frontend/src/components/VectorStylePanel.vue`; câu chữ trong `frontend/src/lib/vectorStyleMessages.ts` kèm Vitest.
- Chỉ dùng token và component của CR-06; màu dữ liệu (8 mã ở mục 4.1) là dữ liệu bản đồ, không phải màu giao diện, đặt trong `vectorStyle.ts`.

### 6.3. Trạng thái

Không có tải dữ liệu hay lỗi mạng mới. Lỗi layer giữ như hiện tại (chữ `danger` dưới tên). Không có trạng thái rỗng: dataset vector luôn có ít nhất một loại hình học (backend từ chối GeoJSON rỗng).

### 6.4. Truy cập

- Nhãn kèm tên layer: nhóm "Màu của {tên}", từng ô "{Tên màu}" (ví dụ "Đỏ"), ô tùy ý "Màu tùy ý của {tên}", "Độ dày nét của {tên}", "Cỡ điểm của {tên}", "Độ đục vùng tô của {tên}", "Khôi phục mặc định cho {tên}".
- Radio màu: mũi tên đổi màu và áp ngay (như picker basemap CR-06 §7.5); focus thấy rõ.
- Slider giữ phím gốc; `aria-valuetext` có đơn vị.

## 7. Không đổi

- Backend, API, dữ liệu, cache. Raster Viewer cũ. Khối Style raster (CR-07).
- Hiển thị mặc định của vector (trừ màu tự gán nếu quyết định #5 được xác nhận).
- Thứ tự style-layer, cách thêm lại overlay sau đổi basemap (CR-05).

## 8. Rủi ro và cách giảm

| Rủi ro | Cách giảm |
|---|---|
| Thêm lại overlay sau đổi basemap dùng màu cũ, mất style | `useLayers` cập nhật definition khi đổi style; test với map giả; chạy lại K7 với vector có style tùy chỉnh (INT-04) |
| Opacity của layer ghi đè độ đục vùng tô | `opacityPaint` dùng `fillOpacity` của style; Vitest cho cả hai thứ tự đổi |
| Màu tùy ý khó nhìn trên một basemap | Chấp nhận (người dùng tự chọn); ghi trong README |
| Đổi bảng màu tự gán làm khác màu so với ảnh chụp/tài liệu cũ | Chỉ ảnh hưởng layer thêm mới; cập nhật ảnh README ở INT-04 |
| Kéo slider gọi `setPaintProperty` dày | Chỉ đổi paint, không request; đo ở FE-24 (không có khung hình rơi rõ khi kéo) |

**Rollback:** revert các commit CR-08. Không có dữ liệu hay migration.

## 9. Tiêu chí nghiệm thu CR-08

- [ ] 1. Thêm vector lên map: hiển thị giống hệt trước CR-08 (trừ màu tự gán nếu quyết định #5 được xác nhận).
- [ ] 2. Chọn 8 màu có sẵn và một màu tùy ý: vùng tô, viền, line, điểm đổi đúng màu; ô màu ở dòng layer đổi theo.
- [ ] 3. Độ dày nét, cỡ điểm, độ đục vùng tô áp đúng mục 4.2; control chỉ hiện theo loại hình học có trong layer.
- [ ] 4. Opacity của layer và độ đục vùng tô kết hợp đúng (mục 5 #3).
- [ ] 5. Khôi phục mặc định về đúng mục 4.2 và màu tự gán; disabled khi đang ở mặc định, focus không mất.
- [ ] 6. Style giữ khi đổi basemap, theme, thứ tự, ẩn/hiện, Opacity, thu gọn/mở rộng; mất khi gỡ layer hoặc tải lại trang.
- [ ] 7. 8 màu có sẵn đạt ≥ 3:1 với nền basemap sáng nhất và tối nhất (Vitest).
- [ ] 8. Dùng được chỉ bằng bàn phím; nhãn có tên layer; axe không có lỗi `serious`/`critical` trên khối Style vector.
- [ ] 9. Vitest và build pass; legacy không đổi.
- [ ] 10. README có mục chỉnh style vector và giới hạn đã biết.
