# Kiểm tra giao diện trên máy tính và điện thoại

Ngày 18/12/2026, Chromium 131.0.6778.0, dữ liệu SQLite tạm. Kích thước dưới đây tính bằng pixel CSS. Dùng mô phỏng cảm ứng của Chromium, chưa thử trên thiết bị vật lý hay Safari. [Nhật ký](trinh-duyet-1.5.txt).

| Mã | Màn hình | Thao tác và kết quả | Đánh giá |
|---|---|---|---|
| UI01 | 1440 × 940 và 390 × 844 | Lọc 25 siêu xe, bỏ chọn, chọn 100 trong 107 ô tô. Thêm xe thứ 101 bị chặn. Màn hình 390 px không tràn ngang. | Đạt |
| UI02 | 390 × 844 và 1440 × 940 | Khách ký cảm ứng, nhân viên ký chuột trên hai phiên độc lập. Khung tương ứng 352 và 640 px, không tràn ngang. PDF có cả hai nét vẽ thử. | Đạt |
| UI03 | 1440 × 940, 360 × 800 và 390 × 844 | Giao xe trên máy tính. Ghi hư hỏng, trả trễ trên điện thoại mô phỏng. Biểu mẫu trả rộng 322 px. Khách đọc lại và tải được PDF. | Đạt |

## Kết quả đối chiếu

Hai mẫu PDF được tải từ ứng dụng sau khi ký thử, giao xe và trả xe. Mỗi tệp có 5 trang A4. Đã trích xuất và so khớp đúng 100 biển số khác nhau theo cùng thứ tự trong hai phụ lục. Hợp đồng thể hiện tên và nét ký của hai tài khoản thử. Biên bản đánh dấu dòng Toyota Innova có phí 350.000 đ. Với 3 xe mẫu, hợp đồng chờ ký, biên bản lúc giao và biên bản sau khi trả đều vừa một trang.

Phiếu thử gồm 100 ô tô giá cao nhất, từ ngày 10 đến ngày 13/03/2027, dùng GIAM10. Giá thuê sau giảm 2.159.190.000 đ. Hẹn trả ngày 13, trả thực tế ngày 15, trễ 2 ngày. Phí trễ 2 × 799.700.000 = 1.599.400.000 đ. Chi phí hư hỏng 350.000 đ ghi riêng cho Toyota Innova. Sau khi trừ khoản cọc giả lập 647.757.000 đ, còn 3.111.183.000 đ.

[Hợp đồng mẫu](Hop-dong-mau-100-xe.pdf) · [Biên bản mẫu](Bien-ban-mau-100-xe.pdf). Nét vẽ là dữ liệu thử tự động của hai tài khoản mẫu. Không sử dụng chữ ký cá nhân hoặc chuyển tiền thật.

## Chạy lại tùy chọn

Ứng dụng chỉ cần Node.js. Để tái lập riêng bài kiểm tra giao diện, cài Python và chạy trong thư mục mã nguồn khi các ngày thử còn trong tương lai.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/ui-demo.py
```

Kịch bản tự mở máy chủ cục bộ bằng cổng trống và bộ nhớ tạm, không sử dụng tệp dữ liệu thật. Khi thay ngày trong kịch bản, đổi cả ngày nhận, ngày hẹn trả và ngày trả thực tế. Phần kiểm tra này chặn mạng ngoài máy, nên không đo tốc độ tải nền bản đồ.
