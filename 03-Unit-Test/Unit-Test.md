# 3. Unit Test

## 3.1. Tổng hợp kết quả kiểm thử

Ngày 18/12/2026, chạy `npm run test:offline` trên Node.js v24.24.0 với dữ liệu thử. Trong 130 ca, 20 ca đơn vị kiểm tra hàm `createBooking` bằng đối tượng giả lập. Các ca còn lại kiểm tra nghiệp vụ, dữ liệu SQLite, API, danh mục và tài nguyên.

Bảng 3.1. Kết quả chạy thực tế

| Nhóm kiểm thử | Số ca | PASS | FAIL |
| --- | --- | --- | --- |
| Unit Test hàm đặt xe (UT01–UT20) | 20 | 20 | 0 |
| Nghiệp vụ SQLite (FT01–FT32) | 32 | 32 | 0 |
| Tích hợp HTTP (IT01) | 1 | 1 | 0 |
| Danh mục, cọc, lọc và API (V01–V16) | 16 | 16 | 0 |
| Quản trị (A01–A16) | 16 | 16 | 0 |
| Ảnh và biển số (P01–P12) | 12 | 12 | 0 |
| Tài khoản (R01–R08) | 8 | 8 | 0 |
| Cọc và hỗ trợ (C01–C02) | 2 | 2 | 0 |
| Đội xe (FLEET01) | 1 | 1 | 0 |
| Quản lý nội dung (CMS01–CMS04) | 4 | 4 | 0 |
| Bản đồ nhận và trả xe (MAP01–MAP05) | 5 | 5 | 0 |
| Phiếu 100 xe và dữ liệu (BULK01–BULK05) | 5 | 5 | 0 |
| Đồng thời, PDF và giao trả (RACE01, DOC01–04, BB01–03) | 8 | 8 | 0 |
| **Tổng cộng** | **130** | **130** | **0** |

[Log Node](ket-qua-kiem-thu.txt) · [Log Jest](jest.txt) · [Báo cáo độ bao phủ](coverage.txt) · [Kết quả API](api.txt) · [Kết quả Chromium](trinh-duyet.txt)

Jest chạy cùng 20 kịch bản UT01–UT20 và đạt 20/20. Không cộng trùng vào 130 ca. Jest chỉ thu thập độ bao phủ của `src/booking.js`, đạt 100% câu lệnh, nhánh, hàm và dòng. API đặt nhiều xe sử dụng `src/service.js`.

## 3.2. Đặc tả 20 ca Unit Test

Bộ kiểm thử Mock kiểm tra hàm createBooking(input, db). Mã phiếu 100 ở UT01 là giá trị giả lập; UT18–UT20 kiểm tra giá trị trả về thay đổi. Các ca không tác động dữ liệu người dùng.

Bảng 3.2. Đầu vào, kết quả mong đợi và thực tế

| Mã | Đầu vào / điều kiện | Kết quả mong đợi | Thực tế |
| --- | --- | --- | --- |
| UT01 | Mặc định | Phiếu 100, Chờ duyệt, 600.000 đ; lưu 1 lần | PASS |
| UT02 | Ngày trả = ngày nhận | 300.000 đ | PASS |
| UT03 | Trả 30/11/2026 | Lỗi ngày trả; không lưu | PASS |
| UT04 | Ngày nhận abc | Lỗi ngày; không lưu | PASS |
| UT05 | Ngày nhận 30/02/2026 | Lỗi ngày; không lưu | PASS |
| UT06 | Địa điểm trả chỉ dấu cách | Lỗi thiếu địa điểm; không lưu | PASS |
| UT07 | Mock khách null | Không tìm thấy khách; không lưu | PASS |
| UT08 | Mock xe null | Không tìm thấy xe; không lưu | PASS |
| UT09 | Xe Bảo trì | Lỗi bảo trì; không lưu | PASS |
| UT10 | Lịch trùng Chờ duyệt | Lỗi trùng; không lưu | PASS |
| UT11 | Lịch trùng Đã duyệt | Lỗi trùng; không lưu | PASS |
| UT12 | Lịch trùng Đang thuê | Lỗi trùng; không lưu | PASS |
| UT13 | Lịch trùng Đã hủy | Tạo phiếu Chờ duyệt | PASS |
| UT14 | Lịch trùng Hoàn thành | Tạo phiếu Chờ duyệt | PASS |
| UT15 | Lịch cũ 28–30/11 | Tạo phiếu Chờ duyệt | PASS |
| UT16 | Lịch khác 03–05/12 | Lỗi trùng ngày biên; không lưu | PASS |
| UT17 | Mock lưu ném lỗi | Truyền lỗi; gọi lưu 1 lần | PASS |
| UT18 | KH2/Xe5; 3 ngày × 125.000; Huế → Đà Nẵng | Mã 37; 375.000 đ; đúng chi tiết | PASS |
| UT19 | KH8/Xe9; cùng ngày × 480.000; Hội An → Tam Kỳ | Mã 101; 480.000 đ; đúng chi tiết | PASS |
| UT20 | KH42/Xe17; 5 ngày × 210.000; Hà Nội → Hải Phòng | Mã 1000; 1.050.000 đ; đúng chi tiết | PASS |

## 3.3. Kiểm thử nghiệp vụ (32 ca)

Các ca FT chạy trên SQLite độc lập. Dữ liệu chuẩn là khách 1, xe 1, ngày nhận 10/12 và ngày trả 12/12/2026; đồng hồ kiểm thử được giả lập nhằm ổn định điều kiện hiệu lực.

Bảng 3.3. Tìm xe, tạo phiếu, khuyến mãi và lịch sử (FT01–FT16)

| Mã | Đầu vào / thao tác | Kết quả mong đợi | Thực tế |
| --- | --- | --- | --- |
| FT01 | Loại 2, giá 600–680 nghìn | Mã xe 5, 18 | PASS |
| FT02 | Chi tiết xe 2 | 4 chỗ | PASS |
| FT03 | Đặt xe 1 | 300.000 đ; Chờ duyệt; 1 dòng chi tiết | PASS |
| FT04 | Nhận/trả cùng ngày | 1 ngày | PASS |
| FT05 | Trả 09/12 | Từ chối ngày trả | PASS |
| FT06 | Nhận 30/02 | Từ chối ngày không tồn tại | PASS |
| FT07 | Địa điểm trả trống | Từ chối | PASS |
| FT08 | Mã xe 999 | Không tìm thấy xe | PASS |
| FT09 | Xe 4 bảo trì | Từ chối | PASS |
| FT10 | Đơn mới nhận đúng ngày trả cũ | Từ chối; xe không xuất hiện khi tìm | PASS |
| FT11 | Đặt xe 1,3 | 2 chi tiết; 2.300.000 đ | PASS |
| FT12 | Đặt xe 1,1 | Từ chối trùng mã xe | PASS |
| FT13 | Xe 1,3; GIAM10 | 2.070.000 đ; cọc 621.000 đ | PASS |
| FT14 | Mã HETHAN | Từ chối | PASS |
| FT15 | Mã UNKNOWN | Từ chối | PASS |
| FT16 | Khách 1 có phiếu; khách 2 xem | Khách 2 không thấy phiếu khách 1 | PASS |

Những ca FT kiểm tra đồng thời giá trị tính toán và tác động lên CSDL, thay vì chỉ kiểm tra thông báo giao diện.

### 3.3.1. Kiểm thử trạng thái và dữ liệu linh hoạt

Bảng 3.4. Xử lý phiếu, khuyến mãi, giao dịch (FT17–FT32)

| Mã | Đầu vào / thao tác | Kết quả mong đợi | Thực tế |
| --- | --- | --- | --- |
| FT17 | Khách 1 hủy; khách 2 đặt lại | Xe được giải phóng; đặt thành công | PASS |
| FT18 | Khách 2 hủy phiếu khách 1 | Không tìm thấy phiếu | PASS |
| FT19 | Lọc Chờ duyệt/ngày nhận | 1 phiếu; lọc Đã duyệt trả 0 | PASS |
| FT20 | Staff duyệt phiếu | Đã duyệt; MaNV=1 | PASS |
| FT21 | Staff từ chối, lý do Không đáp ứng | Đã hủy; ghi đúng lý do | PASS |
| FT22 | Duyệt, giao, thử hủy, trả | Xe Đang thuê rồi Sẵn sàng; hủy bị chặn | PASS |
| FT23 | Giao khi phiếu Chờ duyệt | Từ chối nhảy trạng thái | PASS |
| FT24 | Tạo NEW, sửa giảm 20% | Mã tồn tại; giảm 20% | PASS |
| FT25 | Tạo giam10 | Từ chối mã trùng (không phân biệt hoa thường) | PASS |
| FT26 | Giảm 101% | Từ chối | PASS |
| FT27 | Xóa mã NEW chưa dùng | Mã không còn trong danh sách | PASS |
| FT28 | Xóa GIAM10 đã được dùng | Ngừng áp dụng; không dùng cho phiếu mới | PASS |
| FT29 | Trigger gây lỗi khi lưu chi tiết | Rollback; không còn phiếu | PASS |
| FT30 | Hai lần tạo tuần tự cùng lịch | Lần 2 bị chặn; chỉ 1 phiếu | PASS |
| FT31 | 125 đơn, dữ liệu thay đổi | 125 mã duy nhất; duyệt 101, hủy 125; 125 chi tiết | PASS |
| FT32 | KH42, xe917, giá 210.000 × 5 | 1.050.000 đ; đúng mã khách/xe, lịch sử | PASS |

FT30 kiểm tra hai lần gọi tuần tự. RACE01 kiểm tra hai yêu cầu đồng thời qua các luồng riêng. FT31 xác nhận 125 mã phiếu khác nhau, bao gồm mã lớn hơn 100; FT32 kiểm tra khách, xe và giá mới từ CSDL.

## 3.4. Kiểm thử danh mục và HTTP (17 ca)

Bảng 3.5. Kiểm thử dữ liệu, bộ lọc, tiền cọc và API

| Mã | Thao tác | Kết quả mong đợi | Thực tế |
| --- | --- | --- | --- |
| V01 | CSDL mới | 120 xe gồm 12 xe máy và 108 ô tô | PASS |
| V02 | Tìm xe trống | Có xe gốc/mới; bỏ xe bảo trì | PASS |
| V03 | Loại 7 chỗ, giới hạn giá | Đúng bộ lọc | PASS |
| V04 | Cọc mặc định, có giảm giá | 30% tổng sau giảm | PASS |
| V05 | Tạo phiếu | Cọc lưu đúng | PASS |
| V06 | Cọc 0 | Cọc bằng 0 | PASS |
| V07 | Cọc 50% | Cọc bằng 50% tổng | PASS |
| V08 | Lịch bận | Chỉ lịch hiệu lực từ hôm nay | PASS |
| V09 | Mã đang chạy | Bỏ mã hết hạn/chưa bắt đầu/ngừng | PASS |
| V10 | TET2027 | Hiệu lực từ 01/12/2026 | PASS |
| V11 | Danh sách phiếu | Có SĐT và loại xe | PASS |
| V12 | Nâng cấp DB 5 xe, có phiếu | Thêm xe; giữ phiếu cũ | PASS |
| V13 | API khuyến mãi đang chạy | Chỉ khách truy cập | PASS |
| V14 | API chi tiết xe | Có lịch bận; xe thiếu trả 404 | PASS |
| V15 | Máy chủ tĩnh | Header bảo mật; chặn traversal | PASS |
| V16 | Tạo phiếu qua HTTP | Trả cọc và số ngày | PASS |
| IT01 | Bỏ trống phương thức, duyệt, giao trước và sau xác nhận cọc, trả xe | Mặc định tiền mặt, chặn giao trước khi thu cọc, cho giao và trả sau đó | PASS |

IT01 kiểm tra luồng đăng nhập, đặt xe và chuyển trạng thái qua HTTP. V01–V16 là mã định danh các ca kiểm thử danh mục và nghiệp vụ.

## 3.5. Kiểm thử quản trị (16 ca)

Bảng 3.6. Kiểm thử quyền và chức năng quản trị

| Mã | Nội dung kiểm thử | Kết quả |
| --- | --- | --- |
| A01 | Thống kê đội xe, khách, phiếu | PASS |
| A02 | Thêm xe; ảnh/mô tả xuất hiện khi tìm xe | PASS |
| A03 | Sửa giá; phiếu cũ giữ nguyên tiền | PASS |
| A04 | Từ chối biển số trùng, giá âm, ảnh không hợp lệ | PASS |
| A05 | Chặn xóa/bảo trì xe có phiếu hiệu lực | PASS |
| A06 | Xóa xe chưa có lịch sử | PASS |
| A07 | CRUD loại xe; chặn xóa loại đang dùng | PASS |
| A08 | Tạo khách, khóa/mở, kiểm tra mật khẩu băm | PASS |
| A09 | Chặn xóa khách có phiếu; xóa khách mới | PASS |
| A10 | Tạo nhân viên, nâng quyền, đổi mật khẩu | PASS |
| A11 | Bảo vệ tài khoản quản trị mặc định | PASS |
| A12 | Admin phân công, duyệt, giao và trả đúng thứ tự | PASS |
| A13 | Cài đặt cọc, ngày tối thiểu, chính sách hủy | PASS |
| A14 | Lưu nhật ký quản trị | PASS |
| A15 | Khởi tạo lại trên cùng kết nối; giữ cài đặt và tài khoản. | PASS |
| A16 | HTTP CRUD; chặn trái quyền 403, khóa phiên 401 | PASS |

A15 kiểm tra gọi lại initAdmin trên cùng kết nối, chưa đủ để khẳng định đóng/mở file. A16 kiểm tra CRUD HTTP, quyền 403 và phiên 401 khi bị khóa. Cần nghiệm thu trực tiếp thao tác trên giao diện riêng.

## 3.6. Kiểm thử ảnh và biển số (12 ca)

Bảng 3.7. Kiểm thử hình ảnh, migration và nguồn dự phòng

| Mã | Nội dung kiểm thử | Kết quả |
| --- | --- | --- |
| P01 | 120 xe khớp danh mục; biển mẫu đúng mẫu regex, không trùng. | PASS |
| P02 | Migration schema 2: giữ phiếu, biển tự nhập, không nạp lại xe đã xóa. | PASS |
| P03 | HTTP phục vụ PNG đúng MIME; CSP chứa host ảnh khai báo. | PASS |
| P04 | Migration schema 3 lên 5: chỉ thay biển mẫu phù hợp, giữ phiếu. | PASS |
| P05 | Danh mục có đủ 120 nguồn ảnh và đường dẫn riêng. | PASS |
| P06 | Nhận dạng định dạng thật, thử nguồn dự phòng, đọc cache. | PASS |
| P07 | Mọi nguồn lỗi: báo thiếu, không lưu HTML thành ảnh. | PASS |
| P08 | Giữ dữ liệu nguồn lịch sử; ba mẫu không dùng URL ngoài đường. | PASS |
| P09 | Cache studio riêng; giữ file cũ khi tải lỗi; sáu mẫu có studio. | PASS |
| P10 | Ba tệp JPG dự phòng còn nguyên. Ảnh quản trị được ưu tiên. | PASS |
| P11 | Ưu tiên ảnh quản trị, ảnh mẫu cục bộ rồi nguồn dự phòng. | PASS |
| P12 | Lưu hai tệp minh họa cũ, hiển thị ảnh mẫu từ thư mục fleet. | PASS |

## 3.7. Kiểm thử tài khoản (8 ca)

| Mã | Nội dung kiểm thử | Kết quả |
|---|---|---|
| R01 | Đăng ký, đăng nhập, đặt xe; admin xem khách mới | PASS |
| R02 | Trùng tên đăng nhập, kể cả khác chữ hoa/thường | PASS |
| R03 | Trùng CCCD; không tạo hồ sơ/tài khoản dở dang | PASS |
| R04 | Mật khẩu ngắn, quá dài, xác nhận không khớp | PASS |
| R05 | Tên, SĐT, CCCD, email hoặc username không hợp lệ | PASS |
| R06 | Chặn tự cấp quyền admin; API quản trị trả 403 | PASS |
| R07 | Đóng/mở file SQLite; tài khoản còn, khóa chặn đăng nhập | PASS |
| R08 | Khôi phục bằng mã một lần, chặn tái sử dụng và vô hiệu phiên cũ. | PASS |

## 3.8. Kiểm thử bổ sung

| Mã | Nội dung và kết quả mong đợi | Thực tế |
|---|---|---|
| C01 | Kiểm tra cọc tiền mặt, MoMo giả lập, phân quyền, từ chối sai phương thức, chặn xác nhận hai lần, tải XLSX, hỗ trợ và đổi mật khẩu. | PASS |
| C02 | Nhân viên xác nhận cọc khi phiếu còn chờ duyệt. Hai phiên cùng thấy phiếu đã duyệt, cọc đã nhận. | PASS |
| FLEET01 | Giá và trạng thái xe đồng bộ giữa ba phiên. Xe bảo trì hoặc đang thuê bị loại khỏi lịch trống. Trả xe khôi phục trạng thái và gửi thông báo. | PASS |
| CMS01 | Dữ liệu mẫu có năm thành viên, ảnh, menu và hai banner. | PASS |
| CMS02 | Thêm, sửa, xóa, ẩn hiện nội dung, kiểm tra liên kết và tránh nạp trùng dữ liệu khi mở lại. | PASS |
| CMS03 | Khách đọc danh mục công khai, chỉ quản trị viên được sửa nội dung và cập nhật xe. | PASS |
| CMS04 | Khi nâng cấp, ẩn banner Hyundai mẫu một lần, giữ nội dung tùy chỉnh và xe trong danh mục. | PASS |

## 3.9. Truy vết yêu cầu

[Xem ma trận đủ 26 mã US và các ca UI](Ma-tran-truy-vet.md).

| Chức năng | Mã kiểm thử |
|---|---|
| US01–US06, tìm và đặt xe, tính tiền | UT01–UT20, FT01–FT15, FT29–FT32, V01–V10, BULK01–BULK05 |
| US07–US12, xử lý phiếu và khuyến mãi | FT16–FT28, IT01, V11–V16 |
| US13–US21, quản trị | A01–A16, P01–P12, FLEET01 |
| US22 và phục hồi tài khoản | R01–R08 |
| Xác nhận cọc, hỗ trợ và nội dung công khai | C01–C02, CMS01–CMS04 |
| US23, hợp đồng PDF | DOC01–DOC04, UI02 |
| US24–US26, biên bản, hư hỏng và trả trễ | BB01–BB03, DOC03–DOC04, UI03 |
| Đặt đồng thời và tọa độ nhận trả xe | RACE01, MAP01–MAP05 |

## 3.10. Chạy lại

Mở Terminal tại [02-Source-Code](../02-Source-Code/). Dùng `npm.cmd` thay cho `npm` trong PowerShell.

```sh
# Chỉ kiểm tra 20 ca đơn vị, không cần cài thư viện
node --test tests/booking.node.test.js
# Chạy đủ 130 ca
npm run test:offline
# Chạy riêng Jest và đo độ bao phủ
npm ci
npm test
npm run coverage
```

[Mã kiểm thử đơn vị Node](../02-Source-Code/tests/booking.node.test.js) · [Mã Jest](../02-Source-Code/tests/booking.test.js) · [Tất cả bài kiểm thử](../02-Source-Code/tests/)

Kịch bản kiểm tra bổ sung trên Chromium 131 dùng ba tab độc lập và SQLite tạm. Hai xe thuê 3 ngày, áp dụng GIAM10, tổng 2.754.000 đ, cọc 826.200 đ. Sau khi nhân viên xác nhận cọc, giao và nhận lại xe, khách thấy Đã trả xe. Tệp XLSX mở được và ghi đúng phần còn lại 1.927.800 đ. [Các bước thực hiện](../04-Release-Notes/Release-Notes.md) dùng dữ liệu mô phỏng. Kết quả này không bao gồm chuyển tiền thật, thử tải đồng thời hoặc kiểm tra mọi thiết bị.

## 3.11. Kiểm thử bản đồ

Chạy riêng bằng `node --test tests/location.node.test.js` trong thư mục mã nguồn. [Mã kiểm thử](../02-Source-Code/tests/location.node.test.js) đã được đưa vào lệnh `npm run test:offline`.

| Mã | Điều kiện và kết quả cần đạt | Kết quả |
|---|---|---|
| MAP01 | Lưu hai ghim, giữ giá và tiền cọc, kiểm tra quyền xem. | PASS |
| MAP02 | Nhập tay một địa chỉ, đặt ghim cho điểm còn lại, chấp nhận tọa độ 0 hợp lệ. | PASS |
| MAP03 | Từ chối tọa độ thiếu, sai kiểu, ngoài miền, không lưu phiếu lỗi. | PASS |
| MAP04 | Mở cơ sở dữ liệu cũ, giữ phiếu cũ và kiểm tra ghim mới sau khi mở lại. | PASS |
| MAP05 | Kiểm tra API báo giá, tạo phiếu, quyền đọc, thư viện bản đồ và cấu hình trình duyệt. | PASS |

[Bản ghi chạy trên Chromium](ban-do.txt) gồm kiểm tra tải nền trực tuyến, chọn điểm, sửa và hủy, xác nhận đơn, quyền xem ở ba vai trò và thao tác chạm trên màn hình mô phỏng 390 × 844. Vị trí thiết bị trong bài thử di động là dữ liệu giả lập.

## 3.12. Phiếu 100 xe và dữ liệu mẫu

Chạy `node --test tests/bulk.node.test.js` tại thư mục mã nguồn. [Mã kiểm thử](../02-Source-Code/tests/bulk.node.test.js) cũng nằm trong lệnh chạy toàn bộ.

| Mã | Điều kiện và kết quả cần đạt | Kết quả |
|---|---|---|
| BULK01 | 100 ô tô trên một phiếu, giảm giá, cọc, giao và trả đủ xe. | PASS |
| BULK02 | Cả báo giá và tạo phiếu từ chối 0 xe, 101 xe và mã lặp. | PASS |
| BULK03 | Một xe bị đặt sau báo giá, không lưu dở 99 xe khác. | PASS |
| BULK04 | Nâng dữ liệu cũ, giữ phiếu và xe tự thêm, không nạp lại xe đã xóa. | PASS |
| BULK05 | Đủ 120 tệp cục bộ, khác nhau theo SHA-256, có thông tin nguồn. | PASS |

[Thực nghiệm trên Chromium và XLSX](100-xe.txt) dùng 100 ô tô cho một khách hàng. Phép thử này không đo tải đồng thời của 100 khách hàng.

[Phiếu Excel mẫu 100 ô tô](Phieu_Demo_100_Xe.xlsx) được xuất trực tiếp trong lần thử trên Chromium. Đây là dữ liệu mô phỏng bằng tài khoản mẫu, không có thanh toán thật.

## 3.13. Đặt đồng thời, hợp đồng và giao nhận

[Mã 8 ca mới](../02-Source-Code/tests/records.node.test.js) · [Kết quả chạy riêng](kiem-thu-bo-sung.txt) · [Thử trên trình duyệt](Kiem-tra-giao-dien.md)

| Ca | Kết quả kiểm tra | Trạng thái |
|---|---|---|
| RACE01 | Hai khách, hai máy chủ trên hai luồng Node, hai kết nối vào một SQLite. Hai báo giá 200. Cả hai yêu cầu đặt đến điểm đồng bộ trước khi xử lý. Một yêu cầu được 201, yêu cầu kia nhận 400 do trùng lịch. Chỉ một phiếu, một dòng xe và một bản ghi cọc. | PASS |
| DOC01 | Hai vai trò ký riêng, không ký đè, giữ tên xe tại thời điểm ký đầu tiên. | PASS |
| DOC02 | Chặn nét rỗng, tọa độ vượt khung và hợp đồng hết phiên bản. | PASS |
| DOC03 | Ngăn khách khác đọc, ký, tải PDF. Kiểm tra tệp và phân vai qua HTTP. | PASS |
| DOC04 | Đọc được hai PDF nhiều trang của phiếu 100 xe. | PASS |
| BB01 | Hai ngày quá hạn, có hư hỏng, giữ nguyên giá thuê. | PASS |
| BB02 | Từ chối ngày, ghi chú, xe, chi phí không hợp lệ. Phiếu và xe vẫn đang thuê. | PASS |
| BB03 | Trả đúng hạn, không tự cộng tiền từ vết xước cũ. | PASS |

RACE01 kiểm tra tranh chấp trên cùng xe và lịch. Ca này không đo năng lực chịu tải của dịch vụ. Mã HTTP 400 là quy ước của API hiện tại khi xe đã bị đặt.
