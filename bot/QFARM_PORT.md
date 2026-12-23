# QFarm 7.0 → web

![Giao diện QFarm 7.0 trên widget KFarm](QFARM_PREVIEW.webp)

Widget Zeplao vẫn chạy theo mô hình long polling cũ. Phần được thay là client và catalog/game rules lấy từ checkout `qfarm` (commit `f421a88`, nhánh `master`).

## Đã port

- **Catalog đầy đủ:** 753 giống cây, 300 vật nuôi, 16 loài thủy sản. Mã, tên, giá, sản lượng, giá bán và cấp mở khóa nằm trong `widget/catalog.js`.
- **Vòng chơi chính:** chọn giống theo từng khu, gieo, tưới/cho ăn một lần mỗi vụ, lớn theo thời gian, thu hoạch, dọn ô.
- **Nhà kho:** thu hoạch đưa sản phẩm vào kho riêng của người thu; bán lẻ hoặc bán tất cả để cộng xu vào quỹ chung. API cũ vẫn nhận `harvest` không có `store` và tự bán như trước.
- **Cửa hàng QFarm:** tab Hạt giống / Vật nuôi / Thủy sản, tìm kiếm theo tên hoặc mã, hiển thị cấp khóa và giá. Có trang bị cá nhân mua bằng kim cương.
- **Skin QFarm 7.0:** top bar, khung cửa sổ xanh, thanh công cụ, icon công cụ, đất, cây trồng, vật nuôi, cá, ao, chuồng và bối cảnh gốc được dùng lại dưới dạng HTML/CSS/WebP.
- **Cảnh vườn gốc:** `assets/qfarm-scene.webp` (1024×800) ghép từ đúng các layer SWF gốc của theme mặc định: `1.swf` làm nền, `2.swf` (nhà tranh), `3.swf` (hàng rào) và `4.swf` (chuồng chó). Các layer trang trí được render trong suốt rồi đặt đúng toạ độ trong `BackgroundScreen.as`; không còn dùng cảnh núi xanh vẽ lại. Nút Nông trại/Trang trại dùng lại icon `ButtonFarm`/`ButtonMC` gốc.
- **Bộ cảnh gốc:** thêm 5 theme QFarm 7.0 khác (`85` Quảng trường ngọt ngào, `309` Đồi cỏ mây, `321` Xứ sở kẹo ngọt, `809` Mỏ pha lê biển sâu, `900` Bánh răng thời gian), đều ghép từ layer nền + nhà + hàng rào + chuồng gốc. Nút **Đổi cảnh** mở bộ sưu tập; `farm.theme` lưu trong SQLite và đổi cho cả nhóm qua action `theme`.
- **Không chạy Flash:** không có file `.swf`, không nhúng Flash Player hay WASM giả lập Flash. Ảnh sprite được gom thành ba atlas WebP:
  - `widget/assets/crops-atlas.webp` — 32×24 ô, 64 px
  - `widget/assets/animals-atlas.webp` — 32×10 ô, 80 px
  - `widget/assets/fish-atlas.webp` — 32×1 ô, 64 px

## Hợp đồng server

- `fill`, `care`, `harvest`, `clear` giữ `rev` + `nonce` + transaction như trước.
- `harvest` có `store:true` đưa nông sản vào `me.bag`; bỏ qua `store` sẽ tự bán (tương thích API cũ).
- `sell` nhận `{id}` hoặc không có `id` để bán toàn bộ kho, cộng `farm.gold`, trả `{sold,total}` và vẫn chống lặp bằng nonce.
- `buy` vẫn là trang bị cá nhân mua bằng kim cương. `state().me.bag` được chuẩn hóa cho dữ liệu SQLite cũ.
- Zeplao ghim widget version theo từng session. Bot lưu version của session; khi widget upload version mới, lần `/farm` kế tiếp sẽ tạo session mới (giữ nguyên `farm:<conversationId>` và `user:<userId>`), widget cũ đang mở không tự đổi.
- `theme` nhận `{id}` và kiểm tra `rev`; farm cũ chưa có `theme` tự mặc định về `1` (Đồng quê).

## Phạm vi

Bản port tập trung vào vòng chơi chính và toàn bộ catalog. Các module sự kiện/hoạt động riêng của QFarm 7.0 như trộm bạn, nhiệm vụ, VIP, thời tiết, thú cưng và các màn chơi phụ chưa được đưa sang vì server bot hiện không có dữ liệu tương ứng. Thời gian lớn vẫn dùng công thức nhanh của KFarm (`20 + 5 × cấp mở khóa` giây) để vườn chơi được trong chat; đây không phải thời gian thực của bản Flash gốc.
