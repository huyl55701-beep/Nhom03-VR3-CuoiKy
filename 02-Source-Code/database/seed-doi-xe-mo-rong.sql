-- Bản 1.2.0: mở rộng đội xe lên 30 xe và thêm mã khuyến mãi demo.
-- Chạy một lần (xem PRAGMA user_version trong src/service.js). INSERT OR IGNORE nên
-- không ghi đè dữ liệu đã có; 5 xe gốc (MaXe 1-5) giữ nguyên.
-- Xe máy (MaLoai 1)
INSERT OR IGNORE INTO XE (MaXe,BienSo,TenXe,HangXe,MaLoai,GiaThueNgay,TrangThai) VALUES
 (6,'43A-246.80','Honda Wave Alpha','Honda',1,110000,'Sẵn sàng'),
 (7,'43A-135.79','Honda Future 125','Honda',1,130000,'Sẵn sàng'),
 (8,'43B-246.81','Yamaha Janus','Yamaha',1,140000,'Sẵn sàng'),
 (9,'43B-357.92','Yamaha Exciter 155','Yamaha',1,200000,'Sẵn sàng'),
 (10,'43C-468.13','Honda Lead 125','Honda',1,170000,'Sẵn sàng'),
 (11,'43C-579.24','Honda SH Mode','Honda',1,250000,'Sẵn sàng'),
 (12,'43D-681.35','Honda Winner X','Honda',1,210000,'Sẵn sàng'),
 (13,'43D-792.46','Vespa Sprint','Piaggio',1,320000,'Sẵn sàng'),
 (14,'43E-813.57','Yamaha Grande','Yamaha',1,160000,'Sẵn sàng'),
 (15,'43E-924.68','Honda Vario 160','Honda',1,190000,'Sẵn sàng');
-- Ô tô 4 chỗ (MaLoai 2)
INSERT OR IGNORE INTO XE (MaXe,BienSo,TenXe,HangXe,MaLoai,GiaThueNgay,TrangThai) VALUES
 (16,'43A-301.12','Kia Morning','Kia',2,500000,'Sẵn sàng'),
 (17,'43A-402.23','Hyundai Grand i10','Hyundai',2,520000,'Sẵn sàng'),
 (18,'43A-503.34','Mazda 2','Mazda',2,600000,'Sẵn sàng'),
 (19,'43B-604.45','Mitsubishi Attrage','Mitsubishi',2,580000,'Sẵn sàng'),
 (20,'43B-705.56','Honda City','Honda',2,750000,'Sẵn sàng'),
 (21,'43B-806.67','Mazda 3','Mazda',2,800000,'Sẵn sàng'),
 (22,'43C-907.78','Kia K3','Kia',2,780000,'Bảo trì'),
 (23,'43C-108.89','VinFast Fadil','VinFast',2,520000,'Sẵn sàng');
-- Ô tô 7 chỗ (MaLoai 3)
INSERT OR IGNORE INTO XE (MaXe,BienSo,TenXe,HangXe,MaLoai,GiaThueNgay,TrangThai) VALUES
 (24,'43D-209.90','Mitsubishi Xpander','Mitsubishi',3,900000,'Sẵn sàng'),
 (25,'43D-310.01','Suzuki Ertiga','Suzuki',3,850000,'Sẵn sàng'),
 (26,'43E-411.12','Toyota Fortuner','Toyota',3,1500000,'Sẵn sàng'),
 (27,'43E-512.23','Ford Everest','Ford',3,1600000,'Sẵn sàng'),
 (28,'43F-613.34','Kia Carnival','Kia',3,2000000,'Sẵn sàng'),
 (29,'43F-714.45','Hyundai Santa Fe','Hyundai',3,1500000,'Sẵn sàng'),
 (30,'43F-815.56','Toyota Avanza Premio','Toyota',3,800000,'Sẵn sàng');
-- Khuyến mãi demo còn hiệu lực
INSERT OR IGNORE INTO KHUYEN_MAI (MaCode,PhanTram,NgayBatDau,NgayKetThuc,TrangThai) VALUES
 ('CHAOBAN5',5,'2020-01-01','2099-12-31',1),
 ('TET2027',15,'2026-12-01','2027-03-31',1);
