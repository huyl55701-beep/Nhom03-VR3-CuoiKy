const {test}=require('node:test');const a=require('node:assert/strict');const {createBooking}=require('../src/booking');
function setup(){const input={MaKH:1,MaXe:1,NgayNhan:'2026-12-01',NgayTra:'2026-12-03',DiaDiemNhan:'Đà Nẵng',DiaDiemTra:'Đà Nẵng'};const db={findCustomer:async()=>({MaKH:1}),findVehicle:async()=>({MaXe:1,BienSo:'43A-12345',TrangThai:'Sẵn sàng',GiaThueNgay:300000}),findBookings:async()=>[],createBooking:async data=>({MaPDX:100,...data})};let saves=0;const save=db.createBooking;db.createBooking=async data=>{saves++;return save(data);};return {input,db,saves:()=>saves};}
const existing=TrangThai=>({TrangThai,NgayNhan:'2026-12-02',NgayTra:'2026-12-04'});
function tc(id,name,f){test(id+' - '+name,()=>f(setup()));}
async function reject(x,re){await a.rejects(createBooking(x.input,x.db),re);a.equal(x.saves(),0);}
tc('UT01','Đặt xe hợp lệ',async x=>{const p=await createBooking(x.input,x.db);a.equal(p.MaPDX,100);a.equal(p.TongTien,600000);a.equal(p.TrangThai,'Chờ duyệt');a.deepEqual(p.chiTiet,[{MaXe:1,DonGia:300000,SoNgay:2,ThanhTien:600000}]);a.equal(x.saves(),1);});
tc('UT02','Nhận trả cùng ngày',async x=>{x.input.NgayTra=x.input.NgayNhan;a.equal((await createBooking(x.input,x.db)).TongTien,300000);});
tc('UT03','Ngày trả trước nhận',async x=>{x.input.NgayTra='2026-11-30';await reject(x,/Ngày trả/);});
tc('UT04','Sai định dạng',async x=>{x.input.NgayNhan='abc';await reject(x,/Ngày không hợp lệ/);});
tc('UT05','Ngày không tồn tại',async x=>{x.input.NgayNhan='2026-02-30';await reject(x,/Ngày không hợp lệ/);});
tc('UT06','Thiếu địa điểm',async x=>{x.input.DiaDiemTra=' ';await reject(x,/Thiếu địa điểm/);});
tc('UT07','Khách không tồn tại',async x=>{x.db.findCustomer=async()=>null;await reject(x,/Không tìm thấy khách hàng/);});
tc('UT08','Xe không tồn tại',async x=>{x.db.findVehicle=async()=>null;await reject(x,/Không tìm thấy xe/);});
tc('UT09','Xe bảo trì',async x=>{x.db.findVehicle=async()=>({TrangThai:'Bảo trì'});await reject(x,/bảo trì/);});
for(const [id,status] of [['UT10','Chờ duyệt'],['UT11','Đã duyệt'],['UT12','Đang thuê']])tc(id,'Trùng lịch '+status,async x=>{x.db.findBookings=async()=>[existing(status)];await reject(x,/đã được đặt/);});
for(const [id,status] of [['UT13','Đã hủy'],['UT14','Hoàn thành']])tc(id,'Bỏ qua '+status,async x=>{x.db.findBookings=async()=>[existing(status)];a.equal((await createBooking(x.input,x.db)).TrangThai,'Chờ duyệt');});
tc('UT15','Lịch không giao',async x=>{x.db.findBookings=async()=>[{TrangThai:'Đã duyệt',NgayNhan:'2026-11-28',NgayTra:'2026-11-30'}];a.equal((await createBooking(x.input,x.db)).TrangThai,'Chờ duyệt');});
tc('UT16','Trùng ngày biên',async x=>{x.db.findBookings=async()=>[{TrangThai:'Đã duyệt',NgayNhan:'2026-12-03',NgayTra:'2026-12-05'}];await reject(x,/đã được đặt/);});
tc('UT17','Lỗi lưu phiếu',async x=>{let calls=0;x.db.createBooking=async()=>{calls++;throw Error('Lỗi lưu dữ liệu');};await a.rejects(createBooking(x.input,x.db),/Lỗi lưu dữ liệu/);a.equal(calls,1);});
for(const [name,id,MaKH,MaXe,NgayNhan,NgayTra,GiaThueNgay,SoNgay,TongTien,DiaDiemNhan,DiaDiemTra] of [
 ['UT18',37,2,5,'2027-01-10','2027-01-13',125000,3,375000,'Huế','Đà Nẵng'],
 ['UT19',101,8,9,'2027-02-01','2027-02-01',480000,1,480000,'Hội An','Tam Kỳ'],
 ['UT20',1000,42,17,'2027-03-01','2027-03-06',210000,5,1050000,'Hà Nội','Hải Phòng']
]) tc(name,'Dữ liệu linh hoạt, mã phiếu '+id,async x=>{
 const input={MaKH,MaXe,NgayNhan,NgayTra,DiaDiemNhan,DiaDiemTra};
 x.db.findCustomer=async k=>{a.equal(k,MaKH);return {MaKH};};
 x.db.findVehicle=async k=>{a.equal(k,MaXe);return {MaXe,BienSo:'DEMO',TrangThai:'Sẵn sàng',GiaThueNgay};};
 x.db.createBooking=async data=>({...data,MaPDX:id});
 const p=await createBooking(input,x.db);
 a.equal(p.MaPDX,id);a.equal(p.TongTien,TongTien);
 for(const k of ['MaKH','NgayNhan','NgayTra','DiaDiemNhan','DiaDiemTra'])a.equal(p[k],input[k]);
 a.deepEqual(p.chiTiet,[{MaXe,DonGia:GiaThueNgay,SoNgay,ThanhTien:TongTien}]);
});
