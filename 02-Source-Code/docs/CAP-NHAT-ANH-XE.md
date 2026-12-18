> Ghi chú của phiên bản trước. Từ bản 1.4.0, xem [120 ảnh mẫu hiện dùng và giấy phép](NGUON-ANH-120-XE.md).

# Cập nhật ảnh xe
Chạy START-V4.bat như cũ. Ba mẫu Vios, Morning, Grand i10 ưu tiên ảnh catalogue thay vì ảnh dự phòng. Nguồn catalogue hiện hữu trong public/photo-catalog.js; Vios và Grand i10 đã được xem qua web, nhưng chưa tải được tệp trong môi trường đóng gói. Nếu được phép lưu ảnh, chạy `node download-photos.js --five` trong 02-Source-Code để tải bộ cache ưu tiên. Admin có thể tải ảnh thật rõ hơn qua Xe > Sửa, ảnh riêng luôn được ưu tiên. Không thay đổi mã QR hoặc dữ liệu SQLite.

## 16/12/2026 – ảnh minh họa mới
Hai ảnh `public/design/kia-morning-illustration.webp` và `toyota-vios-illustration.webp` được tạo bằng AI theo mẫu xe, chỉ dùng minh họa bản demo; ảnh thật do Admin tải lên được ưu tiên. `about-journey.webp` là phần ảnh minh họa cắt từ bản thiết kế AI. Các ảnh catalogue vẫn giữ làm nguồn dự phòng. Khi triển khai thương mại cần thay bằng ảnh xe thực tế có quyền sử dụng. Không dùng hình minh họa để xác nhận đời xe hay tình trạng xe.


**17/12/2026:** Bỏ các nhãn đè trên hình xe, banner, trang giới thiệu và màn hình tài khoản; chuyển ghi chú về ảnh AI/ảnh tham khảo xuống chân trang. Giữ nguyên tài nguyên ảnh và thông tin nguồn.
