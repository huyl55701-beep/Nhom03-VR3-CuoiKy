'use strict';
const crypto=require('node:crypto');
const {fail}=require('./service');
const hash=(p,s=crypto.randomBytes(16).toString('hex'))=>s+':'+crypto.scryptSync(p,s,64).toString('hex');
function verify(p,h){if(typeof p!=='string'||p.length>128)return false;const [s,d]=h.split(':');return crypto.timingSafeEqual(Buffer.from(d,'hex'),Buffer.from(hash(p,s).split(':')[1],'hex'));}
const required=(v,n=100)=>{if(typeof v!=='string'||!v.trim()||v.trim().length>n)fail('Thông tin bắt buộc không hợp lệ.');return v.trim();};
const optional=(v,n=255)=>v==null||v===''?'':required(v,n);
const integer=(v,min,max)=>{const n=Number(v);if(v===''||v==null||!Number.isSafeInteger(n)||n<min||n>max)fail('Giá trị số không hợp lệ.');return n;};
function initAdmin(db){
 db.exec(`CREATE TABLE IF NOT EXISTS TAI_KHOAN (Username TEXT PRIMARY KEY COLLATE NOCASE, PasswordHash TEXT NOT NULL, Role TEXT NOT NULL CHECK(Role IN ('customer','staff','admin')), PersonId INTEGER NOT NULL, Active INTEGER NOT NULL DEFAULT 1 CHECK(Active IN (0,1)), UNIQUE(Role,PersonId));
 CREATE TABLE IF NOT EXISTS XE_MEDIA (MaXe INTEGER PRIMARY KEY REFERENCES XE ON DELETE CASCADE, MoTa TEXT NOT NULL DEFAULT '', Anh1 TEXT NOT NULL DEFAULT '', Anh2 TEXT NOT NULL DEFAULT '', Anh3 TEXT NOT NULL DEFAULT '');
 CREATE TABLE IF NOT EXISTS CAI_DAT (Id INTEGER PRIMARY KEY CHECK(Id=1), DepositRate REAL NOT NULL CHECK(DepositRate BETWEEN 0 AND 1), Pickup TEXT NOT NULL, Dropoff TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS ADMIN_LOG (Id INTEGER PRIMARY KEY AUTOINCREMENT, Actor TEXT NOT NULL, Action TEXT NOT NULL, Target TEXT NOT NULL, At TEXT NOT NULL);
 INSERT OR IGNORE INTO CAI_DAT(Id,DepositRate,Pickup,Dropoff) VALUES(1,0.3,'Đà Nẵng','Đà Nẵng');`);
 db.exec('CREATE TABLE IF NOT EXISTS VR_RECOVERY (Username TEXT PRIMARY KEY COLLATE NOCASE REFERENCES TAI_KHOAN(Username) ON DELETE CASCADE ON UPDATE CASCADE, CodeHash TEXT NOT NULL, BoundHash TEXT NOT NULL)');
 const carCols=db.prepare('PRAGMA table_info(XE)').all().map(c=>c.name);
 for(const col of ['MauSac','NhomXe'])if(!carCols.includes(col))db.exec(`ALTER TABLE XE ADD COLUMN ${col} TEXT NOT NULL DEFAULT ''`);
 if(!carCols.includes('MauSac'))db.exec(`UPDATE XE SET MauSac=CASE TenXe
   WHEN 'Honda Vision' THEN 'Trắng'
   WHEN 'Honda Wave Alpha' THEN 'Trắng'
   WHEN 'Honda Future 125' THEN 'Trắng'
   WHEN 'Yamaha Janus' THEN 'Trắng'
   WHEN 'Yamaha Grande' THEN 'Trắng'
   WHEN 'Honda Lead 125' THEN 'Xanh dương'
   WHEN 'Honda Air Blade' THEN 'Đỏ'
   WHEN 'Honda SH Mode' THEN 'Trắng'
   WHEN 'Honda Winner X' THEN 'Trắng'
   WHEN 'Honda Vario 160' THEN 'Trắng'
   WHEN 'Vespa Sprint' THEN 'Trắng'
   WHEN 'Yamaha Exciter 155' THEN 'Trắng'
   WHEN 'Toyota Vios' THEN 'Trắng'
   WHEN 'Toyota Innova' THEN 'Bạc'
   WHEN 'Hyundai Accent' THEN 'Bạc'
   WHEN 'Kia Morning' THEN 'Xanh dương'
   WHEN 'Hyundai Grand i10' THEN 'Trắng'
   WHEN 'Mazda 2' THEN 'Đỏ'
   WHEN 'Mitsubishi Attrage' THEN 'Trắng'
   WHEN 'Honda City' THEN 'Trắng'
   WHEN 'Mazda 3' THEN 'Xanh dương'
   WHEN 'Kia K3' THEN 'Trắng'
   WHEN 'VinFast Fadil' THEN 'Hồng'
   WHEN 'Mitsubishi Xpander' THEN 'Bạc'
   WHEN 'Suzuki Ertiga' THEN 'Bạc'
   WHEN 'Toyota Fortuner' THEN 'Trắng'
   WHEN 'Ford Everest' THEN 'Trắng'
   WHEN 'Kia Carnival' THEN 'Bạc'
   WHEN 'Hyundai Santa Fe' THEN 'Xám'
   WHEN 'Toyota Avanza Premio' THEN 'Bạc'
   ELSE '' END`);
 if(!carCols.includes('NhomXe'))db.exec("UPDATE XE SET NhomXe=CASE WHEN MaLoai=1 THEN 'Xe máy' ELSE 'Ô tô tự lái' END");
 if(!carCols.includes('NoiBat')){db.exec('ALTER TABLE XE ADD COLUMN NoiBat INTEGER NOT NULL DEFAULT 0 CHECK(NoiBat IN (0,1))');db.exec("UPDATE XE SET NoiBat=1 WHERE TenXe IN ('Toyota Vios','Kia Morning','Hyundai Grand i10')");}
 const cols=db.prepare('PRAGMA table_info(CAI_DAT)').all().map(c=>c.name);
 if(!cols.includes('MinDays'))db.exec('ALTER TABLE CAI_DAT ADD COLUMN MinDays INTEGER NOT NULL DEFAULT 1 CHECK(MinDays BETWEEN 1 AND 30)');
 if(!cols.includes('CancelApproved'))db.exec('ALTER TABLE CAI_DAT ADD COLUMN CancelApproved INTEGER NOT NULL DEFAULT 1 CHECK(CancelApproved IN (0,1))');
 if(!db.prepare('SELECT 1 FROM TAI_KHOAN LIMIT 1').get()){
 const stmt=db.prepare('INSERT INTO TAI_KHOAN VALUES(?,?,?,?,1)');
 for(const [u,r,id] of [['an','customer',1],['binh','customer',2],['staff','staff',1],['admin','admin',1]])stmt.run(u,hash('demo123'),r,id);
 }
}
function adminService(db){
 const all=(s,...p)=>db.prepare(s).all(...p),get=(s,...p)=>db.prepare(s).get(...p),run=(s,...p)=>db.prepare(s).run(...p);
 const tx=f=>{db.exec('BEGIN IMMEDIATE');try{const r=f();db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}};
 const log=(actor,action,target)=>run('INSERT INTO ADMIN_LOG(Actor,Action,Target,At) VALUES(?,?,?,?)',actor,action,String(target),new Date().toISOString());
 const identity=u=>{const a=get('SELECT Username,Role,PersonId,Active FROM TAI_KHOAN WHERE Username=?',u);if(!a||!a.Active)return null;const row=a.Role==='customer'?get('SELECT HoTen FROM KHACH_HANG WHERE MaKH=?',a.PersonId):get('SELECT HoTen FROM NHAN_VIEN WHERE MaNV=?',a.PersonId);return {username:a.Username,role:a.Role,id:a.PersonId,name:a.Role==='admin'&&a.Username==='admin'?'Quản trị viên':row?.HoTen||a.Username};};
 const authenticate=(u,p)=>{if(typeof u!=='string')return null;const a=get('SELECT PasswordHash FROM TAI_KHOAN WHERE Username=?',u);return a&&verify(p,a.PasswordHash)?identity(u):null;};
 const vehicles=()=>all(`SELECT x.*,l.TenLoai,l.SoCho,COALESCE(m.MoTa,'') MoTa,COALESCE(m.Anh1,'') Anh1,COALESCE(m.Anh2,'') Anh2,COALESCE(m.Anh3,'') Anh3 FROM XE x JOIN LOAI_XE l USING(MaLoai) LEFT JOIN XE_MEDIA m USING(MaXe) ORDER BY x.MaXe`);
 const fleet=()=>all(`SELECT x.MaXe,x.TenXe,x.BienSo,x.HangXe,x.GiaThueNgay,x.TrangThai,l.TenLoai,
 (SELECT p.MaPDX FROM CHI_TIET_DAT_XE c JOIN PHIEU_DAT_XE p USING(MaPDX) WHERE c.MaXe=x.MaXe AND p.TrangThai='Đang thuê' LIMIT 1) MaPDX,
 (SELECT p.NgayTra FROM CHI_TIET_DAT_XE c JOIN PHIEU_DAT_XE p USING(MaPDX) WHERE c.MaXe=x.MaXe AND p.TrangThai='Đang thuê' LIMIT 1) NgayTra,
 (SELECT COUNT(*) FROM CHI_TIET_DAT_XE c JOIN PHIEU_DAT_XE p USING(MaPDX) WHERE c.MaXe=x.MaXe AND p.TrangThai IN ('Chờ duyệt','Đã duyệt')) SoPhieuDat
 FROM XE x JOIN LOAI_XE l USING(MaLoai) ORDER BY x.MaXe`);
 const active=id=>get("SELECT 1 FROM CHI_TIET_DAT_XE c JOIN PHIEU_DAT_XE p USING(MaPDX) WHERE c.MaXe=? AND p.TrangThai IN ('Chờ duyệt','Đã duyệt','Đang thuê')",id);
 function photo(v){if(v==null||v==='')return '';if(typeof v!=='string'||v.length>550000||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v))fail('Ảnh phải là JPG, PNG hoặc WebP, tối đa 400 KB sau nén.');return v;}
 function vehicleSave(id,b,actor){return tx(()=>{const plate=required(b.BienSo,20).toUpperCase(),name=required(b.TenXe),brand=required(b.HangXe,50),type=integer(b.MaLoai,1,999999),price=integer(b.GiaThueNgay,0,100000000),status=required(b.TrangThai,20);if(!get('SELECT 1 FROM LOAI_XE WHERE MaLoai=?',type))fail('Loại xe không tồn tại.');const old=id?get('SELECT * FROM XE WHERE MaXe=?',id):null;if(id&&!old)fail('Không tìm thấy xe.',404);if(!['Sẵn sàng','Bảo trì','Đang thuê'].includes(status)||status==='Đang thuê'&&old?.TrangThai!==status||old?.TrangThai==='Đang thuê'&&status!==old.TrangThai)fail('Trạng thái đang thuê do nghiệp vụ phiếu quản lý.');if(old&&active(id)&&(status==='Bảo trì'&&old.TrangThai!==status||type!==old.MaLoai))fail('Xe có phiếu hiệu lực, không thể bảo trì hoặc đổi loại.');const dup=get('SELECT MaXe FROM XE WHERE BienSo=?',plate);if(dup&&dup.MaXe!==id)fail('Biển số đã tồn tại.');const pics=[1,2,3].map(i=>photo(b['Anh'+i]));const desc=optional(b.MoTa,1500);if(id)run('UPDATE XE SET BienSo=?,TenXe=?,HangXe=?,MaLoai=?,GiaThueNgay=?,TrangThai=? WHERE MaXe=?',plate,name,brand,type,price,status,id);else id=Number(run('INSERT INTO XE(BienSo,TenXe,HangXe,MaLoai,GiaThueNgay,TrangThai) VALUES(?,?,?,?,?,?)',plate,name,brand,type,price,status).lastInsertRowid);run('UPDATE XE SET MauSac=?,NhomXe=?,NoiBat=? WHERE MaXe=?',optional(b.MauSac??old?.MauSac,50),optional(b.NhomXe??old?.NhomXe,80),integer(b.NoiBat??old?.NoiBat??0,0,1),id);run('INSERT OR REPLACE INTO XE_MEDIA VALUES(?,?,?,?,?)',id,desc,...pics);log(actor,'Lưu xe',id);return {id};});}
 function vehicleDelete(id,actor){return tx(()=>{if(!get('SELECT 1 FROM XE WHERE MaXe=?',id))fail('Không tìm thấy xe.',404);if(get('SELECT 1 FROM CHI_TIET_DAT_XE WHERE MaXe=?',id))fail('Xe đã có lịch sử đặt; không thể xóa.');run('DELETE FROM XE WHERE MaXe=?',id);log(actor,'Xóa xe',id);return {ok:true};});}
 function typeSave(id,b,actor){return tx(()=>{const n=required(b.TenLoai,50),seats=integer(b.SoCho,1,60);if(get('SELECT 1 FROM LOAI_XE WHERE lower(TenLoai)=lower(?) AND MaLoai<>?',n,id||0))fail('Tên loại đã tồn tại.');if(id){if(!get('SELECT 1 FROM LOAI_XE WHERE MaLoai=?',id))fail('Không tìm thấy loại.',404);run('UPDATE LOAI_XE SET TenLoai=?,SoCho=? WHERE MaLoai=?',n,seats,id);}else id=Number(run('INSERT INTO LOAI_XE(TenLoai,SoCho) VALUES(?,?)',n,seats).lastInsertRowid);log(actor,'Lưu loại xe',id);return {id};});}
 function typeDelete(id,actor){return tx(()=>{if(get('SELECT 1 FROM XE WHERE MaLoai=?',id))fail('Loại đang có xe.');if(!run('DELETE FROM LOAI_XE WHERE MaLoai=?',id).changes)fail('Không tìm thấy loại.',404);log(actor,'Xóa loại xe',id);return {ok:true};});}
 function people(kind){const c=kind==='customers';return all(c?`SELECT k.*,a.Username,a.Active,(SELECT COUNT(*) FROM PHIEU_DAT_XE p WHERE p.MaKH=k.MaKH) SoPhieu FROM KHACH_HANG k LEFT JOIN TAI_KHOAN a ON a.Role='customer' AND a.PersonId=k.MaKH ORDER BY k.MaKH`:`SELECT n.*,a.Username,a.Active,a.Role FROM NHAN_VIEN n LEFT JOIN TAI_KHOAN a ON a.Role IN ('staff','admin') AND a.PersonId=n.MaNV AND a.Username<>'admin' ORDER BY n.MaNV`);}
 function personSave(kind,id,b,actor){return tx(()=>{const c=kind==='customers', table=c?'KHACH_HANG':'NHAN_VIEN', key=c?'MaKH':'MaNV';const name=required(b.HoTen),phone=required(b.SDT,15),role=c?'customer':b.Role;if(!c&&id===1&&role!=='staff')fail('Nhân viên mẫu số 1 không thể đổi thành admin hệ thống.');if(!c&&!['staff','admin'].includes(role))fail('Vai trò không hợp lệ.');let a=id?get(`SELECT * FROM TAI_KHOAN WHERE PersonId=? AND ${c?"Role='customer'":"Role IN ('staff','admin') AND Username<>'admin'"}`,id):null;const user=required(b.Username,40).toLowerCase();if(!/^[a-z0-9_.-]{3,40}$/.test(user)||user==='admin')fail('Tên đăng nhập không hợp lệ hoặc dành riêng.');if(a&&a.Username===actor)fail('Không tự thay đổi tài khoản đang đăng nhập.');if(get('SELECT 1 FROM TAI_KHOAN WHERE Username=? AND Username<>?',user,a?.Username||''))fail('Tên đăng nhập đã tồn tại.');const password=b.Password;if((!a||password)&& (typeof password!=='string'||password.length<6||password.length>128))fail('Mật khẩu từ 6 đến 128 ký tự.');if(id&&!get(`SELECT 1 FROM ${table} WHERE ${key}=?`,id))fail('Không tìm thấy hồ sơ.',404);if(c){const cccd=required(b.CCCD,12);if(!/^\d{12}$/.test(cccd))fail('CCCD phải gồm 12 chữ số.');if(get('SELECT 1 FROM KHACH_HANG WHERE CCCD=? AND MaKH<>?',cccd,id||0))fail('CCCD đã tồn tại.');const vals=[name,phone,optional(b.Email,100),cccd,optional(b.SoGPLX,20),optional(b.DiaChi)];if(id)run('UPDATE KHACH_HANG SET HoTen=?,SDT=?,Email=?,CCCD=?,SoGPLX=?,DiaChi=? WHERE MaKH=?',...vals,id);else id=Number(run('INSERT INTO KHACH_HANG(HoTen,SDT,Email,CCCD,SoGPLX,DiaChi) VALUES(?,?,?,?,?,?)',...vals).lastInsertRowid);}else{if(id)run('UPDATE NHAN_VIEN SET HoTen=?,SDT=? WHERE MaNV=?',name,phone,id);else id=Number(run('INSERT INTO NHAN_VIEN(HoTen,SDT) VALUES(?,?)',name,phone).lastInsertRowid);}const enabled=integer(b.Active,0,1);if(a)run('UPDATE TAI_KHOAN SET Username=?,PasswordHash=?,Role=?,Active=? WHERE Username=?',user,password?hash(password):a.PasswordHash,role,enabled,a.Username);else run('INSERT INTO TAI_KHOAN VALUES(?,?,?,?,?)',user,hash(password),role,id,enabled);log(actor,'Lưu '+kind,id);return {id};});}
 // Đăng ký công khai: chỉ tạo khách hàng, không nhận quyền/trạng thái/mã hồ sơ từ client.
 function registerCustomer(b){
  const username=required(b.username,40).toLowerCase();
  const password=b.password;
  if(typeof password!=='string'||password.length<6||password.length>128)fail('Mật khẩu từ 6 đến 128 ký tự.');
  if(password!==b.confirmPassword)fail('Mật khẩu xác nhận không khớp.');
  const phone=required(b.SDT,15);
  if(!/^0[0-9]{9}$/.test(phone))fail('Số điện thoại gồm 10 chữ số, bắt đầu bằng 0.');
  const email=optional(b.Email,100);
  if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail('Email không hợp lệ.');
  const {id}=personSave('customers',null,{HoTen:b.HoTen,SDT:phone,Email:email,CCCD:b.CCCD,SoGPLX:'',DiaChi:b.DiaChi,Username:username,Password:password,Active:1},'self:'+username);
  return {id,username,role:'customer',recoveryCode:issueRecovery(username,password)};
 }
 function personDelete(kind,id,actor){return tx(()=>{const c=kind==='customers',a=get(`SELECT Username FROM TAI_KHOAN WHERE PersonId=? AND ${c?"Role='customer'":"Role IN ('staff','admin') AND Username<>'admin'"}`,id);if(a?.Username===actor||!c&&id===1)fail('Không thể xóa tài khoản hệ thống/đang sử dụng.');if(get(`SELECT 1 FROM PHIEU_DAT_XE WHERE ${c?'MaKH':'MaNV'}=?`,id))fail('Đã có lịch sử phiếu; hãy khóa tài khoản thay vì xóa.');if(a)run('DELETE FROM TAI_KHOAN WHERE Username=?',a.Username);if(!run(`DELETE FROM ${c?'KHACH_HANG WHERE MaKH':'NHAN_VIEN WHERE MaNV'}=?`,id).changes)fail('Không tìm thấy hồ sơ.',404);log(actor,'Xóa '+kind,id);return {ok:true};});}
 function settingsSave(b,actor){const rate=Number(b.DepositRate);if(b.DepositRate===''||b.DepositRate==null||!Number.isFinite(rate)||rate<0||rate>1)fail('Tỷ lệ cọc phải từ 0 đến 100%.');return tx(()=>{run('UPDATE CAI_DAT SET DepositRate=?,Pickup=?,Dropoff=?,MinDays=?,CancelApproved=? WHERE Id=1',rate,required(b.Pickup),required(b.Dropoff),integer(b.MinDays??1,1,30),integer(b.CancelApproved??1,0,1));log(actor,'Cài đặt','1');return settings();});}
 const settings=()=>get('SELECT * FROM CAI_DAT WHERE Id=1');
 function dashboard(){return {fleet:all('SELECT TrangThai,COUNT(*) n FROM XE GROUP BY TrangThai'),orders:all('SELECT TrangThai,COUNT(*) n,COALESCE(SUM(TongTien),0) total FROM PHIEU_DAT_XE GROUP BY TrangThai'),customers:get('SELECT COUNT(*) n FROM KHACH_HANG').n,staff:get('SELECT COUNT(*) n FROM NHAN_VIEN').n,promos:all('SELECT k.MaCode,COUNT(p.MaPDX) n FROM KHUYEN_MAI k LEFT JOIN PHIEU_DAT_XE p USING(MaKM) GROUP BY k.MaKM ORDER BY n DESC'),revenue:all("SELECT substr(NgayTra,1,7) month,SUM(TongTien) total FROM PHIEU_DAT_XE WHERE TrangThai='Hoàn thành' GROUP BY month ORDER BY month DESC LIMIT 6").reverse(),logs:all('SELECT * FROM ADMIN_LOG ORDER BY Id DESC LIMIT 15')};}
 function assign(id,b,actor){return tx(()=>{const nv=integer(b.MaNV,1,999999);if(!get("SELECT 1 FROM NHAN_VIEN n JOIN TAI_KHOAN a ON n.MaNV=a.PersonId WHERE n.MaNV=? AND a.Role IN ('staff','admin') AND a.Active=1 AND a.Username<>'admin'",nv))fail('Nhân viên không tồn tại.');if(!run("UPDATE PHIEU_DAT_XE SET MaNV=? WHERE MaPDX=? AND TrangThai IN ('Chờ duyệt','Đã duyệt','Đang thuê')",nv,id).changes)fail('Không thể phân công phiếu này.');log(actor,'Phân công phiếu',id);return {ok:true};});}
 function issueRecovery(username,password){
  const a=authenticate(username,password);if(!a)fail('Mật khẩu hiện tại không đúng.');
  const code=crypto.randomBytes(18).toString('hex').toUpperCase().match(/.{6}/g).join('-');
  const current=get('SELECT PasswordHash FROM TAI_KHOAN WHERE Username=?',a.username);
  run('INSERT OR REPLACE INTO VR_RECOVERY VALUES(?,?,?)',a.username,crypto.createHash('sha256').update(code.replace(/-/g,'')).digest('hex'),current.PasswordHash);return code;
 }
 function resetPassword(b){return tx(()=>{
  const username=typeof b.username==='string'?b.username.trim().slice(0,40):'';
  const code=typeof b.recoveryCode==='string'?b.recoveryCode.trim().replace(/[\s-]/g,'').toUpperCase():'';
  const a=get('SELECT a.Username,a.PasswordHash,a.Active,r.CodeHash,r.BoundHash FROM TAI_KHOAN a JOIN VR_RECOVERY r USING(Username) WHERE a.Username=?',username);
  if(!a||!a.Active||a.PasswordHash!==a.BoundHash||!/^[A-F0-9]{36}$/.test(code)||!crypto.timingSafeEqual(Buffer.from(a.CodeHash,'hex'),crypto.createHash('sha256').update(code).digest()))fail('Tên đăng nhập hoặc mã khôi phục không hợp lệ.');
  if(typeof b.newPassword!=='string'||b.newPassword.length<6||b.newPassword.length>128||b.newPassword!==b.confirmPassword)fail('Mật khẩu mới từ 6–128 ký tự và phải khớp xác nhận.');
  run('UPDATE TAI_KHOAN SET PasswordHash=? WHERE Username=?',hash(b.newPassword),a.Username);run('DELETE FROM VR_RECOVERY WHERE Username=?',a.Username);return {ok:true,username:a.Username};
 });}
 function changePassword(username,b){if(!authenticate(username,b.oldPassword))fail('Mật khẩu hiện tại không đúng.',400);if(typeof b.newPassword!=='string'||b.newPassword.length<6||b.newPassword.length>128||b.newPassword!==b.confirmPassword)fail('Mật khẩu mới từ 6–128 ký tự và phải khớp xác nhận.');run('UPDATE TAI_KHOAN SET PasswordHash=? WHERE Username=?',hash(b.newPassword),username);return {ok:true};}
 return {issueRecovery,resetPassword,changePassword,identity,authenticate,registerCustomer,vehicles,fleet,vehicleSave,vehicleDelete,typeSave,typeDelete,people,personSave,personDelete,settings,settingsSave,dashboard,assign,log};
}
module.exports={initAdmin,adminService};
