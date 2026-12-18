'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {openDb,service} = require('../src/service');
const catalog = require('../public/photo-catalog');
const period = {NgayNhan:'2027-03-10', NgayTra:'2027-03-13'};
function setup(t) {
  const db = openDb();
  t.after(()=>db.close());
  const app = service(db,()=> '2026-12-18');
  const cars = app.available(period).filter(v=>v.MaLoai!==1).sort((a,b)=>b.GiaThueNgay-a.GiaThueNgay);
  const order = {...period, DiaDiemNhan:'Sân bay Đà Nẵng', DiaDiemTra:'Ga Đà Nẵng',
    ViDoNhan:16.055, KinhDoNhan:108.2, ViDoTra:16.07, KinhDoTra:108.21,
    MaXeList:cars.slice(0,100).map(v=>v.MaXe), MaCode:'GIAM10'};
  const count = table=>db.prepare('SELECT COUNT(*) AS n FROM '+table).get().n;
  return {db,app,cars,order,count};
}
test('BULK01 - 100 ô tô trên một phiếu, cọc, giảm giá, giao và trả đủ 100 xe', t=>{
  const {app,cars,order,count} = setup(t);
  assert.equal(cars.length,107);
  const q=app.quote(order,1);
  const subtotal=cars.slice(0,100).reduce((n,v)=>n+3*v.GiaThueNgay,0);
  assert.equal(q.TamTinh,subtotal);
  assert.equal(q.TongTien,Math.round(subtotal*0.9));
  const saved=app.create(order,1);
  assert.equal(saved.TienCoc,Math.round(q.TongTien*0.3));
  assert.equal(count('PHIEU_DAT_XE'),1);
  assert.equal(count('CHI_TIET_DAT_XE'),100);
  assert.equal(app.available(period).length,18);
  assert.equal(app.orders('staff',1)[0].KinhDoTra,order.KinhDoTra);
  for (const action of ['approve','handover']) app.transition(saved.MaPDX,'staff',1,action);
  assert.equal(count("XE WHERE TrangThai='Đang thuê'"),100);
  app.transition(saved.MaPDX,'staff',1,'return');
  assert.equal(app.available(period).length,118);
});
test('BULK02 - chặn phiếu rỗng, 101 xe hoặc lặp mã xe ở cả báo giá và tạo phiếu', t=>{
  const {app,cars,order,count} = setup(t);
  for(const MaXeList of [[],cars.slice(0,101).map(v=>v.MaXe),[...order.MaXeList.slice(1),order.MaXeList[1]]]){
    for(const fn of [app.quote,app.create]) assert.throws(()=>fn({...order,MaXeList},1),/tối đa 100|trùng/);
  }
  assert.equal(count('PHIEU_DAT_XE'),0);
  assert.equal(count('CHI_TIET_DAT_XE'),0);
});
test('BULK03 - xe cuối bị đặt sau báo giá, không lưu dở 99 dòng còn lại', t=>{
  const {app,order,count} = setup(t);
  app.quote(order,1);
  app.create({...order,MaXeList:[order.MaXeList.at(-1)]},2);
  assert.throws(()=>app.create(order,1),/đã được đặt/);
  assert.equal(count('PHIEU_DAT_XE'),1);
  assert.equal(count('CHI_TIET_DAT_XE'),1);
  assert.equal(app.orders('customer',1).length,0);
});
test('BULK04 - chuyển từ phiên bản 4 giữ xe tự thêm, phiếu cũ và không khôi phục xe đã xóa', t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vr3-bulk-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,'demo.sqlite');
  let db=openDb(file);
  db.exec("DELETE FROM XE WHERE MaXe>30; DELETE FROM LOAI_XE WHERE MaLoai>3; PRAGMA user_version=4;");
  db.exec("INSERT INTO XE(MaXe,BienSo,TenXe,HangXe,MaLoai,GiaThueNgay,TrangThai) VALUES (31,'43A-987.65','Xe riêng','ABC',2,500000,'Sẵn sàng')");
  service(db,()=> '2026-12-18').create({...period,DiaDiemNhan:'A',DiaDiemTra:'B',MaXeList:[31]},1);
  db.close();
  db=openDb(file);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM XE').get().n,121);
  assert.equal(db.prepare('SELECT TenXe FROM XE JOIN CHI_TIET_DAT_XE USING(MaXe)').get().TenXe,'Xe riêng');
  db.exec("DELETE FROM XE WHERE TenXe='Ferrari 488'");
  db.close();
  db=openDb(file);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM XE').get().n,120);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM XE WHERE TenXe=?').get('Ferrari 488').n,0);
  db.close();
});
test('BULK05 - 120 tệp ảnh khác nhau, có nguồn và dùng được từ máy cục bộ', ()=>{
  const hashes=new Set();
  for(const item of Object.values(catalog)){
    const first=catalog.photoCandidates(item)[0];
    assert.match(first,/^\/fleet\/xe-\d{3}\.(jpg|webp|png)$/);
    assert.match(item.shot.source,/^https?:\/\//);
    const data=fs.readFileSync(path.join(__dirname,'../public',first));
    assert.ok(data.length>1024);
    hashes.add(createHash('sha256').update(data).digest('hex'));
  }
  assert.equal(hashes.size,120);
});
