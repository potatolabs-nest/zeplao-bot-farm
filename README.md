# KFarm

KFarm có hai bản chơi. Bản web lưu vườn trong trình duyệt. Bản bot cho phép các thành viên trong cùng cuộc trò chuyện chăm sóc một vườn chung. Widget của bot đã được port giao diện và vòng chơi QFarm 7.0 sang web; không cần Adobe Flash.

## Chơi một mình

Từ thư mục gốc của repo, chạy lệnh sau rồi mở [trang game](http://127.0.0.1:8000/).

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory web
```

Chọn giống ở cửa hàng, bấm **Gieo hết**, tưới nước rồi bấm **Thu hết** khi cây chín.

## Chơi chung trên máy

Cần Node.js 22.13 trở lên. Bản thử dùng WebSocket và SQLite, chạy được khi chưa có tài khoản bot.

```sh
cd bot
npm ci
npm test
npm run demo
```

Mở [An](http://127.0.0.1:8010/?group=vuon&user=An) và [Bình](http://127.0.0.1:8010/?group=vuon&user=Binh) trong hai tab. Cho An gieo rồi dùng tab Bình để tưới và thu hoạch. Nông sản vào Nhà kho; bán ở đó để cộng xu cho cả vườn. XP thuộc về vườn, còn người thu nhận một kim cương mỗi ô để mua đồ cá nhân.

Bản thử nhận tên người chơi qua URL. Chỉ dùng trên máy cá nhân. Xem [hướng dẫn tích hợp Zeplao](bot/README.md) để dùng danh tính do nền tảng xác nhận.

Xem [ghi chú port QFarm](bot/QFARM_PORT.md) để biết phần nào của bản Flash đã được đưa lên web và giới hạn hiện tại.

## Giấy phép bên thứ ba

Xem [giấy phép Lucide](web/lucide-LICENSE.txt). Mã và tài nguyên của bên thứ ba tuân theo giấy phép tương ứng.
