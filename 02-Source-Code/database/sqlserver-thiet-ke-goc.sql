IF DB_ID(N'vehicle_rental') IS NULL
    CREATE DATABASE vehicle_rental;
GO
USE vehicle_rental;
GO

CREATE TABLE KHACH_HANG (
    MaKH     INT IDENTITY(1,1) PRIMARY KEY,
    HoTen    NVARCHAR(100) NOT NULL,
    SDT      VARCHAR(15)   NOT NULL,
    Email    VARCHAR(100),
    CCCD     VARCHAR(12)   NOT NULL UNIQUE,
    SoGPLX   VARCHAR(20),
    DiaChi   NVARCHAR(255)
);

CREATE TABLE NHAN_VIEN (
    MaNV   INT IDENTITY(1,1) PRIMARY KEY,
    HoTen  NVARCHAR(100) NOT NULL,
    SDT    VARCHAR(15)
);

CREATE TABLE LOAI_XE (
    MaLoai   INT IDENTITY(1,1) PRIMARY KEY,
    TenLoai  NVARCHAR(50) NOT NULL,
    SoCho    INT NOT NULL CHECK (SoCho > 0)
);

CREATE TABLE XE (
    MaXe         INT IDENTITY(1,1) PRIMARY KEY,
    BienSo       VARCHAR(15)   NOT NULL UNIQUE,
    TenXe        NVARCHAR(100) NOT NULL,
    HangXe       NVARCHAR(50),
    MaLoai       INT NOT NULL,
    GiaThueNgay  DECIMAL(12,0) NOT NULL CHECK (GiaThueNgay >= 0),
    TrangThai    NVARCHAR(20)  NOT NULL DEFAULT N'Sẵn sàng'
                 CHECK (TrangThai IN (N'Sẵn sàng', N'Đang thuê', N'Bảo trì')),
    CONSTRAINT FK_Xe_LoaiXe
        FOREIGN KEY (MaLoai) REFERENCES LOAI_XE(MaLoai)
);

CREATE TABLE KHUYEN_MAI (
    MaKM         INT IDENTITY(1,1) PRIMARY KEY,
    MaCode       VARCHAR(20)  NOT NULL UNIQUE,
    PhanTram     DECIMAL(5,2) NOT NULL CHECK (PhanTram BETWEEN 0 AND 100),
    NgayBatDau   DATE NOT NULL,
    NgayKetThuc  DATE NOT NULL,
    TrangThai    BIT NOT NULL DEFAULT 1,
    CHECK (NgayKetThuc >= NgayBatDau)
);

CREATE TABLE PHIEU_DAT_XE (
    MaPDX        INT IDENTITY(1,1) PRIMARY KEY,
    MaKH         INT NOT NULL,
    MaNV         INT NULL,            -- nhân viên duyệt đơn
    MaKM         INT NULL,
    NgayDat      DATETIME NOT NULL DEFAULT GETDATE(),
    NgayNhan     DATE NOT NULL,
    NgayTra      DATE NOT NULL,
    DiaDiemNhan  NVARCHAR(255) NOT NULL,
    DiaDiemTra   NVARCHAR(255) NOT NULL,
    TienCoc      DECIMAL(12,0) NOT NULL DEFAULT 0 CHECK (TienCoc >= 0),
    TongTien     DECIMAL(14,0) NOT NULL DEFAULT 0 CHECK (TongTien >= 0),
    TrangThai    NVARCHAR(20)  NOT NULL DEFAULT N'Chờ duyệt'
                 CHECK (TrangThai IN (N'Chờ duyệt', N'Đã duyệt', N'Đang thuê',
                                      N'Hoàn thành', N'Đã hủy')),
    GhiChu       NVARCHAR(255),
    CHECK (NgayTra >= NgayNhan),
    CONSTRAINT FK_PDX_KhachHang
        FOREIGN KEY (MaKH) REFERENCES KHACH_HANG(MaKH),
    CONSTRAINT FK_PDX_NhanVien
        FOREIGN KEY (MaNV) REFERENCES NHAN_VIEN(MaNV),
    CONSTRAINT FK_PDX_KhuyenMai
        FOREIGN KEY (MaKM) REFERENCES KHUYEN_MAI(MaKM)
);

CREATE TABLE CHI_TIET_DAT_XE (
    MaPDX      INT NOT NULL,
    MaXe       INT NOT NULL,
    DonGia     DECIMAL(12,0) NOT NULL CHECK (DonGia >= 0),
    SoNgay     INT NOT NULL CHECK (SoNgay > 0),
    ThanhTien  DECIMAL(14,0) NOT NULL CHECK (ThanhTien >= 0),
    CHECK (ThanhTien = DonGia * SoNgay),
    CONSTRAINT PK_CTDX
        PRIMARY KEY (MaPDX, MaXe),
    CONSTRAINT FK_CTDX_PhieuDatXe
        FOREIGN KEY (MaPDX) REFERENCES PHIEU_DAT_XE(MaPDX) ON DELETE CASCADE,
    CONSTRAINT FK_CTDX_Xe
        FOREIGN KEY (MaXe) REFERENCES XE(MaXe)
);

INSERT INTO KHACH_HANG (HoTen, SDT, Email, CCCD, SoGPLX, DiaChi) VALUES
(N'Nguyễn Văn An', '0901234567', 'an@example.com', '048200001111', 'B2-001234',
 N'Hải Châu, Đà Nẵng'),
(N'Trần Thị Bình', '0912345678', 'binh@example.com', '048200002222', 'B2-005678',
 N'Sơn Trà, Đà Nẵng');
 
INSERT INTO NHAN_VIEN (HoTen, SDT) VALUES (N'Lê Minh Quân', '0933333333');
 
INSERT INTO LOAI_XE (TenLoai, SoCho) VALUES
(N'Xe máy', 2), (N'Ô tô 4 chỗ', 4), (N'Ô tô 7 chỗ', 7);
 
INSERT INTO XE (BienSo, TenXe, HangXe, MaLoai, GiaThueNgay) VALUES
('43A-123.45', N'Honda Vision',  N'Honda',  1,  150000),
('43A-678.90', N'Toyota Vios',   N'Toyota', 2,  700000),
('43B-111.22', N'Toyota Innova', N'Toyota', 3, 1000000);
 
INSERT INTO KHUYEN_MAI (MaCode, PhanTram, NgayBatDau, NgayKetThuc) VALUES
('GIAM10', 10, '20261001', '20261231');
 
-- Phiếu đặt Toyota Vios 3 ngày (20/10 - 23/10), giảm 10%: 2.100.000 x 0.9 = 1.890.000
INSERT INTO PHIEU_DAT_XE (MaKH, MaNV, MaKM, NgayNhan, NgayTra, DiaDiemNhan, DiaDiemTra,
                          TienCoc, TongTien, TrangThai) VALUES
(1, 1, 1, '20261020', '20261023', N'Sân bay Đà Nẵng', N'Sân bay Đà Nẵng',
 500000, 1890000, N'Đã duyệt');
 
INSERT INTO CHI_TIET_DAT_XE (MaPDX, MaXe, DonGia, SoNgay, ThanhTien) VALUES
(1, 2, 700000, 3, 2100000);