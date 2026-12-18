'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const {once}=require('node:events');
const path=require('node:path'),os=require('node:os'),fs=require('node:fs');
const {openDb,service}=require('../src/service');
const {buildServer}=require('../server');
const input={MaXeList:[1,2],NgayNhan:'2027-03-10',NgayTra:'2027-03-13',DiaDiemNhan:'Ga Đà Nẵng',DiaDiemTra:'Hội An',MaCode:'GIAM10'};
const lines=[[[10,10],[90,40],[120,12]]];
async function client(port,name){
  const base='http://127.0.0.1:'+port+'/api/';
  let token='';
  const request=(route,data,method=data?'POST':'GET')=>fetch(base+route,{method,
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(data)});
  const auth=await request('login',{username:name,password:'demo123',tabSession:true});
  assert.equal(auth.status,200);token=(await auth.json()).sessionToken;
  return request;
}
if(!isMainThread){
  // Hai máy chủ ở hai luồng, mỗi luồng mở một kết nối SQLite độc lập.
  const db=openDb(workerData.file),server=buildServer(db),gate=new Int32Array(workerData.gate);
  server.prependListener('request',req=>{
    if(req.method==='POST'&&req.url==='/api/orders'){
      Atomics.add(gate,0,1);Atomics.notify(gate,0);
      if(Atomics.wait(gate,0,1,8000)==='timed-out')throw Error('Thiếu yêu cầu đồng thời thứ hai');
    }
  });
  server.listen(0,'127.0.0.1',()=>parentPort.postMessage(server.address().port));
}else{
test('RACE01 - hai khách đồng thời đặt một xe cùng lịch qua hai kết nối SQLite',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vr3-race-')),file=path.join(dir,'test.sqlite');
  const db=openDb(file),workers=[],gate=new SharedArrayBuffer(4);
  t.after(async()=>{await Promise.all(workers.map(w=>w.terminate()));db.close();fs.rmSync(dir,{recursive:true,force:true});});
  const clients=await Promise.all(['an','binh'].map(async name=>{
    const worker=new Worker(__filename,{workerData:{file,gate}});workers.push(worker);
    const [port]=await once(worker,'message');return client(port,name);
  }));
  const data={...input,MaXeList:[1]};
  for(const c of clients)assert.equal((await c('quote',data)).status,200);
  const responses=await Promise.all(clients.map(c=>c('orders',data)));
  assert.equal(Atomics.load(new Int32Array(gate),0),2);
  assert.deepEqual(responses.map(r=>r.status).sort(),[201,400]);
  assert.match((await responses.find(r=>r.status===400).json()).error,/đã được đặt/);
  for(const table of ['PHIEU_DAT_XE','CHI_TIET_DAT_XE','VR_PAYMENT'])
    assert.equal(db.prepare('SELECT count(*) n FROM '+table).get().n,1);
  assert.equal(db.prepare('SELECT MaKH FROM PHIEU_DAT_XE').get().MaKH,responses[0].status===201?1:2);
  t.diagnostic('2 báo giá HTTP 200 · 2 yêu cầu tại rào đồng bộ · HTTP 201 và 400 · 1 phiếu, 1 dòng xe, 1 bản ghi cọc.');
});
function fixture(t,n=2){
  const db=openDb();t.after(()=>db.close());
  const s=service(db,()=> '2026-12-18'),m=require('../src/records').records(db);
  const order=s.create({...input,MaXeList:s.available(input).slice(0,n).map(v=>v.MaXe)},1);
  s.transition(order.MaPDX,'staff',1,'approve');
  const load=()=>s.orders('customer',1)[0],read=()=>m.read(load());
  const action=(a,data)=>s.transition(order.MaPDX,'staff',1,a,'',data);
  const sign=(role,opts={})=>m.sign(load,{name:role,role,username:role},{version:read().version,lines,...opts});
  return {db,s,m,order,action,read,sign};
}
const out={date:'2027-03-10',note:'Đủ phụ kiện',items:[]};
test('DOC01 - chữ ký theo vai trò, chặn ký đè và giữ nguyên nội dung sau ký',t=>{
  const {db,read,sign}=fixture(t);const original=read();
  sign('customer');assert.throws(()=>sign('customer'),/đã ký/);
  db.exec("UPDATE XE SET TenXe='Tên đã đổi' WHERE MaXe=1");
  sign('staff');assert.deepEqual(read().contract,original.contract);
  assert.deepEqual(read().staff.lines,lines);assert.deepEqual(read().customer.lines,lines);
});
test('DOC02 - từ chối chữ ký rỗng, tọa độ sai và phiên bản cũ',t=>{
  const {read,sign}=fixture(t);
  for(const bad of [[],[[[0,0],[0,0]]],[[[0,0],[601,10]]]])assert.throws(()=>sign('staff',{lines:bad}),/ký/);
  assert.throws(()=>sign('customer',{version:'old'}),/thay đổi/);assert.equal(read().staff,null);
});
test('DOC03 - HTTP giới hạn người xem, ký và tải tài liệu',async t=>{
  const {db,action}=fixture(t),server=buildServer(db);server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>server.close());
  const [an,binh,staff]=await Promise.all(['an','binh','staff'].map(name=>client(server.address().port,name)));
  const url='orders/1/',r=await (await an(url+'records')).json(),body={version:r.version,lines};
  for(const key of ['records','contract.pdf','inspection.pdf','sign'])
    assert.equal((await binh(url+key,key==='sign'?body:undefined)).status,404);
  assert.equal((await an(url+'inspection.pdf')).status,409);
  assert.equal((await an(url+'sign',{...body,role:'staff'})).status,200);
  assert.equal((await (await staff(url+'records')).json()).staff,null);
  assert.equal((await staff(url+'sign',body)).status,200);
  action('handover',out);
  for(const key of ['contract.pdf','inspection.pdf']){
    const res=await an(url+key);assert.equal(res.headers.get('content-type'),'application/pdf');
    assert.equal(Buffer.from(await res.arrayBuffer()).toString('ascii',0,5),'%PDF-');
  }
});
test('DOC04 - hợp đồng và biên bản 100 xe nhiều trang',async t=>{
  const {read,action,sign}=fixture(t,100);sign('staff');sign('customer');action('handover',out);
  action('return',{...out,date:input.NgayTra});
  const {PDFDocument}=require('../vendor/pdf/renderer.cjs');
  for(const report of [false,true]){
    const bytes=await require('../src/print').generate(read(),report,true);
    assert.ok((await PDFDocument.load(bytes)).getPageCount()>2);
  }
});
test('BB01 - trễ hai ngày và hư hỏng, giữ nguyên giá thuê đã chốt',t=>{
  const {action,read,order}=fixture(t);action('handover',out);
  action('return',{date:'2027-03-15',note:'Đã trả',items:[{MaXe:1,detail:'Vỡ gương',fee:350000}]});
  const r=read().reports.return;assert.equal(r.late,1700000);assert.equal(r.damage,350000);
  assert.equal(r.total,order.TongTien+2050000);assert.equal(read().contract.TongTien,order.TongTien);
});
test('BB02 - lỗi biên bản hoàn tác cả phiếu và xe',t=>{
  const {action,read,db}=fixture(t);action('handover',out);
  const item={MaXe:1,detail:'Xước',fee:500};
  for(const row of [{date:'2027-03-09'},{date:'2027-02-31'},{note:''},{items:[item,item]},
    ...[{fee:-1},{fee:0.5},{detail:''},{MaXe:99}].map(x=>({items:[{...item,...x}]}))]){
    assert.throws(()=>action('return',{...out,...row}));
    assert.equal(read().state,'Đang thuê');assert.equal(read().reports.return,undefined);
    assert.equal(db.prepare("SELECT count(*) n FROM XE WHERE TrangThai='Đang thuê'").get().n,2);
  }
});
test('BB03 - trả đúng hạn, không tính dấu xước cũ thành chi phí mới',t=>{
  const {action,read}=fixture(t);
  action('handover',{...out,items:[{MaXe:1,detail:'Xước cũ',fee:0}]});
  action('return',{...out,date:input.NgayTra});
  assert.equal(read().reports.handover.vehicles[0].detail,'Xước cũ');
  assert.equal(read().reports.return.extra,0);
});
}
