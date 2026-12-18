# 4. Release Notes

**Nhóm 03 – Vehicle Rental VR3 · Mô-đun đặt hàng**  
Học phần Công nghệ phần mềm (31231016), lớp 24cnTT1-2627, nhóm học phần 24-0102  
Giảng viên hướng dẫn TS. Vũ Thị Trà · Phiên bản 1.5.0 · 18/12/2026

## 4.1. Thành viên và tỷ lệ đóng góp

| TT | Họ và tên | MSSV | Công việc đảm nhận | Tỷ lệ |
| --- | --- | --- | --- | --- | --- |
| 1 | Lê Công Huy | 3120224069 | Nhóm trưởng; đặt xe, tính tiền, chống trùng lịch, API và tổng hợp hồ sơ. | 20% |
| 2 | Hoàng Gia Bảo | 3120224008 | Phân tích, thiết kế, UML, cơ sở dữ liệu và dữ liệu mẫu. | 20% |
| 3 | Nguyễn Hữu Tài | 3120224126 | Quản trị, tài khoản, phân quyền, tình trạng xe và thống kê. | 20% |
| 4 | Trần Hồ Trung Hậu | 3120224053 | Giao diện, tìm xe, bản đồ, nội dung và ảnh 120 xe. | 20% |
| 5 | Phạm Hồng Phong | 3120224110 | Thanh toán, Excel, chat, hợp đồng và biên bản PDF. | 20% |
|  |  |  | Tổng cộng | 100% |

Phân công dự kiến theo các gói bàn giao; nhóm xác nhận theo công việc thực tế.

## 4.2. Chức năng bàn giao

**Mẫu PDF riêng của VR3** dùng họa tiết đường đua. [Hợp đồng](../03-Unit-Test/Hop-dong-mau-100-xe.pdf) có màu tím mận và san hô. [Biên bản](../03-Unit-Test/Bien-ban-mau-100-xe.pdf) dùng xanh biển, xanh ngọc và vàng. Hai cột hiện trạng khi giao và khi trả nằm cạnh nhau, các dòng có phí hư hỏng được tô vàng. Đây là dữ liệu thử, gồm cả nét ký mô phỏng.

Với phiếu trên 3 xe, bảng danh sách xe nằm trong phụ lục cùng tệp PDF. Sau khi cập nhật mã nguồn, khởi động lại máy chủ và tải lại PDF từ phiếu. Các tệp đã tải trước đây giữ nguyên giao diện cũ. Không cần tạo lại đơn hay ký lại.

- Khách xem danh mục, đăng ký, tìm xe khả dụng, tạo phiếu gồm 1–100 xe, áp dụng ưu đãi, theo dõi đơn, hủy khi đủ điều kiện và gửi tin nhắn hỗ trợ.
- Nhân viên lọc phiếu, duyệt hoặc từ chối, xác nhận cọc, giao xe, ghi nhận trả xe và theo dõi đội xe.
- Quản trị viên quản lý người dùng, loại xe, xe, ảnh, nội dung, khuyến mãi, phân công, cấu hình cọc và thống kê.
- Bản bàn giao dùng QR MoMo gốc của Lê Công Huy. Khi demo, chỉ nhập mã giao dịch thử và không chuyển tiền. Phiếu mới thiếu `paymentMethod` sẽ mặc định thu tiền mặt. Ca IT01 kiểm tra việc chặn giao xe trước khi xác nhận cọc.

## 4.3. Chạy mã nguồn

1. Cài Node.js 22.13 trở lên. Kiểm tra phiên bản bằng `node -v`. Phiên bản đã kiểm tra là 24.24.0.
2. Giải nén hoặc tải mã nguồn GitHub, mở thư mục có tệp README và bốn thư mục đánh số.
3. Trên Windows, nhấp đúp `02-Source-Code/START-V4.bat`. Nếu chạy `CHAY-NGAY.bat`, chọn **N** để bỏ qua tải ảnh. Cũng có thể chạy hai lệnh sau trong Terminal từ thư mục gốc.

```sh
cd 02-Source-Code
node server.js
```

4. Truy cập [http://localhost:3000](http://localhost:3000). Máy chủ tự tạo `02-Source-Code/data/vehicle-rental.sqlite` và nạp dữ liệu mẫu. Không cần nhập script SQL Server hoặc cài thư viện ngoài để chạy web.
5. Dùng **Ctrl+C** để dừng. Nếu cổng 3000 đang bận, tại PowerShell trong thư mục mã nguồn, chạy `$env:PORT=3001` rồi `node server.js` và mở [http://localhost:3001](http://localhost:3001).

| Tên đăng nhập | Mật khẩu demo | Vai trò |
|---|---|---|
| an | demo123 | Khách hàng |
| binh | demo123 | Khách hàng thứ hai để kiểm tra quyền riêng tư |
| staff | demo123 | Nhân viên |
| admin | demo123 | Quản trị viên |

Mở từng tab độc lập, không nhân bản tab đã đăng nhập. Mỗi tab lưu mã phiên trong sessionStorage. Khi khởi động lại máy chủ, đăng nhập lại.

## 4.4. Demo với dữ liệu mẫu

| Bước | Thao tác | Kết quả cần thấy |
|---|---|---|
| 1 | Khách `an` vào **Đặt xe**, chọn ngày 10–13/03/2027, bấm **Tìm xe**. Chọn Kia Morning và Hyundai Grand i10. | Phiếu có hai xe, thời gian thuê 3 ngày. |
| 2 | Nhận tại Sân bay Đà Nẵng, trả tại Ga Đà Nẵng. Nhập `GIAM10`, chọn **MoMo QR** và bấm **Xem tạm tính**. | Tạm tính 3.060.000 đ, giảm 306.000 đ, tổng 2.754.000 đ, cọc 826.200 đ. |
| 3 | Bấm **Xác nhận đặt xe**. Thử tìm lại hai xe cùng lịch ở tài khoản `binh`. | Phiếu chờ duyệt, hai xe không còn trống trong khoảng đã đặt. |
| 4 | Khách mở **Đơn của tôi**, bấm **Tôi đã thanh toán**, nhập `DEMO-1` hoặc mã thử chưa dùng rồi gửi. | Phiếu chờ đối soát. Không chuyển tiền thật. |
| 5 | Nhân viên `staff` vào **Quầy giao nhận**, đối chiếu mã thử và bấm **Xác nhận đã nhận cọc**. | Phiếu được duyệt. Khách có thể tải XLSX với số tiền còn lại 1.927.800 đ. |
| 6 | Nhân viên bấm **Giao xe**, nhập tình trạng và lưu, sau đó **Xác nhận đã trả xe** và lập biên bản trả. Kiểm tra lại bằng `admin`. | Xe từ Đang thuê trở về Sẵn sàng. Khách thấy Đã trả xe. |

Nếu dùng tiền mặt, bỏ qua bước báo mã giao dịch. Nhân viên mô phỏng thu cọc tại quầy. Khi chạy lại với dữ liệu khác, chọn hai xe còn trống trong ba ngày và dùng mã giao dịch mới. Tiền cọc và tổng tiền phụ thuộc giá, ưu đãi và cấu hình hiện hành.

### Hợp đồng, giao nhận và trả trễ

1. Khách `an` tạo phiếu. Để demo nhanh, chọn **Tiền mặt tại quầy**. Tại tab khác, `staff` xác nhận đã nhận cọc thử.
2. Khách mở **Đơn của tôi**, nhân viên mở **Quầy giao nhận**. Trên cùng một phiếu, mỗi bên vào **Hợp đồng & biên bản**, tải bản chờ ký để đọc, ký trong khung rồi bấm **Xác nhận ký**. Không dùng chữ ký thật trong buổi demo.
3. Bấm **Cập nhật** để xem chữ ký bên kia. Khi thấy **Đã ký hai bên**, chọn **Tải hợp đồng PDF**. Hệ thống lưu nét ký, tên tài khoản và thời gian. Mỗi bên ký một lần. Chữ ký vẽ tay phục vụ thực hành, chưa tích hợp chứng thư số.
4. Nhân viên bấm **Giao xe**, kiểm tra ngày giao, ghi tình trạng chung. Dùng **Ghi riêng** nếu một xe có vết xước cũ. Chọn **Lưu và giao xe**.
5. Chọn **Xác nhận đã trả xe**. Nhập ngày trả thực tế, ghi tình trạng khi nhận lại, chọn đúng biển số, bấm **Ghi riêng**, nhập mô tả và chi phí phát sinh. Đối chiếu số tiền rồi bấm **Lưu và trả xe**. Trước khi lưu cần kiểm tra hai bên đã ký nếu muốn có bản đủ chữ ký.
6. Cả hai bên có thể vào **Hợp đồng & biên bản → Tải biên bản PDF**. PDF này gồm hiện trạng, phí trễ, hư hỏng và số tiền còn lại. XLSX xác nhận cọc chỉ phản ánh tiền thuê và cọc gốc.

**Quy tắc demo** áp dụng cho cả phiếu. Số ngày trễ bằng số ngày lịch sau ngày hẹn trả, tối thiểu bằng 0. Mỗi ngày trễ tính tổng đơn giá một ngày của các xe trước giảm giá. Cộng phí hư hỏng từng xe vào giá thuê sau giảm và phí trễ, sau đó trừ tiền cọc đã xác nhận. Trả sớm không tự điều chỉnh giá thuê. Phụ phí chỉ phục vụ đối chiếu, không tự thu tiền và không cộng vào thống kê giá thuê gốc.

Phiếu được ký khi đã duyệt hoặc đang thuê. Hệ thống cho phép hoàn thành phiếu chưa ký để giữ quy trình cũ. Khi đó hợp đồng vẫn ghi bản chờ ký. Hai bên không thể ký bổ sung sau khi hoàn tất. Dữ liệu chữ ký nằm trong SQLite, chỉ dùng dữ liệu thử và không tải thư mục `data` lên GitHub.

### Đặt 100 ô tô trên một phiếu

1. Đăng nhập `an` với mật khẩu `demo123`. Mở **Đặt xe**, chọn khoảng ngày trống, để trống giá tối đa rồi bấm **Tìm xe**.
2. Chọn **Chỉ ô tô**. Chọn **Giá cao → thấp** nếu muốn lấy cả 25 siêu xe. Bấm **Chọn nhanh 100 xe**. Bạn có thể bỏ từng xe, chọn thêm hoặc **Bỏ chọn tất cả**.
3. Khi phiếu hiện **100/100**, nhập hoặc ghim điểm nhận và trả xe, thêm `GIAM10` nếu muốn. Chọn **Xem tạm tính → Xác nhận đặt xe**. Toàn bộ xe dùng chung lịch, địa điểm và mã phiếu.
4. Để demo, chọn tiền mặt và dùng tài khoản `staff` xác nhận cọc thử, giao và nhận lại xe. Sau khi xác nhận cọc, có thể tải XLSX để kiểm tra 100 dòng.

Dữ liệu mới có 120 xe, gồm 12 xe máy và 108 ô tô (25 siêu xe). Có 2 xe bảo trì, còn 118 xe sẵn sàng, trong đó có 107 ô tô. Nút chọn nhanh lấy tối đa số xe còn thiếu theo bộ lọc hiện tại. Nếu ít hơn 100, kiểm tra lịch, giới hạn giá, ô tìm kiếm và các bộ lọc. Biển số và giá thuê là dữ liệu giả lập.

**Nâng cấp từ bản cũ.** Dừng máy chủ, sao lưu thư mục `02-Source-Code/data`. Giải nén sang thư mục mới, chép bản sao dữ liệu cũ vào đúng vị trí trước khi chạy lần đầu. Máy chủ bổ sung 90 xe một lần, bỏ qua biển đã tồn tại và giữ phiếu cũ. Vì vậy số xe thực tế có thể khác bộ mẫu nếu bạn đã sửa danh mục. Không cần xóa CSDL hoặc chạy SQL thủ công.

**Ảnh trong gói.** Có 106 ảnh từ Wikimedia Commons và 14 ảnh sản phẩm theo nguồn cũ. Các mẫu bổ sung đều dùng ảnh chụp. Trước khi đưa lên kho công khai, kiểm tra 14 ảnh ghi “chưa xác định”, xin phép hoặc thay bằng ảnh nhóm có quyền sử dụng. Giữ thông tin tác giả và giấy phép từng ảnh trong [bảng nguồn](../02-Source-Code/docs/NGUON-ANH-120-XE.md).

### Chọn địa điểm nhận và trả trên bản đồ

1. Đăng nhập bằng tài khoản khách, chọn **Đặt xe** và tìm **Phiếu đặt xe**. Nhấn **Bản đồ** bên cạnh **Địa điểm nhận xe**.
2. Chọn gợi ý **Ga Đà Nẵng** hoặc chạm vào bản đồ. Kéo ghim A đến đúng chỗ hẹn, điền tên điểm nếu cần rồi nhấn **Lưu điểm nhận xe**.
3. Mở **Bản đồ** của điểm trả. Chọn ghim B hoặc nhấn **Dùng điểm nhận xe** nếu trả cùng chỗ. Nhấn **Lưu điểm trả xe**.
4. Chọn **Xem tạm tính** rồi xác nhận đặt xe. Khách xem lại tại **Đơn của tôi**, nhân viên tại **Quầy giao nhận**, quản trị viên tại **Phiếu đặt**. Nhấn **Xem bản đồ** hoặc **Google Maps** ở từng điểm.
5. Để sửa tên mà vẫn giữ ghim, mở lại bản đồ rồi sửa **Tên điểm hẹn**. Sửa trực tiếp trong ô địa chỉ hoặc bấm **Bỏ ghim** sẽ chuyển về nhập tay.

Bản đồ nền cần Internet. Tính năng **Vị trí của tôi** cần localhost hoặc HTTPS và quyền định vị. Khi cập nhật, dừng máy chủ và sao lưu thư mục data trước khi chép bản mới. Giữ tệp SQLite cũ để ứng dụng tự bổ sung các cột tọa độ. Nhấn Ctrl+F5 sau khi khởi động lại.

## 4.5. Kiểm thử và giới hạn

Tại `02-Source-Code`, dùng PowerShell như sau. Trên Linux hoặc macOS, thay `npm.cmd` bằng `npm`.

```powershell
npm.cmd run test:offline
# Ba lệnh sau dành cho Jest. Lần cài thư viện cần mạng.
npm.cmd ci
npm.cmd test
npm.cmd run coverage
```

[Kết quả và hướng dẫn tái lập](../03-Unit-Test/Unit-Test.md) ghi nhận 130/130 ca Node và 20/20 ca Jest. Phần đo độ bao phủ giới hạn ở hàm đặt một xe trong `src/booking.js`.

- Bản demo chạy cục bộ, dùng tài khoản thử và mã phục hồi một lần. Không dùng giấy tờ thật hoặc đưa cơ sở dữ liệu cá nhân lên GitHub.
- Nhân viên xác nhận cọc thủ công. Hệ thống không tự động xác minh giao dịch MoMo hoặc hoàn tiền. Phiếu XLSX là chứng từ nội bộ.
- Có 120 ảnh mẫu lưu sẵn. Xem [nguồn ảnh và điều khoản](../02-Source-Code/docs/NGUON-ANH-120-XE.md). Dừng máy chủ trước khi sao lưu thư mục `data` và ảnh cục bộ.
