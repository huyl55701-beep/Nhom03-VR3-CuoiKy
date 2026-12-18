> Ghi chú của phiên bản trước. Từ bản 1.4.0, xem [120 ảnh mẫu hiện dùng và giấy phép](NGUON-ANH-120-XE.md).

# Cập nhật ảnh sản phẩm và biển số V4

- 30 nguồn ảnh sản phẩm từ hãng, đại lý hoặc trang giới thiệu xe đã được xem ảnh thu nhỏ và chọn ảnh không có người. Không phải ảnh do nhóm tự chụp, không chứng minh chính chiếc xe/biển số mẫu đang cho thuê. Không sử dụng ảnh AI/hình vẽ dự phòng. Khi nguồn ảnh không tải được, hiển thị “Chưa có ảnh xe”.
- Các URL mới dùng tên cache `catalog2-*` để không tái sử dụng ảnh cũ có người. Ảnh do admin tải lên vẫn ưu tiên. Không cần chạy lệnh tải để xem ảnh trực tuyến. Chạy TAI-ANH-XE.bat nếu có quyền lưu các ảnh nguồn vào máy; ảnh có thể bị chặn/đổi URL. Không đóng gói lại ảnh ngoài khi chưa có quyền. Nguồn được giữ ở đây thay vì trên từng thẻ sản phẩm. Nguồn không đồng nghĩa giấy phép tái sử dụng; nếu công khai GitHub, ưu tiên ảnh nhóm tự chụp hoặc được cấp phép. Có thể dùng chức năng upload để thay ảnh.
- Biển mẫu mô tô: đầu 43/92, sê-ri hai chữ, hàng dưới 5 số (ví dụ 43-AB / 123.45). Vẫn nhận kiểu cũ 43-H1 / 123.45. Ô tô chở người thuê tự lái: biển trắng chữ đen, ví dụ 43A-678.90; không giả định kinh doanh vận tải có lái. Biển là dữ liệu demo, không xác nhận đăng ký thật, không phải biển trên ảnh. Không mô phỏng dấu bảo mật. Mã biển không quyết định hãng/đời xe.
- Căn cứ: [Thông tư 79/2024/TT-BCA, màu sắc và sê-ri](https://bocongan.gov.vn/bai-viet/nhan-dien-mau-sac-seri-ky-hieu-bien-so-xe-cua-co-quan-to-chuc-ca-nhan-tu-01012025-d1-t1617); [Thông tư 51/2025/TT-BCA, mã 43/92](https://xaydungchinhsach.chinhphu.vn/van-ban-hop-nhat-thong-tu-quy-dinh-ve-cap-thu-hoi-chung-nhan-dang-ky-xe-bien-so-xe-co-gioi-xe-may-chuyen-dung-119251114070809667.htm); [QCVN 08:2024/BCA](https://mps.gov.vn/bai-viet/quy-chuan-ky-thuat-quoc-gia-ve-bien-so-xe-d1-t1592).
- Schema 4: chỉ đổi biển số demo khớp ID, tên, loại và biển cũ, không xóa phiếu/tài khoản, không đổi giá. Sao lưu DB và dừng server trước khi chuyển bản. Không ghi đè biển tự nhập, bỏ qua nếu trùng biển.
- Môi trường hiện tại không tải trực tiếp được ảnh từ các URL do DNS bị chặn. Kiểm tra ảnh trên máy nhóm trước khi báo cáo.

## Nguồn ảnh

- **Honda Vision** — [xemaytragopbinhduong.com](https://xemaytragopbinhduong.com/vision-phien-ban-ca-tinh) · [Ảnh](https://xemaytragopbinhduong.com/upload/product/3-9422.jpg)
- **Honda Wave Alpha** — [xemayhungtanphuc.com](https://xemayhungtanphuc.com/honda-wave-alpha-ban-co-dien-2025) · [Ảnh](https://xemayhungtanphuc.com/thumbs/550x550x2/upload/product/2026/05/24/wave-alpha-phien-ban-co-dien-trang-1779636069.png.webp)
- **Honda Future 125** — [www.headkhanhan.vn](https://www.headkhanhan.vn/products/honda-future-125-fi) · [Ảnh](https://product.hstatic.net/200000712539/product/honda-future-125-fi-cao-cap-phanh-dia-vanh-duc-trang-den_718d3b8f8add40c38bc8a34b344490ac.png)
- **Yamaha Janus** — [azmotorbikes.com](https://azmotorbikes.com/product/yamaha-zanus-125cc/) · [Ảnh](https://azmotorbikes.com/wp-content/uploads/2023/10/xe-may-yamaha-janus-ban-dac-biet-1645553012808.jpg)
- **Yamaha Grande** — [www.xemayyamahanamtien.com](https://www.xemayyamahanamtien.com/yamaha-grande-2025-c106.html) · [Ảnh](https://www.xemayyamahanamtien.com/img/upload/images/2025/3/yamaha-grande-2025-25337049-8.jpg)
- **Honda Lead 125** — [doisongphapluat.com.vn](https://doisongphapluat.com.vn/nhung-mau-xe-may-tay-ga-sang-chanh-gia-trung-binh-a83374.html) · [Ảnh](https://cdn-i.doisongphapluat.com.vn/357/2015/2/10/lead.jpg)
- **Honda Air Blade** — [vietnamnet.vn](https://vietnamnet.vn/3-uu-diem-cua-honda-air-blade-125cc-phien-ban-moi-494649.html) · [Ảnh](https://vnn-imgs-f.vgcloud.vn/2018/12/14/16/3-uu-diem-cua-honda-air-blade-125cc-phien-ban-moi-1.jpg?s=2cKvQfvzlDlTwxv0s9ueyQ&width=260)
- **Honda SH Mode** — [www.honda.com.vn](https://www.honda.com.vn/xe-may/san-pham/sh-mode-125?version=13) · [Ảnh](https://cdn.honda.com.vn/motorbike-versions/Image360/October2024/1729593071/1.png)
- **Honda Winner X** — [paultan.org](https://paultan.org/2021/12/23/2022-honda-winner-x-updated-for-vietnam-market/) · [Ảnh](https://paultan.org/image/2021/12/2022-Honda-Winner-X-Vietnam-14.png)
- **Honda Vario 160** — [www.autoby.jp](https://www.autoby.jp/_ct/17516426) · [Ảnh](https://d1uzk9o9cg136f.cloudfront.net/f/16782548/rc/2022/02/04/f39b30850d07e822eea8d4546bd54d7d64ffd11f_xlarge.jpg)
- **Vespa Sprint** — [www.vespa.com](https://www.vespa.com/kh_EN/models/sprint/sprint-s-150-4s3v-2023/) · [Ảnh](https://images.piaggio.com/vespa/vehicles/evpv000vn5/evpvbr1vn5/evpvbr1vn5-01-m.png)
- **Yamaha Exciter 155** — [sagobi-vn.com](https://sagobi-vn.com/products/yamaha-exciter-155) · [Ảnh](https://cdn.hstatic.net/products/200000079149/exciter-155-vva-white-abs_002_44d3c6994ed24e40ae7257573ffcc6fb_master.jpg)
- **Toyota Vios** — [www.toyotavinhphuc247.com](https://www.toyotavinhphuc247.com/vios-15-g-cvt-3.html) · [Ảnh](https://www.toyotavinhphuc247.com/uploads/2021/02/bac-644.png)
- **Toyota Innova** — [www.zigwheels.vn](https://www.zigwheels.vn/new-cars/toyota/innova/colors) · [Ảnh](https://imgcdn.zigwheels.vn/large/gallery/color/28/232/toyota-innova-color-193327.jpg)
- **Hyundai Accent** — [offb.com.vn](https://offb.com.vn/hyundai-thanh-cong-ra-mat-mau-xe-accent-hoan-toan-moi-tai-viet-nam-gia-chi-tu-439-trieu-25138) · [Ảnh](https://offb.com.vn/uploads/2024/05/31/hyundai-accent-all-new-1.jpg)
- **Kia Morning** — [thacoautodongnai.vn](https://thacoautodongnai.vn/booking-online/kia-morning-mt) · [Ảnh](https://thacoautodongnai.vn/storage/icon-xe-kia/newmorning-trang-1.webp)
- **Hyundai Grand i10** — [hyundai-vinhyen.com](https://hyundai-vinhyen.com/hyundai-grand-i10-id1.html) · [Ảnh](https://hyundai-vinhyen.com/files/sanpham/1/1/png/hyundai-grand-i10.png)
- **Mazda 2** — [mazda-longbien.com](https://mazda-longbien.com/new-mazda2-1-5-luxury-1107427.html) · [Ảnh](https://drive.gianhangvn.com/image/1-1745400j22975.jpg)
- **Mitsubishi Attrage** — [www.checkraka.com](https://www.checkraka.com/car/mitsubishi/attrage/) · [Ảnh](https://www.checkraka.com/uploaded/logo/0a/0af29164e7fb257166b3fcaa3f2780da.webp)
- **Honda City** — [hondaoto-saigonconghoa.com](https://hondaoto-saigonconghoa.com/city-1) · [Ảnh](https://bizweb.dktcdn.net/100/513/608/products/trang-ec53f047-0c27-4497-899e-c990ceb72b83.jpg?v=1712031548827)
- **Mazda 3** — [thacoautodanang.vn](https://thacoautodanang.vn/booking-online/mazda3-15l-deluxe-nang-cap) · [Ảnh](https://thacoautodanang.vn/storage/mazda/hinh-dai-dien/new-mazda-3.webp)
- **Kia K3** — [thacoautothainguyen.vn](https://thacoautothainguyen.vn/booking-online/kia-k3-16-premium) · [Ảnh](https://thacoautothainguyen.vn/storage/icon-xe-kia/hinh-san-pham-kia-04.webp)
- **VinFast Fadil** — [vinfastauto.com](https://vinfastauto.com/vn_vi/co-nen-mua-o-to-trang-khong) · [Ảnh](https://storage.googleapis.com/vinfast-data-01/vinfast-fadil-mau-trang_1650217210.jpg)
- **Mitsubishi Xpander** — [www.autodeal.com.ph](https://www.autodeal.com.ph/cars/mitsubishi/xpander/1-5-glx-mt-21847) · [Ảnh](https://d1hv7ee95zft1i.cloudfront.net/custom/car-model-color-photo/gallery/mitsubishi-xpander-blade-silver-metallic-68b694850934e.jpg)
- **Suzuki Ertiga** — [www.suzukimahikeng.co.za](https://www.suzukimahikeng.co.za/cars/ertiga) · [Ảnh](https://www.suzukimahikeng.co.za/hubfs/Ertiga%20Thumbs3.png)
- **Toyota Fortuner** — [www.bakkieandoutdoor.co.za](https://www.bakkieandoutdoor.co.za/pages/toyota-fortuner) · [Ảnh](https://www.bakkieandoutdoor.co.za/cdn/shop/collections/2021-2023_GD6_1st_FL_3bd7c5ba-d390-4642-b176-12dbb5acf1ed.png?v=1691833547&width=1500)
- **Ford Everest** — [www.bendigoford.com.au](https://www.bendigoford.com.au/stock/list-all) · [Ảnh](https://aemedia.b-cdn.net/stock/1958/OAG-AD-25323745/6938d91173076.png)
- **Kia Carnival** — [www.motorworld.co.nz](https://www.motorworld.co.nz/showroom/Kia-Carnival/) · [Ảnh](https://www.motorworld.co.nz/uploads/images/GalleryThumbs/796-18.png)
- **Hyundai Santa Fe** — [hyundaitomang.wixsite.com](https://hyundaitomang.wixsite.com/hyundaijakarta/product-page/hyundai-santa-fe-signature-diesel) · [Ảnh](https://static.wixstatic.com/media/335108_ec3de9a2512c4b35a299d7d6af15c757~mv2.jpg)
- **Toyota Avanza Premio** — [toyota-mydinh.com](https://toyota-mydinh.com/toyota-avanza-premio-cvt-1354630.html) · [Ảnh](https://drive.gianhangvn.com/image/1-2093380j31924.jpg)

## Bản sửa V3: bộ tải và nguồn dự phòng
Chạy TAI-ANH-XE.bat khi có quyền lưu ảnh, chọn Y. Bộ tải thử nguồn chính và nguồn bổ sung, nhận dạng định dạng theo byte thực, lưu ảnh cục bộ đúng đuôi và ghi `02-Source-Code/photo-download-report.json`. Nếu còn thiếu, dùng Quản lý xe → Sửa → tải ảnh thật đã được phép sử dụng. Không dùng ảnh AI, không dùng ảnh xe khác thay thế. Chưa tải được ảnh thật trong môi trường kiểm tra hiện tại.

- Honda Vision: [https://www.motofichas.com/noticias/7607-el-maximo-experto-en-economia-de-honda-renueva-sus-colores-para-2026](https://www.motofichas.com/images/articulos/honda/honda-vision-110-2026-noticia-4.jpg)
- Honda Wave Alpha: [https://headnamhai.com.vn/honda-wave-alpha-dac-biet](https://bizweb.dktcdn.net/thumb/1024x1024/100/524/816/products/6-2.png?v=1727090259617)
- Honda Future 125: [https://www.honda.com.vn/xe-may/san-pham/future-125-fi](https://cdn.honda.com.vn/motorbike-versions/January2024/BlUd66TAsY96NR72sWbo.jpg)
- Yamaha Janus: [https://vov.gov.vn/yamaha-janus-125-gioi-thieu-phien-ban-moi-tai-viet-nam-dtnew-1030796](https://admin.vov.gov.vn/UploadFolder/KhoTin/Images/UploadFolder/VOVVN/Images/sites/default/files/2024-10/ja_pre_2024_white_metallic_002.png)
- Yamaha Grande: [https://sagobi-vn.com/products/yamaha-grande-125](https://cdn.hstatic.net/products/200000079149/new-grande-standard-pearl-white_002-1024x860_cb4d6e27d1654d008b8369af02bb4e25.png)
- Honda Lead 125: [https://xehay.vn/honda-viet-nam-chinh-thuc-gioi-thieu-phien-ban-moi-cua-lead-125cc-them-trang-bi-tien-ich-voi-gia-chi-tu-38-2-trieu-vnd.html](https://xehay.vn/uploads/images/2019/7/1/xehay-Honda-Lead-2019-050719-14.png)
- Honda Air Blade: [https://sagobi-vn.com/products/honda-air-blade-125](https://cdn.hstatic.net/products/200000079149/phien-ban-tieu-chuan-xanh-den-1513407804930_73f7323904f74ea680a87e1a6e684b2b_master.jpg)
- Honda SH Mode: [https://www.honda.com.vn/xe-may/san-pham/sh-mode-125?version=9](https://cdn.honda.com.vn/motorbike-versions/Image360/October2024/1729594467/7.png)
- Honda Vario 160: [https://www.bikebd.com/price/honda-vario-160/color](https://www.bikebd.com/den/storage/app/files/shares/images/productimages/color/matte-red6809c24e04ae4.webp)
- Vespa Sprint: [https://www.blibli.com/p/vespa-sprint-150-i-get-abs-sepeda-motor-otr-makassar/is--VES-34205-00023-00003](https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/91/MTA-4112956/vespa_vespa_sprint_150_i-get_abs_sepeda_motor_-otr_makassar-_full07.jpg)
- Yamaha Exciter 155: [https://bitly.vn/xe-con-tay-the-thao-yamaha-gia-bao-nhieu-tai-viet-nam-a17723.html](https://bitly.vn/uploads/2025/02/23/67bb2a0787625.webp)
- Kia Morning: [https://thacoautobinhdinh.vn/en/booking-online/kia-morning-mt](https://thacoautobinhdinh.vn/storage/icon-xe-kia/newmorning-trang-1.webp)
- Hyundai Grand i10: [https://hyundaidongsaigon.vn/grand-i10-hatckback](https://hyundaidongsaigon.vn/thumbs/600x400x2/upload/product/grand-i10-hatckback-trang-5733.png?v=1)

- Mazda 3: [https://www.blibli.com/p/all-new-mazda-3-sedan-mobil-jakarta/ps--BLM-38271-00341](https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/94/MTA-120298502/mazda_mazda_full01.jpg)
- Mitsubishi Xpander: [https://autopro.com.vn/mitsubishi-xpander-mt-2026-ra-mat-viet-nam-xe-nhap-gia-568-trieu-dong-dai-hon-gam-cao-hon-noi-that-xin-hon-cang-lam-kho-veloz-cross-177260305065101762.chn](https://autopro8.mediacdn.vn/134505113543774208/2026/3/4/xpander-mt-2026-hinh-2-1772668077393-17726680775951471224656.png)


## Bổ sung 5 ảnh còn thiếu
Nguồn ảnh chụp thật Wikimedia Commons cho Hyundai Grand i10, Kia Carnival, Kia K3, Kia Morning, Toyota Vios. Xem `NGUON-5-ANH-MOI.md` và `HUONG-DAN-CAP-NHAT.txt`. Chạy `BO-SUNG-5-ANH.bat` để tải riêng năm mẫu; giữ cache cũ. ZIP không có file ảnh mới do hạn chế mạng. Đã cập nhật CSS để giữ toàn bộ thân xe.
