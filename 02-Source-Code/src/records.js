'use strict';
const {createHash}=require('node:crypto');
const {fail,range}=require('./service');
const DAY=86400000;
function init(db){
  db.exec(`CREATE TABLE IF NOT EXISTS VR_CONTRACT(
    MaPDX INTEGER PRIMARY KEY REFERENCES PHIEU_DAT_XE,
    Snapshot TEXT NOT NULL, CustomerSign TEXT, StaffSign TEXT
  );
  CREATE TABLE IF NOT EXISTS VR_INSPECTION(
    MaPDX INTEGER NOT NULL REFERENCES PHIEU_DAT_XE,
    Kind TEXT NOT NULL CHECK(Kind IN ('handover','return')),
    Report TEXT NOT NULL, PRIMARY KEY(MaPDX,Kind)
  )`);
}
const fields=(obj,keys)=>Object.fromEntries(keys.split(' ').map(k=>[k,obj[k]]));
function snapshot(p){
  return {...fields(p,'MaPDX MaKH HoTen SDT NgayNhan NgayTra DiaDiemNhan DiaDiemTra TongTien TienCoc'),
    chiTiet:p.chiTiet.map(c=>fields(c,'MaXe TenXe BienSo DonGia SoNgay ThanhTien'))};
}
function checkInk(lines){
  const bad=()=>fail('Hãy ký vào ô bằng chuột hoặc ngón tay.');
  if(!Array.isArray(lines)||!lines.length||lines.length>60)bad();
  let n=0,length=0;
  for(const line of lines){
    if(!Array.isArray(line)||line.length<2||(n+=line.length)>3000)bad();
    for(const [i,point] of line.entries()){
      if(!Array.isArray(point)||point.length!==2||!point.every(Number.isInteger)||
        point[0]<0||point[0]>600||point[1]<0||point[1]>200)bad();
      if(i)length+=Math.hypot(point[0]-line[i-1][0],point[1]-line[i-1][1]);
    }
  }
  if(length<24)bad();
}
function records(db){
  const get=(sql,...args)=>db.prepare(sql).get(...args);
  const run=(sql,...args)=>db.prepare(sql).run(...args);
  function read(p){
    const r=get('SELECT * FROM VR_CONTRACT WHERE MaPDX=?',p.MaPDX);
    const data=r?.Snapshot||JSON.stringify(snapshot(p));
    const reports={};
    for(const row of db.prepare('SELECT * FROM VR_INSPECTION WHERE MaPDX=?').all(p.MaPDX))reports[row.Kind]=JSON.parse(row.Report);
    return {contract:JSON.parse(data),version:createHash('sha256').update(data).digest('hex'),
      customer:JSON.parse(r?.CustomerSign||'null'),staff:JSON.parse(r?.StaffSign||'null'),reports,state:p.TrangThai};
  }
  // Freeze terms with the first signature. Each party can sign only its own slot.
  function sign(load,user,body){
    db.exec('BEGIN IMMEDIATE');
    try{
      const p=load(),r=read(p);
      if(!['Đã duyệt','Đang thuê'].includes(p.TrangThai))fail('Chỉ ký khi phiếu đã duyệt hoặc đang thuê.',409);
      if(body.version!==r.version)fail('Nội dung đã thay đổi. Hãy mở lại hợp đồng.',409);
      const side=user.role==='customer'?'customer':'staff';
      if(r[side])fail('Bên này đã ký.',409);
      checkInk(body.lines);
      const signature=JSON.stringify({name:user.name,account:user.username,at:new Date().toISOString(),lines:body.lines});
      run('INSERT OR IGNORE INTO VR_CONTRACT(MaPDX,Snapshot) VALUES(?,?)',p.MaPDX,JSON.stringify(r.contract));
      run('UPDATE VR_CONTRACT SET '+(side==='staff'?'StaffSign':'CustomerSign')+'=? WHERE MaPDX=?',signature,p.MaPDX);
      const result=read(p);
      db.exec('COMMIT');
      return result;
    }catch(e){db.exec('ROLLBACK');throw e;}
  }
  // Called inside the same transaction as the order and fleet state change.
  function record(id,kind,input,actor){
    const p=get('SELECT * FROM PHIEU_DAT_XE WHERE MaPDX=?',id);
    const returning=kind==='return';
    const vehicles=db.prepare('SELECT c.MaXe,c.DonGia,x.TenXe,x.BienSo FROM CHI_TIET_DAT_XE c JOIN XE x USING(MaXe) WHERE MaPDX=? ORDER BY MaXe').all(id);
    const out=get("SELECT Report FROM VR_INSPECTION WHERE MaPDX=? AND Kind='handover'",id);
    const previous=out?JSON.parse(out.Report):null;
    const start=previous?.date||p.NgayNhan;
    const planned=returning?p.NgayTra:p.NgayNhan;
    const data=input===undefined?{date:returning&&start>planned?start:planned,note:'Chưa ghi nhận hiện trạng chi tiết.',items:[]}:input;
    if(!data||!Array.isArray(data.items)||data.items.length>vehicles.length)fail('Danh sách kiểm tra không hợp lệ.');
    range(returning?start:p.NgayNhan,data.date);
    const clean=(v,n)=>{if(typeof v!=='string'||v.length>n)fail('Mô tả vượt giới hạn hoặc sai định dạng.');return v.trim();};
    const note=clean(data.note,350);
    if(!note)fail('Cần ghi tình trạng chung của xe.');
    const items=new Map();
    for(const item of data.items){
      if(!item||!vehicles.some(x=>x.MaXe===item.MaXe)||items.has(item.MaXe))fail('Xe không thuộc phiếu hoặc bị lặp.');
      const detail=clean(item.detail,240),fee=item.fee??0;
      if(!Number.isSafeInteger(fee)||fee<0||fee>1000000000||(!returning&&fee!==0))fail('Chi phí hư hỏng không hợp lệ.');
      if(!detail)fail('Ghi rõ tình trạng của xe được chọn.');
      items.set(item.MaXe,{detail,fee});
    }
    const daily=vehicles.reduce((s,x)=>s+x.DonGia,0);
    const days=returning?Math.max(0,(Date.parse(data.date)-Date.parse(p.NgayTra))/DAY):0;
    const damage=[...items.values()].reduce((s,x)=>s+x.fee,0),late=days*daily;
    const report={kind,date:data.date,note,actor,at:new Date().toISOString(),daily,days,late,damage,
      extra:damage+late,total:p.TongTien+damage+late,
      vehicles:vehicles.map(x=>({...x,...(items.get(x.MaXe)||{detail:'',fee:0})}))};
    if(!Number.isSafeInteger(report.total))fail('Tổng tiền vượt giới hạn.');
    run('INSERT INTO VR_INSPECTION VALUES(?,?,?)',id,kind,JSON.stringify(report));
  }
  return {read,sign,record};
}
module.exports={init,records};
