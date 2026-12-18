# Ma trận truy vết yêu cầu và kiểm thử

Mỗi dòng nêu phạm vi đã kiểm tra. Một ca có thể đối chiếu nhiều yêu cầu. UI01–UI03 là thử nghiệm riêng trên Chromium, không tính vào 130 ca Node.

| Mã | Chức năng | Nội dung đối chiếu | Mã kiểm thử | Kết quả |
|---|---|---|---|---|
| US01 | Tìm xe trống | Loại xe bận, bảo trì, lọc ngày và giá | FT01, FT10, V02–V03, FLEET01 | Đạt |
| US02 | Xem chi tiết xe | Thông tin và lịch bận còn hiệu lực | FT02, V08, V14 | Đạt |
| US03 | Tạo phiếu | Kiểm tra ngày, địa điểm, trùng lịch và phục hồi lỗi | FT03–FT10, FT29–FT32, MAP01–MAP05, RACE01 | Đạt |
| US04 | Thuê nhiều xe | Từ 1 đến 100 xe, không trùng mã, lỗi thì hủy cả phiếu | FT11–FT12, BULK01–BULK03 | Đạt |
| US05 | Áp dụng khuyến mãi | Mã hợp lệ, hết hạn hoặc không tồn tại | FT13–FT15, V09–V10 | Đạt |
| US06 | Báo giá và cọc | Tính tiền thuê, ưu đãi và tỷ lệ cọc | FT13, V04–V07, V16, BULK01 | Đạt |
| US07 | Xem lịch sử | Chỉ xem phiếu và điểm hẹn thuộc tài khoản | FT16, V11, MAP01, MAP05, DOC03 | Đạt |
| US08 | Hủy phiếu | Đúng chủ phiếu, đúng chính sách, giải phóng lịch | FT17–FT18, A13 | Đạt |
| US09 | Danh sách tại quầy | Lọc phiếu theo ngày, trạng thái và xem khách | FT19, V11, IT01 | Đạt |
| US10 | Duyệt và từ chối | Ghi người duyệt, lý do từ chối, trạng thái cọc | FT20–FT21, C02, IT01 | Đạt |
| US11 | Giao và nhận lại | Đúng trạng thái, đã nhận cọc, cập nhật toàn bộ xe | FT22–FT23, IT01, FLEET01, BULK01 | Đạt |
| US12 | Quản lý khuyến mãi | Kiểm tra trùng mã, giới hạn tỷ lệ và mã đã dùng | FT24–FT28 | Đạt |
| US13 | Tổng quan quản trị | Đối chiếu số xe, khách và số phiếu | A01, V01 | Đạt |
| US14 | Quản lý xe | Giá, biển số, lịch sử, trạng thái và ảnh | A02–A06, CMS03, FLEET01 | Đạt |
| US15 | Quản lý loại xe | Thêm, sửa, xóa, chặn xóa loại đang dùng | A07 | Đạt |
| US16 | Tài khoản khách | Thêm, đăng nhập, khóa và bảo vệ lịch sử | A08–A09, R03, R07 | Đạt |
| US17 | Tài khoản nhân viên | Quyền truy cập, đổi mật khẩu, bảo vệ quản trị | A10–A11, A16 | Đạt |
| US18 | Quản lý phiếu | Phân công, duyệt, giao và nhận lại | A12, IT01, MAP01 | Đạt |
| US19 | Cấu hình thuê | Tỷ lệ cọc, số ngày tối thiểu, hủy sau duyệt | A13, A15, V06–V07 | Đạt |
| US20 | Ảnh và mô tả | Ảnh hợp lệ, ảnh dự phòng và 120 tệp cục bộ | A02, A04, P01–P12, BULK05 | Đạt |
| US21 | Nhật ký quản trị | Ghi lại thao tác trong nhật ký | A14 | Đạt |
| US22 | Đăng ký khách | Xác thực, ngăn trùng và tự cấp quyền | R01–R08 | Đạt |
| US23 | Hợp đồng PDF | Quyền ký, nội dung cố định, PDF 100 xe | DOC01–DOC04, UI02 | Đạt |
| US24 | Biên bản giao trả | Lưu hai lượt theo phiếu, hoàn tác nếu dữ liệu sai | BB01–BB03, DOC03–DOC04, UI03 | Đạt |
| US25 | Hư hỏng từng xe | Kiểm tra biển số, mô tả, chi phí, dấu vết cũ | BB01–BB03, UI03 | Đạt |
| US26 | Phụ phí trả trễ | Trễ hai ngày, đúng hạn, sai ngày, tiền còn lại | BB01–BB03, UI03 | Đạt |

## Cách kiểm tra lại

[Nhật ký 130 ca Node](ket-qua-kiem-thu.txt) · [Thử nghiệm trên trình duyệt](Kiem-tra-giao-dien.md) · [Mã kiểm thử](../02-Source-Code/tests/)

Chạy `npm run test:offline` từ `02-Source-Code`. Dùng `node --test tests/records.node.test.js` để chạy riêng RACE01, DOC01–DOC04, BB01–BB03. Các ca được đối chiếu theo phạm vi ghi trong bảng, không phải tỷ lệ bao phủ mã nguồn.
