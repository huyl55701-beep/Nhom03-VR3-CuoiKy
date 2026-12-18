# Source Code – Vehicle Rental VR3 (1.5.0)

Node.js >=22.13, SQLite. Chạy `node server.js` tại thư mục này hoặc dùng `.\CHAY-NGAY.bat` hoặc `.\START-V4.bat` tại thư mục này. Mở http://localhost:3000. Không cần cài thư viện ngoài để chạy website.

- `server.js`: HTTP API, xác thực, phân quyền, tài nguyên tĩnh.
- `src/service.js`: nghiệp vụ tìm xe, báo giá, đặt nhiều xe, xử lý phiếu và khuyến mãi.
- `src/admin.js`: quản lý danh mục, tài khoản, ảnh, cài đặt và thống kê.
- `src/booking.js`: hàm đặt một xe dùng kiểm thử Mock.
- `src/commerce.js`, `src/xlsx.js`, `src/content.js` xử lý cọc, hỗ trợ, chứng từ và nội dung website.
- `public/`: giao diện và 120 ảnh mẫu trong `fleet/`. Xem [danh sách nguồn ảnh](docs/NGUON-ANH-120-XE.md).
- `database/`: SQLite schema, seed, migration; SQL Server chỉ tham khảo.
- `tests/`: 130 ca Node, gồm 20 ca đơn vị. Jest chạy lại 20 kịch bản đơn vị.
- `docs/`: nguồn ảnh, điều kiện sử dụng và ghi nhận nguồn gốc.

Chạy `npm.cmd run test:offline` trên Windows hoặc `npm run test:offline` trên Linux/macOS. Xem `../03-Unit-Test/`. Jest cần `npm.cmd ci`, `npm.cmd test`, `npm.cmd run coverage`.

Tài khoản demo: admin/staff/an/binh, mật khẩu demo123. CSDL tạo tại `data/vehicle-rental.sqlite`; không xóa nếu muốn giữ dữ liệu. Tắt server trước khi sao lưu. Không đưa dữ liệu thật lên GitHub. `VR3_DEPOSIT_RATE` nếu đặt sẽ ưu tiên hơn cài đặt cọc; có thể đổi cổng bằng `$env:PORT=3001; node server.js`.

Bộ tải ảnh: `node download-photos.js --all` hoặc `--studio`, chỉ dùng khi có quyền lưu ảnh nguồn. Xem `photo-download-report.json` và `studio-download-report.json` sau tải.

**Đăng ký khách hàng:** Chọn Tạo tài khoản tại màn hình đăng nhập, nhập dữ liệu giả lập khi demo (CCCD 12 chữ số chưa trùng), username riêng và mật khẩu từ 6 ký tự; xác nhận, rồi đăng nhập. Chức năng chỉ tạo quyền khách hàng; admin quản lý tài khoản mới như bình thường.

Phiếu mới mặc định dùng `cash` khi thiếu phương thức. QR MoMo của Lê Công Huy là mã thật. Không chuyển tiền khi demo. Xem [hướng dẫn chạy và demo](../04-Release-Notes/Release-Notes.md).

### Bản đồ điểm hẹn

`public/location.js` và `public/location.css` dùng [Leaflet 1.9.4](https://leafletjs.com/) đóng gói tại [public/vendor/leaflet](public/vendor/leaflet/), kèm [giấy phép BSD](public/vendor/leaflet/LICENSE). Dữ liệu nền © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Ảnh bản đồ tải theo khung nhìn khi người dùng mở bản đồ, theo [chính sách sử dụng](https://operations.osmfoundation.org/policies/tiles/). Không cần cài thêm gói để chạy. Các điểm gợi ý chỉ để định hướng, cần chỉnh ghim theo vị trí thực tế.

Bản 1.5.0 tự nâng SQLite lên phiên bản 5 qua `database/seed-120-xe.sql`. Giới hạn là 100 mã xe khác nhau cho mỗi báo giá và phiếu. Kiểm tra bằng `node --test tests/bulk.node.test.js`.

## Hồ sơ thuê

Mẫu PDF được tạo ở `src/print.js`. Hai bảng màu nằm trong `schemes`, màu đầu dùng cho hợp đồng và màu sau dùng cho biên bản. Họa tiết đường đua được vẽ bằng vector. Các bản tải mới áp dụng mẫu ngay sau khi khởi động lại máy chủ.

- `public/records.js` hiển thị khung ký bằng chuột hoặc cảm ứng, xem hồ sơ và nhập hiện trạng từng xe.
- `src/records.js` tạo hai bảng bổ sung nếu chưa có, kiểm tra nét ký và tính phí. `src/service.js` cập nhật biên bản, phiếu và trạng thái xe trong một giao dịch.
- `src/print.js` kết xuất PDF nhiều trang bằng thư viện và phông tiếng Việt trong `vendor/pdf`. Máy chạy web không cần cài thêm phần mềm tạo PDF. Giữ thư mục này cùng mã nguồn. Xem BUILD.txt và thông tin giấy phép đi kèm.
- `node --test tests/records.node.test.js` chạy 8 ca bổ sung. [Cách chạy thử giao diện riêng](../03-Unit-Test/Kiem-tra-giao-dien.md).
