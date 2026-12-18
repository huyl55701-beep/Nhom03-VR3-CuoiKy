'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {openDb, service} = require('../src/service');
const {buildServer} = require('../server');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const base = {
  MaXeList:[1], NgayNhan:'2027-03-10', NgayTra:'2027-03-13',
  DiaDiemNhan:'Ga Đà Nẵng', DiaDiemTra:'Hội An'
};
const points = {ViDoNhan:16.0716, KinhDoNhan:108.2092, ViDoTra:15.880058, KinhDoTra:108.338047};
const coords = row => Object.fromEntries(Object.keys(points).map(k=>[k,row[k]]));
function setup(t) {
  const db = openDb();
  t.after(()=>db.close());
  return service(db);
}
test('MAP01 - báo giá, lưu hai ghim và giữ nguyên giá thuê', t=>{
  const app = setup(t);
  const quote=app.quote(base,1);
  const order=app.create({...base,...points},1);
  assert.equal(order.TongTien,quote.TongTien);
  assert.equal(order.TienCoc,quote.TienCoc);
  for (const role of ['customer','staff','admin']) {
    assert.deepEqual(coords(app.orders(role,1)[0]),points);
  }
  assert.equal(app.orders('customer',2).length,0);
});
test('MAP02 - một điểm có ghim, điểm còn lại nhập tay và tọa độ bằng 0',t=>{
  const app=setup(t);
  app.create({...base,ViDoTra:0,KinhDoTra:0},1);
  const order=app.orders('staff',1)[0];
  assert.equal(order.DiaDiemNhan,base.DiaDiemNhan);
  assert.deepEqual(coords(order),{ViDoNhan:null,KinhDoNhan:null,ViDoTra:0,KinhDoTra:0});
});
test('MAP03 - từ chối ghim thiếu cặp, sai kiểu hoặc ngoài miền, không lưu phiếu lỗi',t=>{
  const app=setup(t);
  for (const bad of [{ViDoNhan:16},{KinhDoTra:108},{...points,ViDoNhan:91},
    {...points,KinhDoTra:-181},{...points,ViDoTra:'15'},{...points,KinhDoNhan:NaN}]) {
    assert.throws(()=>app.create({...base,...bad},1),/Tọa độ/);
  }
  assert.deepEqual(app.orders('staff',1),[]);
});
test('MAP04 - nâng cấp SQLite giữ phiếu cũ, mở lại vẫn còn ghim mới',t=>{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'vr3-location-'));
  const file=path.join(dir,'vr.sqlite');
  let db=openDb(file);
  t.after(()=>{if(db.isOpen)db.close();fs.rmSync(dir,{recursive:true,force:true});});
  const original=service(db).create(base,1);
  for(const k of Object.keys(points)) db.exec('ALTER TABLE PHIEU_DAT_XE DROP COLUMN '+k);
  db.close();
  db=openDb(file);
  const app=service(db);
  const old=app.orders('customer',1,{MaPDX:original.MaPDX})[0];
  assert.equal(old.DiaDiemTra,base.DiaDiemTra);
  assert.ok(Object.values(coords(old)).every(v=>v===null));
  const newOrder=app.create({...base,...points,MaXeList:[2]},1);
  db.close();
  db=openDb(file);
  assert.deepEqual(coords(service(db).orders('customer',1,{MaPDX:newOrder.MaPDX})[0]),points);
});
test('MAP05 - API báo giá, tạo phiếu, đọc lại và kiểm tra quyền xem tọa độ',async t=>{
  const db=openDb();
  const server=buildServer(db);
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(async()=>{await new Promise(r=>server.close(r));db.close();});
  const root='http://127.0.0.1:'+server.address().port;
  const client=async username=>{
    const res=await fetch(root+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({username,password:'demo123',tabSession:true})});
    const {sessionToken}=await res.json();
    return (endpoint,data)=>fetch(root+'/api/'+endpoint,{method:data?'POST':'GET',
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+sessionToken},body:JSON.stringify(data)});
  };
  const an=await client('an'),binh=await client('binh'),staff=await client('staff');
  const input={...base,...points};
  assert.equal((await an('orders',{...input,ViDoNhan:200})).status,400);
  assert.deepEqual(coords(await (await an('quote',input)).json()),points);
  assert.equal((await an('orders',input)).status,201);
  assert.deepEqual(await (await binh('orders')).json(),[]);
  assert.deepEqual(coords((await (await staff('orders')).json())[0]),points);
  const page=await fetch(root);
  assert.ok(page.headers.get('content-security-policy').includes('https://tile.openstreetmap.org'));
  for(const resource of ['/vendor/leaflet/leaflet.js','/vendor/leaflet/leaflet.css','/location.js','/location.css']){
    assert.equal((await fetch(root+resource)).status,200);
  }
});
