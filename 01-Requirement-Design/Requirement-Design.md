# 1. Requirement & Design

## 1.1. Bài toán và chức năng đặt xe

Khách hàng chọn khoảng thời gian, loại xe và giá thuê; hệ thống chỉ trả xe phù hợp và kiểm tra lại lịch khi xác nhận đặt. Nhân viên quản lý vòng đời phiếu; quản trị viên duy trì dữ liệu và chính sách. Mục tiêu là tránh trùng lịch, tính đúng chi phí và bảo toàn lịch sử.

Bảng 1.1. User Story và tiêu chí nghiệm thu của nghiệp vụ đặt xe

| Mã | Vai trò – chức năng | Tiêu chí nghiệm thu |
| --- | --- | --- |
| US01 | Khách – tìm xe trống | Lọc ngày, loại, giá; loại xe bảo trì và xe trùng lịch. |
| US02 | Khách – xem chi tiết | Hiển thị tên, hãng, số chỗ, giá và lịch bận. |
| US03 | Khách – tạo phiếu | Ngày, địa điểm hợp lệ; xe trống; mã tự sinh, Chờ duyệt. |
| US04 | Khách – đặt nhiều xe | Chọn 1–100 xe khác nhau trên một phiếu. |
| US05 | Khách – khuyến mãi | Mã tồn tại, đang áp dụng, đúng thời hạn. |
| US06 | Khách – báo giá | Tính số ngày, thành tiền, giảm giá và tiền cọc. |
| US07 | Khách – lịch sử | Chỉ xem phiếu của tài khoản hiện tại. |
| US08 | Khách – hủy phiếu | Hủy đúng trạng thái và chính sách; giải phóng lịch. |
| US09 | Nhân viên – danh sách | Lọc phiếu theo trạng thái, ngày nhận, mã phiếu. |
| US10 | Nhân viên – duyệt/từ chối | Ghi người xử lý, lý do nếu có; chuyển đúng trạng thái. |
| US11 | Nhân viên – giao/trả | Đã duyệt → Đang thuê → Hoàn thành. |
| US12 | Admin – khuyến mãi | CRUD; mã không trùng, 0–100%; mã đã dùng chỉ ngừng áp dụng. |
| US22 | Khách – tự đăng ký | Tên đăng nhập và CCCD duy nhất, dữ liệu hợp lệ, chỉ tạo quyền khách hàng. |

Các US01–US12 là phạm vi nghiệp vụ chính. Mọi thao tác tạo, hủy hoặc chuyển trạng thái phải kiểm tra quyền ở máy chủ, không chỉ ẩn nút trên giao diện.

## 1.2. Chức năng quản trị và yêu cầu phi chức năng

Quản trị viên quản lý các mục chính gồm Tổng quan, Xe, Loại xe, Khách hàng, Nhân viên, Phiếu đặt, Khuyến mãi và Cài đặt. US13–US21 mô tả các chức năng hỗ trợ vận hành sản phẩm hiện tại.

Bảng 1.2. User Story của quản trị viên

| Mã | Chức năng của quản trị viên | Tiêu chí nghiệm thu |
| --- | --- | --- |
| US13 | Tổng quan | Số xe, khách, nhân viên, phiếu; giá trị phiếu hoàn thành theo tháng; lượt dùng mã. |
| US14 | Quản lý xe | Thêm, sửa, xóa; biển số duy nhất, giá không âm, loại hợp lệ; bảo vệ xe có lịch sử. |
| US15 | Quản lý loại xe | Thêm, sửa, xóa; số chỗ 1–60; không xóa loại đang có xe. |
| US16 | Quản lý khách hàng | Tạo/sửa tài khoản, khóa/mở, đổi mật khẩu, xem lịch sử; CCCD không trùng. |
| US17 | Quản lý nhân viên | Tạo/sửa/xóa hoặc khóa; phân quyền staff/admin; bảo vệ tài khoản hệ thống. |
| US18 | Quản lý phiếu đặt | Xem tất cả, phân công người xử lý, duyệt/từ chối/giao/trả/hủy hợp lệ. |
| US19 | Cài đặt hệ thống | Cọc 0–100%, ngày tối thiểu 1–30, địa điểm mặc định, chính sách hủy. |
| US20 | Ảnh và mô tả xe | Tối đa 3 ảnh JPG/PNG/WebP; lưu dữ liệu ảnh và cho khách xem. |
| US21 | Nhật ký quản trị | Theo dõi người thao tác, hành động, đối tượng, thời gian. |

### 1.2.1. Yêu cầu phi chức năng

Bảng 1.3. Yêu cầu chất lượng

| Tiêu chí | Yêu cầu |
| --- | --- |
| Dễ sử dụng | Giao diện tiếng Việt, phản hồi lỗi rõ ràng, ảnh không bị kéo giãn. |
| Toàn vẹn | Kiểm tra đầu vào, khóa ngoại, giao dịch khi tạo phiếu; lưu giá tại lúc đặt. |
| Bảo mật | Mật khẩu băm scrypt có salt; phiên riêng theo tab; phân quyền phía server. |
| Khả năng chạy | Node.js 22.13 trở lên, SQLite cục bộ; không cần npm install để chạy web. |
| Khả năng bảo trì | Tách nghiệp vụ, quản trị, giao diện, danh mục ảnh và kiểm thử. |

## 1.3. Thiết kế hệ thống

### 1.3.1. Kiến trúc, phân quyền và vòng đời phiếu

Kiến trúc logic ba tầng: trình duyệt gửi JSON qua HTTP; máy chủ xác thực và gọi tầng nghiệp vụ; SQLite lưu dữ liệu. Ảnh có thể đến từ tệp cục bộ, ảnh do admin nhập hoặc nguồn trực tuyến đã cấu hình.

Bảng 1.4. Kiến trúc ứng dụng

| Giao diện | Xử lý nghiệp vụ | Dữ liệu |
| --- | --- | --- |
| HTML/CSS/JavaScript<br>app.js, photo-catalog.js | server.js<br>service.js, admin.js, commerce.js, content.js, xlsx.js | SQLite<br>schema.sql, seed*.sql; ảnh cục bộ |

Bảng 1.5. Ma trận phân quyền

| Chức năng | Khách | Nhân viên | Admin |
| --- | --- | --- | --- |
| Tìm xe, báo giá, đặt xe | Có | Không | Không |
| Lịch sử phiếu cá nhân, hủy hợp lệ | Có | Không | Không |
| Xem toàn bộ phiếu | Không | Có | Có |
| Duyệt, từ chối, giao và trả xe | Không | Có | Có |
| Phân công nhân viên | Không | Không | Có |
| Quản lý xe, loại xe, tài khoản | Không | Không | Có |
| Khuyến mãi, cài đặt, thống kê | Không | Không | Có |

### 1.3.2. Vòng đời phiếu đặt xe

Bảng 1.6. Chuyển trạng thái được phép

| Từ trạng thái | Hành động → trạng thái mới | Vai trò |
| --- | --- | --- |
| Chờ duyệt | approve → Đã duyệt; reject → Đã hủy | staff/admin |
| Chờ duyệt / Đã duyệt | cancel → Đã hủy | Khách sở hữu (theo cấu hình); admin |
| Đã duyệt | handover → Đang thuê (xe sẵn sàng và cọc đã xác nhận) | staff/admin |
| Đang thuê | return → Hoàn thành | staff/admin |
| Hoàn thành / Đã hủy | Không chuyển tiếp | Không có |

Phiếu đã hủy hoặc hoàn thành không giữ lịch; không được nhảy bước. Hủy phiếu đã duyệt của khách phụ thuộc cấu hình; khi trả xe, giao diện hiển thị Đã trả xe tương ứng giá trị Hoàn thành trong SQLite.

## 1.4. Sơ đồ cơ sở dữ liệu quan hệ

Sau khởi tạo, SQLite có **19 bảng ứng dụng**. [Sơ đồ đầy đủ và khóa ngoại](So-do-19-bang.md) mô tả cấu trúc tại ngày bàn giao. Hình dưới trình bày 11 bảng cốt lõi của thiết kế ban đầu.

![Sơ đồ quan hệ cơ sở dữ liệu gồm 11 bảng](So-do-CSDL.png)

Hình 1.1. Sơ đồ 11 bảng cốt lõi trước khi bổ sung chức năng

Bảng 1.7. Các quan hệ chính

| Bảng cha | Quan hệ | Bảng con |
| --- | --- | --- |
| KHACH_HANG / NHAN_VIEN / KHUYEN_MAI | 1:N | PHIEU_DAT_XE |
| LOAI_XE | 1:N | XE |
| PHIEU_DAT_XE / XE | 1:N | CHI_TIET_DAT_XE |
| XE | 1:0..1 | XE_MEDIA |
| KHACH_HANG / NHAN_VIEN | Logic theo Role | TAI_KHOAN |

## 1.5. Từ điển dữ liệu và ràng buộc

SQLite sử dụng INTEGER, TEXT và REAL. Giá tiền lưu bằng đồng Việt Nam; ngày lưu dạng ISO. Script schema.sql tạo bảy bảng nghiệp vụ, các mô-đun quản trị, đặt cọc và quản lý nội dung tạo thêm mười bảng. Script SQL Server chỉ dùng tham khảo, không phải CSDL đang chạy.

Bảng 1.8. Từ điển 19 bảng

| Bảng | Thuộc tính chính | Ràng buộc |
| --- | --- | --- |
| KHACH_HANG | MaKH, HoTen, SDT, Email, CCCD, SoGPLX, DiaChi | PK MaKH; CCCD duy nhất. |
| NHAN_VIEN | MaNV, HoTen, SDT | PK MaNV. |
| LOAI_XE | MaLoai, TenLoai, SoCho | PK MaLoai; SoCho > 0. |
| XE | MaXe, BienSo, TenXe, HangXe, MaLoai, GiaThueNgay, TrangThai, MauSac, NhomXe, NoiBat | PK MaXe; FK MaLoai; biển số duy nhất; giá ≥ 0. |
| KHUYEN_MAI | MaKM, MaCode, PhanTram, NgayBatDau, NgayKetThuc, TrangThai | PK MaKM; mã duy nhất; 0–100%; ngày hợp lệ. |
| PHIEU_DAT_XE | MaPDX, MaKH, MaNV, MaKM, NgayDat, NgayNhan, NgayTra, DiaDiemNhan, DiaDiemTra, ViDoNhan, KinhDoNhan, ViDoTra, KinhDoTra, TienCoc, TongTien, TrangThai, GhiChu | PK MaPDX tự tăng; FK MaKH/MaNV/MaKM; ngày trả ≥ ngày nhận. |
| CHI_TIET_DAT_XE | MaPDX, MaXe, DonGia, SoNgay, ThanhTien | PK ghép (MaPDX, MaXe); FK; thành tiền = đơn giá × số ngày. |
| TAI_KHOAN | Username (PK), PasswordHash, Role, PersonId, Active | PersonId liên hệ logic đến khách hoặc nhân viên tùy Role. |
| XE_MEDIA | MaXe (PK, FK), MoTa, Anh1–Anh3 | XE 1 : 0..1 XE_MEDIA; lưu ảnh và mô tả. |
| CAI_DAT | Id (PK), DepositRate, Pickup, Dropoff, MinDays, CancelApproved | Một bản ghi cài đặt; không tính lại tiền của phiếu cũ. |
| ADMIN_LOG | Id (PK), Actor, Action, Target, At | Lưu nhật ký quản trị, không lưu mật khẩu. |
| VR_PAYMENT | MaPDX, Method, State, Ref, PaidAt, ConfirmedBy | MaPDX là PK và FK trỏ đến phiếu. |
| VR_CHAT | Id, MaKH, Sender, Body, At | PK Id, FK MaKH trỏ đến khách. |
| VR_NOTICE | Id, Recipient, Body, At | PK Id, người nhận xác định bởi ứng dụng. |
| VR_RECOVERY | Username, CodeHash, BoundHash | PK và FK Username, lưu mã đã băm. |
| WEB_CONTENT | Id, Kind, Title, Category, Body, Image, Target, Position, Published | PK Id, loại nội dung thuộc sáu nhóm hợp lệ. |
| WEB_CONTENT_INIT | Id, BannerRefresh | Id = 1, ghi nhận khởi tạo và cập nhật banner. |
| VR_CONTRACT | MaPDX, Snapshot, CustomerSign, StaffSign | MaPDX là PK và FK. Nội dung cố định từ chữ ký đầu tiên. |
| VR_INSPECTION | MaPDX, Kind, Report | PK gồm MaPDX và Kind, mỗi lượt giao hoặc trả lưu một lần. |

Các ràng buộc chính: biển số và CCCD duy nhất, mã phiếu tự tăng, giá không âm, chi tiết có khóa ghép, ngày trả không trước ngày nhận. TAI_KHOAN có UNIQUE(Role, PersonId) nhưng không có FK vật lý theo vai trò. Chỉ mục theo mã xe và khoảng ngày hỗ trợ kiểm tra lịch.

### Tệp khởi tạo dữ liệu

- [SQLite schema](../02-Source-Code/database/schema.sql)
- [Dữ liệu mẫu](../02-Source-Code/database/seed.sql) và [danh mục xe](../02-Source-Code/database/seed-doi-xe-mo-rong.sql)
- [Bảng quản trị và khởi tạo](../02-Source-Code/src/admin.js)
- [Script SQL Server tham khảo](../02-Source-Code/database/sqlserver-thiet-ke-goc.sql)

### Đăng ký khách hàng (US22)
POST `/api/register` công khai: họ tên, SĐT 10 số, CCCD 12 số, email tùy chọn, tên đăng nhập 3–40 ký tự, mật khẩu 6–128 ký tự và xác nhận. Lưu KHACH_HANG và TAI_KHOAN trong một giao dịch; băm scrypt; quyền customer cố định. Trả 201 hoặc 400. Đăng nhập sau khi đăng ký.

## 1.6. Xử lý đặt xe và tiền cọc

1. Khách chọn xe, ngày và địa điểm. Hệ thống kiểm tra từng xe, loại bỏ xe bảo trì, đang thuê hoặc trùng lịch. Hai khoảng giao nhau nếu ngày nhận cũ ≤ ngày trả mới và ngày trả cũ ≥ ngày nhận mới. Ngày trả trùng ngày nhận kế tiếp vẫn bị chặn.
2. Số ngày tính tiền bằng số ngày chênh lệch giữa hai mốc, tối thiểu một ngày. Tạm tính bằng tổng đơn giá từng xe nhân số ngày. Tổng tiền bằng tạm tính sau giảm giá, làm tròn đến đồng. Tiền cọc bằng tổng tiền nhân tỷ lệ cọc và làm tròn đến đồng.
3. Máy chủ kiểm tra lại lịch trong giao dịch SQLite, lưu phiếu, chi tiết và bản ghi đặt cọc. Nếu có lỗi, giao dịch được hoàn tác. Bỏ trống phương thức sẽ mặc định thu tại quầy. Giá đã ghi trên phiếu không thay đổi khi quản trị viên sửa giá xe.
4. Trạng thái cọc độc lập với trạng thái phiếu. Nhân viên xác nhận cọc sẽ đồng thời duyệt phiếu đang chờ. Duyệt phiếu riêng vẫn cần kiểm tra trạng thái cọc trước khi giao xe.

| Phương thức | Chuyển trạng thái cọc |
|---|---|
| Tiền mặt | `pending` → nhân viên xác nhận → `paid` |
| MoMo QR | `pending` → khách gửi mã → `reported` → nhân viên xác nhận → `paid`. Nếu từ chối mã, cọc trở về `pending`. |
| Cọc bằng 0 | Khởi tạo ở `paid`. Phiếu vẫn cần được duyệt. |

QR MoMo tĩnh của Lê Công Huy có thể nhận tiền thật. Hệ thống không tự xác minh giao dịch, nhân viên phải đối soát thủ công. Khi demo, không chuyển tiền. Chứng từ XLSX được cấp sau khi cọc có trạng thái `paid`. Hệ thống chặn hủy hoặc từ chối phiếu có cọc dương đang đối soát hoặc đã nhận. Phần hoàn tiền cần xử lý riêng.

## 1.7. API và phân quyền

Giao diện gửi `tabSession: true` khi đăng nhập, lưu token riêng trong sessionStorage và dùng Bearer khi gọi API. API vẫn hỗ trợ cookie cho các yêu cầu đăng nhập không bật phiên theo tab. Phiên có thời hạn 8 giờ và mất hiệu lực khi máy chủ khởi động lại.

| Phương thức và đường dẫn | Quyền và kết quả |
|---|---|
| `POST /api/login` | Xác thực tài khoản, tạo phiên. |
| `GET /api/vehicles` | Khách tìm xe theo lịch, loại và khoảng giá. |
| `POST /api/quote` | Khách gửi danh sách xe và lịch, nhận báo giá. |
| `POST /api/orders` | Khách tạo phiếu. Trả 201 nếu thành công, 400 khi lịch trùng. |
| `GET /api/orders` | Khách xem phiếu cá nhân. Nhân viên và quản trị viên xem các phiếu theo bộ lọc. |
| `POST /api/orders/:id/payment` | Chủ phiếu gửi mã giao dịch. Nhân viên hoặc quản trị viên xác nhận hoặc từ chối. |
| `GET /api/orders/:id/invoice` | Chủ phiếu, nhân viên hoặc quản trị viên tải XLSX sau xác nhận cọc. |
| `PATCH /api/orders/:id/status` | Hủy, duyệt, từ chối, giao và trả theo quyền và trạng thái phiếu. |
| `GET /api/fleet` | Nhân viên và quản trị viên tra cứu tình trạng xe. |
| `GET /api/notices`, `GET /api/chat`, `POST /api/chat` | Đọc thông báo, đọc và gửi tin nhắn hỗ trợ trong phạm vi được phép. |
| `POST /api/password/recovery`, `POST /api/password/reset` | Cấp mã khi đã xác thực mật khẩu hiện tại. Mã dùng một lần để đặt lại mật khẩu và vô hiệu phiên cũ. |

## 1.8. Nội dung website

| Mục | Tiêu chí nghiệm thu |
|---|---|
| 01 Trang chủ | Khách chưa đăng nhập xem banner, tìm xe theo ngày, thương hiệu, xe nổi bật, ưu đãi. Admin CRUD banner/menu, sắp thứ tự và ẩn/hiện. |
| 02 Giới thiệu | Bài viết giới thiệu, năng lực dự án, 5 thành viên và ảnh avatar; Admin CRUD và tải ảnh. |
| 03 Sản phẩm | Danh mục xe và chi tiết; lọc hãng/loại/màu/nhóm/giá/lịch; Admin sửa xe, ảnh, trạng thái, xe nổi bật. |
| 04 Dịch vụ | Danh mục theo chuyên mục, nội dung và ảnh; Admin CRUD. Dịch vụ tài xế chỉ tư vấn. |
| 05 Tin tức | Bài viết theo chuyên mục, xem chi tiết; Admin CRUD, ảnh, trạng thái công khai. |

Dữ liệu: `WEB_CONTENT` (Id, Kind, Title, Category, Body, Image, Target, Position, Published) và `WEB_CONTENT_INIT` đánh dấu seed một lần. Bảng `XE` thêm MauSac, NhomXe, NoiBat bằng migration bảo toàn dữ liệu. API GET `/api/public/content`, `/api/public/catalog`, `/api/public/types`, `/api/public/promos`; chỉ Admin có quyền GET/POST/PUT/DELETE `/api/admin/content`. Các API đặt xe/tiền cọc và quy tắc phân quyền cũ không thay đổi.

## 1.9. Chọn điểm hẹn trên bản đồ (US03, US07, US09, US18)

Khách có thể nhập địa chỉ, dùng bản đồ cho một điểm hoặc cả hai. Ghim A chỉ điểm nhận, ghim B chỉ điểm trả. Trong hộp thoại, khách có thể chọn địa danh gợi ý, bấm lên bản đồ, kéo ghim, đặt ghim giữa khung hoặc cấp quyền sử dụng vị trí thiết bị. Đóng hộp thoại mà chưa lưu sẽ giữ lựa chọn trước đó.

- Leaflet 1.9.4 hiển thị bản đồ nền OpenStreetMap. Các địa danh là điểm tham khảo. Người dùng kiểm tra và điều chỉnh vị trí hẹn trước khi lưu. Không tự suy ra số nhà từ tọa độ.
- Khi lưu, khách có thể đặt tên điểm hẹn. Nếu để trống, tọa độ sẽ được dùng làm tên. Sửa địa chỉ ngoài hộp thoại sẽ xóa ghim của ô tương ứng. Thay đổi tọa độ làm mất hiệu lực báo giá cũ.
- Hai API `POST /api/quote` và `POST /api/orders` nhận hai cặp tùy chọn `ViDoNhan, KinhDoNhan` và `ViDoTra, KinhDoTra`. Mỗi cặp phải có đủ hai số hữu hạn hoặc cùng để trống. Vĩ độ từ −90 đến 90, kinh độ từ −180 đến 180. Tọa độ không tham gia tính giá.
- SQLite bổ sung bốn cột REAL cho bảng PHIEU_DAT_XE khi cần. Phiếu cũ giữ địa chỉ và có tọa độ NULL. `GET /api/orders` trả các điểm đã lưu theo quyền xem phiếu.
- Chủ phiếu, nhân viên và quản trị viên có thể xem lại điểm hẹn hoặc chủ động mở Google Maps. Khi mở bản đồ, trình duyệt tải ảnh theo vùng từ OpenStreetMap. Tọa độ được gửi đến Google Maps khi nhấp liên kết tương ứng.

### Đặt tối đa 100 xe (US04)

- Giao diện giữ các xe theo mã duy nhất. Chọn nhanh bổ sung theo thứ tự đang hiển thị cho đến khi đủ 100 hoặc hết kết quả. Khách có thể lọc riêng ô tô hoặc siêu xe. Thay đổi lựa chọn yêu cầu xem lại báo giá.
- `POST /api/quote` và `POST /api/orders` nhận `MaXeList` có từ 1 đến 100 mã khác nhau. Kiểm tra lại từng xe khi ghi phiếu trong giao dịch SQLite. Trả lỗi nếu xe không tồn tại, trùng, bảo trì, đang thuê hoặc đã có lịch hiệu lực giao nhau.
- Một bản ghi PHIEU_DAT_XE liên kết 1–100 bản ghi CHI_TIET_DAT_XE. Mỗi dòng lưu đơn giá × số ngày. Áp dụng ưu đãi trên tổng các dòng rồi tính tiền cọc. Toàn bộ phiếu dùng một phương thức cọc, hai điểm hẹn và một lần giao trả. Nếu có lỗi thì hủy giao dịch, không giữ một phần danh sách.
- Tệp [seed-120-xe.sql](../02-Source-Code/database/seed-120-xe.sql) tạo thêm 90 ô tô. Dữ liệu mới có 12 xe máy, 20 ô tô 4 chỗ, 13 ô tô 7 chỗ, 25 siêu xe, 3 ô tô 2 chỗ khác và 47 ô tô 5 chỗ. Ảnh quản trị được ưu tiên rồi đến ảnh cục bộ trong `public/fleet`.

## 1.10. Hợp đồng và biên bản giao trả

| Mã | Người thực hiện | Điều kiện nghiệm thu |
|---|---|---|
| US23 | Chủ phiếu, nhân viên hoặc quản trị viên | Đọc nội dung trước khi ký. Lưu riêng hai nét ký, không cho ký đè. PDF nhiều trang nêu rõ trạng thái đủ hoặc thiếu chữ ký. |
| US24 | Nhân viên, quản trị viên | Khi giao và trả, nhập ngày thực tế, tình trạng chung và ghi riêng từng xe. Chủ phiếu xem lại biên bản và tải PDF. |
| US25 | Nhân viên, quản trị viên | Ghi hư hỏng theo xe có trong phiếu, không lặp xe, yêu cầu mô tả và tiền nguyên không âm. Không tự tính phí cho vết xước cũ. |
| US26 | Hệ thống tính, hai bên đối chiếu | Phí trễ bằng số ngày quá hạn nhân tổng đơn giá một ngày trước giảm. Hiển thị giá thuê, hai phụ phí, cọc và số còn lại. |

Mỗi hồ sơ dùng mã phiếu hiện có. Máy chủ kiểm tra quyền sở hữu trước khi đọc, tải và ký. Các thao tác chuyển trạng thái, cập nhật xe và lưu biên bản chung một giao dịch. Nếu có lỗi thì hoàn tác toàn bộ. Việc tính phụ phí ở giao diện là tạm tính. Máy chủ kiểm tra lại từ dữ liệu gốc.

| Phương thức | Đường dẫn | Xử lý |
|---|---|---|
| GET | `/api/orders/:id/records` | Nội dung, mã phiên bản, chữ ký và biên bản của phiếu đã duyệt, đang thuê hoặc hoàn thành. |
| POST | `/api/orders/:id/sign` | Nhận version và lines. Phiên đăng nhập xác định bên ký. Trả 409 nếu đã ký, sai phiên bản hoặc không còn được ký. |
| GET | `/api/orders/:id/contract.pdf` | Xuất hợp đồng ghi rõ trạng thái chữ ký. |
| PATCH | `/api/orders/:id/status` | handover hoặc return kèm report gồm date, note và items. Mỗi mục riêng gồm MaXe, detail và fee. |
| GET | `/api/orders/:id/inspection.pdf` | Xuất các lượt đã lưu. Trả 409 nếu chưa lập biên bản. |

Để tương thích yêu cầu cũ không gửi report, máy chủ dùng ngày dự kiến, ghi rõ chưa ghi nhận hiện trạng chi tiết và không giả định hư hỏng. Biểu mẫu mới yêu cầu ngày, ghi chú chung và chỉ cho điền phí hư hỏng khi trả xe. Dữ liệu lịch sử không tự sinh chữ ký hay biên bản cho giao dịch đã hoàn thành.

## 1.11. Sơ đồ và truy vết

[PDF phóng to 4 sơ đồ và ma trận](VR3_So_Do_Va_Ma_Tran.pdf) · [Tra cứu từng mã kiểm thử](../03-Unit-Test/Ma-tran-truy-vet.md)

### Use Case

![Use Case](UML-1.png)

### Activity

![Activity](UML-2.png)

### Sequence

![Sequence](UML-3.png)

### Class Diagram

![Class Diagram](UML-4.png)
