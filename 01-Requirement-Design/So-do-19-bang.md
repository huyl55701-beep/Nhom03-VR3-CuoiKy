# Sơ đồ 19 bảng SQLite của VR3

Cấu trúc được trích từ SQLite sau khi khởi động ứng dụng với dữ liệu mẫu. Các đường nối biểu diễn khóa ngoại khai báo trong cơ sở dữ liệu. Những mối liên hệ do mã nguồn kiểm tra được ghi riêng dưới sơ đồ. Bảng hệ thống `sqlite_sequence` không nằm trong số 19 bảng.

## Đặt xe, tiền cọc và hỗ trợ

```mermaid
erDiagram
    KHACH_HANG {
        INTEGER MaKH PK
        TEXT HoTen
        TEXT SDT
        TEXT Email
        TEXT CCCD
        TEXT SoGPLX
        TEXT DiaChi
    }
    NHAN_VIEN {
        INTEGER MaNV PK
        TEXT HoTen
        TEXT SDT
    }
    KHUYEN_MAI {
        INTEGER MaKM PK
        TEXT MaCode
        REAL PhanTram
        TEXT NgayBatDau
        TEXT NgayKetThuc
        INTEGER TrangThai
    }
    PHIEU_DAT_XE {
        INTEGER MaPDX PK
        INTEGER MaKH FK
        INTEGER MaNV FK
        INTEGER MaKM FK
        TEXT NgayDat
        TEXT NgayNhan
        TEXT NgayTra
        TEXT DiaDiemNhan
        TEXT DiaDiemTra
        INTEGER TienCoc
        INTEGER TongTien
        TEXT TrangThai
        TEXT GhiChu
        REAL ViDoNhan
        REAL KinhDoNhan
        REAL ViDoTra
        REAL KinhDoTra
    }
    KHACH_HANG ||--o{ PHIEU_DAT_XE : "MaKH"
    NHAN_VIEN |o--o{ PHIEU_DAT_XE : "MaNV"
    KHUYEN_MAI |o--o{ PHIEU_DAT_XE : "MaKM"
    CHI_TIET_DAT_XE {
        INTEGER MaPDX PK, FK
        INTEGER MaXe PK, FK
        INTEGER DonGia
        INTEGER SoNgay
        INTEGER ThanhTien
    }
    PHIEU_DAT_XE ||--o{ CHI_TIET_DAT_XE : "MaPDX"
    XE ||--o{ CHI_TIET_DAT_XE : "MaXe"
    LOAI_XE {
        INTEGER MaLoai PK
        TEXT TenLoai
        INTEGER SoCho
    }
    XE {
        INTEGER MaXe PK
        TEXT BienSo
        TEXT TenXe
        TEXT HangXe
        INTEGER MaLoai FK
        INTEGER GiaThueNgay
        TEXT TrangThai
        TEXT MauSac
        TEXT NhomXe
        INTEGER NoiBat
    }
    LOAI_XE ||--o{ XE : "MaLoai"
    XE_MEDIA {
        INTEGER MaXe PK, FK
        TEXT MoTa
        TEXT Anh1
        TEXT Anh2
        TEXT Anh3
    }
    XE ||--o| XE_MEDIA : "MaXe"
    VR_PAYMENT {
        INTEGER MaPDX PK, FK
        TEXT Method
        TEXT State
        TEXT Ref
        TEXT PaidAt
        TEXT ConfirmedBy
    }
    PHIEU_DAT_XE ||--o| VR_PAYMENT : "MaPDX"
    VR_CONTRACT {
        INTEGER MaPDX PK, FK
        TEXT Snapshot
        TEXT CustomerSign
        TEXT StaffSign
    }
    VR_INSPECTION {
        INTEGER MaPDX PK, FK
        TEXT Kind PK
        TEXT Report
    }
    PHIEU_DAT_XE ||--o| VR_CONTRACT : "MaPDX"
    PHIEU_DAT_XE ||--o{ VR_INSPECTION : "MaPDX"
    VR_CHAT {
        INTEGER Id PK
        INTEGER MaKH FK
        TEXT Sender
        TEXT Body
        TEXT At
    }
    KHACH_HANG ||--o{ VR_CHAT : "MaKH"
```

## Tài khoản, cấu hình và thông báo

```mermaid
erDiagram
    TAI_KHOAN {
        TEXT Username PK
        TEXT PasswordHash
        TEXT Role
        INTEGER PersonId
        INTEGER Active
    }
    VR_RECOVERY {
        TEXT Username PK, FK
        TEXT CodeHash
        TEXT BoundHash
    }
    TAI_KHOAN ||--o| VR_RECOVERY : "Username"
    ADMIN_LOG {
        INTEGER Id PK
        TEXT Actor
        TEXT Action
        TEXT Target
        TEXT At
    }
    CAI_DAT {
        INTEGER Id PK
        REAL DepositRate
        TEXT Pickup
        TEXT Dropoff
        INTEGER MinDays
        INTEGER CancelApproved
    }
    VR_NOTICE {
        INTEGER Id PK
        TEXT Recipient
        TEXT Body
        TEXT At
    }
```

## Nội dung website

```mermaid
erDiagram
    WEB_CONTENT {
        INTEGER Id PK
        TEXT Kind
        TEXT Title
        TEXT Category
        TEXT Body
        TEXT Image
        TEXT Target
        INTEGER Position
        INTEGER Published
    }
    WEB_CONTENT_INIT {
        INTEGER Id PK
        INTEGER BannerRefresh
    }
```

## Liên kết do ứng dụng quản lý

- Mỗi phiếu có tối đa hai biên bản do khóa ghép MaPDX và Kind, với Kind chỉ nhận handover hoặc return.

- `TAI_KHOAN.Role` và `PersonId` xác định khách hàng hoặc nhân viên. Cặp giá trị này là duy nhất.
- `VR_NOTICE.Recipient` trỏ tới khách theo mã hoặc nhóm xử lý. `ADMIN_LOG.Actor` và `VR_PAYMENT.ConfirmedBy` lưu người thực hiện.
- `CAI_DAT` chứa chính sách thuê. `WEB_CONTENT_INIT` theo dõi việc nạp nội dung ban đầu. Hai bảng này độc lập với dữ liệu phiếu.

[Xem yêu cầu, quy tắc tính tiền và API](Requirement-Design.md)
