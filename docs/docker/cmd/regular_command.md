# Docker Compose Commands

| Lệnh | Chức năng |
|---|---|
| `docker compose config` | Kiểm tra, hiển thị cấu hình Docker Compose sau khi xử lý biến môi trường và YAML |
| `docker compose build <service>` | Build image cho service từ Dockerfile; không chỉ định service thì build tất cả service có cấu hình `build` |
| `docker compose up -d` | Tạo và khởi chạy toàn bộ service (ở chế độ background) |
| `docker compose down` | Dừng và xóa container, network do Compose quản lý |
| `docker compose stop` | Dừng các container đang chạy nhưng không xóa container |
| `docker compose start` | Khởi động lại các container đã được tạo nhưng đang dừng |
| `docker compose restart` | Khởi động lại các container đang chạy |
| `docker compose ps` | Liệt kê trạng thái các container thuộc Compose project |
| `docker compose logs -f` | Theo dõi log của tất cả service |
| `docker compose logs -f gateway` | Theo dõi log của service Gateway |
| `docker stats` | Theo dõi tài nguyên CPU, RAM, Network I/O, Block I/O của container |
| `docker inspect <container>` | Xem thông tin chi tiết và cấu hình của container |
| `docker exec -it <container> sh` | Truy cập shell bên trong container |