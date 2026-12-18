# Nhóm 03 · Vehicle Rental VR3

**Xây dựng mô-đun thương mại điện tử – Đặt hàng trong hệ thống thuê xe**  
Công nghệ phần mềm (31231016) · Lớp 24cnTT1-2627 · TS. Vũ Thị Trà  
Phiên bản 1.5.0 · 18/12/2026

Khách có thể đặt tối đa 100 xe trên một phiếu, dùng mã giảm giá và theo dõi tiền cọc. Nhân viên xử lý giao trả, còn quản trị viên quản lý đội xe và nội dung website.

| Thành phần | Tài liệu và mã nguồn |
|---|---|
| 01. Requirement & Design | [26 yêu cầu, quy tắc nghiệp vụ, thiết kế và API](01-Requirement-Design/Requirement-Design.md) · [Sơ đồ SQLite](01-Requirement-Design/So-do-19-bang.md) |
| 02. Source Code | [Cấu trúc mã nguồn](02-Source-Code/README.md) · [Máy chủ](02-Source-Code/server.js) · [Cơ sở dữ liệu](02-Source-Code/database/) |
| 03. Unit Test | [Đặc tả và kết quả](03-Unit-Test/Unit-Test.md) · [Mã kiểm thử](02-Source-Code/tests/) · [Kết quả Node](03-Unit-Test/ket-qua-kiem-thu.txt) · [Kết quả Jest](03-Unit-Test/coverage.txt) |
| 04. Release Notes | [Phân công, tỷ lệ đóng góp, cách chạy và kịch bản demo](04-Release-Notes/Release-Notes.md) |

[Báo cáo tổng hợp 26 trang (.docx)](Nhom03_VR3_Xay_dung_mo_dun_thuong_mai_dien_tu.docx)

[4 sơ đồ UML và ma trận 26 yêu cầu](01-Requirement-Design/VR3_So_Do_Va_Ma_Tran.pdf) · [Mã kiểm thử theo yêu cầu](03-Unit-Test/Ma-tran-truy-vet.md) · [Kiểm tra giao diện](03-Unit-Test/Kiem-tra-giao-dien.md)

## Khởi động nhanh

Cài Node.js từ 22.13 trở lên. Trên Windows, mở thư mục [02-Source-Code](02-Source-Code/) rồi nhấp đúp **START-V4.bat**. Nếu dùng Terminal, chạy từ thư mục gốc của kho như sau.

```sh
cd 02-Source-Code
node server.js
```

Mở [http://localhost:3000](http://localhost:3000). Dùng `an` hoặc `binh` cho khách hàng, `staff` cho nhân viên, `admin` cho quản trị viên. Mật khẩu chung là `demo123`. Giữ cửa sổ máy chủ mở, dùng Ctrl+C để dừng.

**Chỉ dùng dữ liệu thử.** QR MoMo của Lê Công Huy là mã nhận tiền thật. Khi demo, không chuyển tiền. Website dùng SQLite tích hợp, tự tạo dữ liệu 120 xe khi khởi động lần đầu.

## Đặt 100 ô tô trên một phiếu

1. Đăng nhập `an` với mật khẩu `demo123`. Mở **Đặt xe**, chọn khoảng ngày trống, để trống giá tối đa rồi bấm **Tìm xe**.
2. Chọn **Chỉ ô tô**. Chọn **Giá cao → thấp** nếu muốn lấy cả 25 siêu xe. Bấm **Chọn nhanh 100 xe**. Bạn có thể bỏ từng xe, chọn thêm hoặc **Bỏ chọn tất cả**.
3. Khi phiếu hiện **100/100**, nhập hoặc ghim điểm nhận và trả xe, thêm `GIAM10` nếu muốn. Chọn **Xem tạm tính → Xác nhận đặt xe**. Toàn bộ xe dùng chung lịch, địa điểm và mã phiếu.
4. Để demo, chọn tiền mặt và dùng tài khoản `staff` xác nhận cọc thử, giao và nhận lại xe. Sau khi xác nhận cọc, có thể tải XLSX để kiểm tra 100 dòng.

Dữ liệu mới có 120 xe, gồm 12 xe máy và 108 ô tô (25 siêu xe). Có 2 xe bảo trì, còn 118 xe sẵn sàng, trong đó có 107 ô tô. Nút chọn nhanh lấy tối đa số xe còn thiếu theo bộ lọc hiện tại. Nếu ít hơn 100, kiểm tra lịch, giới hạn giá, ô tìm kiếm và các bộ lọc. Biển số và giá thuê là dữ liệu giả lập.

Xem [nguồn 120 ảnh](02-Source-Code/docs/NGUON-ANH-120-XE.md) và [kết quả đặt 100 ô tô](03-Unit-Test/100-xe.txt).

## Điểm nhận và trả xe

Trong **Đặt xe → Phiếu đặt xe**, nhấn **Bản đồ** cạnh mỗi ô. Chọn vị trí rồi lưu ghim A (nhận) và B (trả). Nhập tay vẫn dùng được khi không có Internet. Xem [hướng dẫn và cách cập nhật dữ liệu](04-Release-Notes/Release-Notes.md). Thư viện Leaflet đã có sẵn trong gói.

## Hợp đồng và biên bản

Sau khi duyệt, khách và nhân viên chọn **Hợp đồng & biên bản** trên phiếu để ký và tải PDF. Nhân viên lập biên bản khi giao và trả xe. [Hướng dẫn theo vai trò](04-Release-Notes/Release-Notes.md) · [Hợp đồng mẫu](03-Unit-Test/Hop-dong-mau-100-xe.pdf) · [Biên bản mẫu](03-Unit-Test/Bien-ban-mau-100-xe.pdf). Hai PDF dùng nét vẽ thử của tài khoản mẫu.

## Kiểm thử

Trong thư mục `02-Source-Code`, chạy `npm run test:offline` (PowerShell dùng `npm.cmd run test:offline`). Kết quả ngày 18/12/2026 đạt **130/130 ca**. Jest chạy lại 20 kịch bản đơn vị và đạt **20/20**. Độ bao phủ 100% chỉ áp dụng cho `src/booking.js`.

Kịch bản đã thử trên Chromium gồm đặt hai xe và đặt 100 ô tô, giảm giá, xác nhận cọc giả lập, giao và trả xe, tải chứng từ XLSX và kiểm tra màn hình tổng quan quản trị.
