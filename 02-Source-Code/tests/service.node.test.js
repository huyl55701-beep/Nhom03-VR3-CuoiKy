const {test}=require('node:test');const a=require('node:assert/strict');const {openDb,service}=require('../src/service');
const input={MaXeList:[1],NgayNhan:'2026-12-10',NgayTra:'2026-12-12',DiaDiemNhan:'Đà Nẵng',DiaDiemTra:'Đà Nẵng'};
const promo={MaCode:'NEW',PhanTram:15,NgayBatDau:'2026-12-01',NgayKetThuc:'2026-12-31',TrangThai:1};
function tc(id,name,f){test(`${id} - ${name}`,t=>{const db=openDb();t.after(()=>db.close());return f(service(db,()=> '2026-12-10'),db);});}
tc('FT01','US01 lọc xe theo loại, giá và bỏ bảo trì',s=>a.deepEqual(s.available({...input,MaLoai:2,min:600000,max:680000}).map(x=>x.MaXe),[5,18]));
tc('FT02','US02 xem chi tiết xe',s=>a.equal(s.vehicle(2).SoCho,4));
tc('FT03','US03 tạo phiếu và lưu chi tiết', (s,db)=>{const p=s.create(input,1);a.equal(p.TongTien,300000);a.equal(p.TrangThai,'Chờ duyệt');a.equal(db.prepare('SELECT COUNT(*) n FROM CHI_TIET_DAT_XE').get().n,1);});
tc('FT04','US03 thuê cùng ngày',s=>a.equal(s.quote({...input,NgayTra:input.NgayNhan},1).chiTiet[0].SoNgay,1));
tc('FT05','US03 ngày trả trước nhận',s=>a.throws(()=>s.create({...input,NgayTra:'2026-12-09'},1),/Ngày trả/));
tc('FT06','US03 ngày không tồn tại',s=>a.throws(()=>s.create({...input,NgayNhan:'2026-02-30'},1),/Ngày không hợp lệ/));
tc('FT07','US03 thiếu địa điểm',s=>a.throws(()=>s.create({...input,DiaDiemTra:' '},1),/bắt buộc/));
tc('FT08','US03 xe không tồn tại',s=>a.throws(()=>s.create({...input,MaXeList:[999]},1),/Không tìm thấy xe/));
tc('FT09','US03 xe bảo trì',s=>a.throws(()=>s.create({...input,MaXeList:[4]},1),/bảo trì/));
tc('FT10','US01/03 trùng ngày biên',s=>{s.create(input,1);a.throws(()=>s.create({...input,NgayNhan:input.NgayTra,NgayTra:'2026-12-14'},2),/đã được đặt/);a.ok(!s.available(input).some(x=>x.MaXe===1));});
tc('FT11','US04 đặt nhiều xe',s=>{const p=s.create({...input,MaXeList:[1,3]},1);a.equal(p.chiTiet.length,2);a.equal(p.TongTien,2300000);});
tc('FT12','US04 không nhận xe lặp',s=>a.throws(()=>s.create({...input,MaXeList:[1,1]},1),/bị trùng/));
tc('FT13','US05/06 mã hợp lệ và tính tổng',s=>{const p=s.quote({...input,MaXeList:[1,3],MaCode:'GIAM10'},1);a.equal(p.TamTinh,2300000);a.equal(p.TongTien,2070000);a.equal(p.TienCoc,621000);});
tc('FT14','US05 mã hết hạn',s=>a.throws(()=>s.create({...input,MaCode:'HETHAN'},1),/khuyến mãi không hợp lệ/));
tc('FT15','US05 mã không tồn tại',s=>a.throws(()=>s.create({...input,MaCode:'UNKNOWN'},1),/khuyến mãi không hợp lệ/));
tc('FT16','US07 lịch sử chỉ của khách hiện tại',s=>{s.create(input,1);a.equal(s.orders('customer',2).length,0);a.equal(s.orders('customer',1).length,1);});
tc('FT17','US08 hủy và giải phóng lịch',s=>{const p=s.create(input,1);s.transition(p.MaPDX,'customer',1,'cancel');a.equal(s.create(input,2).TrangThai,'Chờ duyệt');});
tc('FT18','US08 không hủy đơn người khác',s=>{const p=s.create(input,1);a.throws(()=>s.transition(p.MaPDX,'customer',2,'cancel'),/Không tìm thấy/);});
tc('FT19','US09 lọc phiếu chờ theo ngày',s=>{s.create(input,1);a.equal(s.orders('staff',1,{TrangThai:'Chờ duyệt',NgayNhan:input.NgayNhan}).length,1);a.equal(s.orders('staff',1,{TrangThai:'Đã duyệt'}).length,0);});
tc('FT20','US10 duyệt ghi nhân viên',s=>{const p=s.create(input,1);const q=s.transition(p.MaPDX,'staff',1,'approve');a.equal(q.MaNV,1);a.equal(q.TrangThai,'Đã duyệt');});
tc('FT21','US10 từ chối ghi lý do',s=>{const p=s.create(input,1);const q=s.transition(p.MaPDX,'staff',1,'reject','Không đáp ứng');a.equal(q.TrangThai,'Đã hủy');a.equal(q.GhiChu,'Không đáp ứng');});
tc('FT22','US11 vòng đời giao và trả xe',s=>{const p=s.create(input,1);s.transition(p.MaPDX,'staff',1,'approve');s.transition(p.MaPDX,'staff',1,'handover');a.equal(s.vehicle(1).TrangThai,'Đang thuê');a.throws(()=>s.transition(p.MaPDX,'customer',1,'cancel'),/không thể hủy/);s.transition(p.MaPDX,'staff',1,'return');a.equal(s.vehicle(1).TrangThai,'Sẵn sàng');a.equal(s.create(input,2).TrangThai,'Chờ duyệt');});
tc('FT23','US11 chặn nhảy trạng thái',s=>{const p=s.create(input,1);a.throws(()=>s.transition(p.MaPDX,'staff',1,'handover'),/Không thể chuyển/);});
tc('FT24','US12 thêm, xem, sửa khuyến mãi',s=>{const p=s.promoSave(null,promo);a.equal(s.promoSave(p.MaKM,{...promo,PhanTram:20}).PhanTram,20);a.ok(s.promos().some(x=>x.MaCode==='NEW'));});
tc('FT25','US12 chặn mã trùng',s=>a.throws(()=>s.promoSave(null,{...promo,MaCode:'giam10'}),/đã tồn tại/));
tc('FT26','US12 chặn phần trăm ngoài miền',s=>a.throws(()=>s.promoSave(null,{...promo,PhanTram:101}),/Phần trăm/));
tc('FT27','US12 xóa mã chưa dùng',s=>{const p=s.promoSave(null,promo);a.equal(s.promoDelete(p.MaKM).disabled,false);a.ok(!s.promos().some(x=>x.MaKM===p.MaKM));});
tc('FT28','US12 ngừng áp dụng mã đã dùng',s=>{const p=s.create({...input,MaCode:'GIAM10'},1);a.equal(s.promoDelete(p.MaKM).disabled,true);a.throws(()=>s.quote({...input,MaXeList:[2],MaCode:'GIAM10'},2),/khuyến mãi không hợp lệ/);});
tc('FT29','Rollback phiếu nếu lỗi lưu chi tiết', (s,db)=>{db.exec("CREATE TRIGGER test_fail BEFORE INSERT ON CHI_TIET_DAT_XE BEGIN SELECT RAISE(ABORT,'test'); END;");a.throws(()=>s.create(input,1));a.equal(db.prepare('SELECT COUNT(*) n FROM PHIEU_DAT_XE').get().n,0);});
tc('FT30','Hai yêu cầu cùng lịch chỉ tạo một phiếu',s=>{s.create(input,1);a.throws(()=>s.create(input,2),/đã được đặt/);a.equal(s.orders('staff',1).length,1);});
tc('FT31','125 đơn tự sinh mã, bao gồm 99, 100, 101 và 125', (s,db)=>{
 const ids=[];
 for(let i=0;i<125;i++){
  const start=new Date(Date.UTC(2027,0,1+i*7)).toISOString().slice(0,10);
  const end=new Date(Date.UTC(2027,0,1+i*7+(i%5))).toISOString().slice(0,10);
  const vehicleId=[1,2,3,5][i%4], customerId=i%2+1;
  const place=['Huế','Đà Nẵng','Hội An','Hà Nội'][i%4];
  const p=s.create({MaXeList:[vehicleId],NgayNhan:start,NgayTra:end,DiaDiemNhan:place,DiaDiemTra:'Điểm trả '+i},customerId);
  ids.push(p.MaPDX);a.equal(p.MaPDX,i+1);a.equal(p.TongTien,s.vehicle(vehicleId).GiaThueNgay*Math.max(1,i%5));a.equal(p.DiaDiemNhan,place);
 }
 a.equal(new Set(ids).size,125);a.equal(s.orders('staff',1).length,125);a.equal(s.orders('staff',1,{MaPDX:'101'})[0].MaPDX,101);a.equal(s.orders('customer',2,{MaPDX:'101'}).length,0);a.throws(()=>s.orders('staff',1,{MaPDX:'abc'}),/Mã phiếu/);
 const p=s.transition(101,'staff',1,'approve');a.equal(p.MaPDX,101);a.equal(p.TrangThai,'Đã duyệt');
 a.equal(s.transition(125,'customer',1,'cancel').TrangThai,'Đã hủy');
 a.equal(db.prepare('SELECT COUNT(*) n FROM CHI_TIET_DAT_XE').get().n,125);
});
tc('FT32','Đơn dùng mã khách/xe và giá mới trong CSDL', (s,db)=>{
 db.prepare('INSERT INTO KHACH_HANG(MaKH,HoTen,SDT,CCCD) VALUES(?,?,?,?)').run(42,'Khách thử','000','000000000042');
 db.prepare('INSERT INTO XE(MaXe,BienSo,TenXe,MaLoai,GiaThueNgay) VALUES(?,?,?,?,?)').run(917,'TEST-917','Xe thử',1,210000);
 const p=s.create({MaXeList:[917],NgayNhan:'2027-03-01',NgayTra:'2027-03-06',DiaDiemNhan:'Hà Nội',DiaDiemTra:'Hải Phòng'},42);
 a.equal(p.MaKH,42);a.equal(p.chiTiet[0].MaXe,917);a.equal(p.TongTien,1050000);a.equal(s.orders('customer',42)[0].MaPDX,p.MaPDX);
});
