# KFarm — QFarm 7.0 web port

Chạy trong thư mục này với Node 22.13 trở lên. Dùng `npm ci`, `npm test`, `npm run demo`. Mở hai cửa sổ http://127.0.0.1:8010/?group=vuon&user=An và http://127.0.0.1:8010/?group=vuon&user=Binh để thử. Đổi group để tạo vườn riêng. Demo chỉ nghe trên loopback và cho phép chọn danh tính qua URL. Không đưa demo ra Internet.

## Bot Zeplao

Tạo bot mới ở [trang bot](https://kuku.vn/bot). Lưu token riêng vào tệp .env cục bộ với quyền 600.

```
KFARM_USERNAME=yourfarmbot
ZEPLAO_BOT_TOKEN=...
```

- `npm run bundle` kiểm tra dung lượng và tạo data/kfarm.zip.
- `npm run upload` kiểm tra đúng tên bot và tải widget lên. Zeplao tự cấp zeplao.js. Không đóng gói preview.js, dữ liệu hay token.
- Workflow deploy tự chạy `npm ci` và `npm run upload` trước khi restart pm2. `pm2 restart` một mình không cập nhật widget đang được Zeplao phục vụ. Bundle được tạo bằng Node, không cần cài lệnh `zip` của hệ thống.
- Zeplao ghim widget version vào session lúc tạo. Khi version đổi, lần gọi `/farm` kế tiếp bot tạo session mới để mở UI mới; dữ liệu SQLite của vườn giữ nguyên. Widget cũ đang mở phải đóng rồi gọi `/farm` lại.
- `npm start` chạy một tiến trình long polling. Thêm bot vào nhóm và dùng /farm. Trò chuyện trực tiếp với bot tạo vườn riêng. Một phiên cho mỗi conversationId. Dùng userId do Zeplao xác nhận. Đồng bộ bằng widget_action và pushState gửi riêng từng người. Chạm bãi cỏ để di chuyển.
- Giữ thư mục data trên ổ lưu bền vững. Sao lưu SQLite bằng công cụ backup SQLite. File kfarm.sqlite tách khỏi demo.sqlite. Không dùng chung KFARM_DB cho hai chế độ. Không chạy nhiều tiến trình polling cho cùng bot.

Vườn bắt đầu với 5.000 xu. Widget dùng vòng chơi QFarm: chọn giống ở Cửa hàng, gieo, chăm sóc, thu hoạch vào Nhà kho rồi bán lấy xu chung. XP thuộc về vườn; người thu nhận 1 kim cương mỗi ô. Kim cương, nhà, xe và trang phục đi theo userId xuyên nhóm. Cây tính giờ phía máy chủ. Mọi thay đổi nông trại kiểm tra phiên bản và lưu trong một giao dịch. Thao tác trên dữ liệu cũ cần thực hiện lại sau khi đồng bộ.

Widget có đủ catalog QFarm trong `widget/catalog.js`: 753 giống cây, 300 vật nuôi và 16 loài thủy sản, kèm cửa hàng có tab/tìm kiếm, nhà kho bán nông sản, trang bị cá nhân và nhật ký. Giao diện dùng lại art gốc của QFarm 7.0 (top bar, cửa sổ xanh, thanh công cụ, đất, cây, con, cá, bối cảnh) đã chuyển sang WebP; widget không chứa hoặc chạy file `.swf` nào. Vòng polling, xác thực qua `userId`, chống lặp bằng nonce, kiểm tra `rev` và SQLite vẫn giữ nguyên như bản trước.

Xem [QFARM_PORT.md](QFARM_PORT.md) để biết chi tiết phần port và phần chưa đưa lên web.
