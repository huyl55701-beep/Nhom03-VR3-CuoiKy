'use strict';
const {fail}=require('./service');
const KINDS=['menu','banner','about','service','news','team'];
const TARGETS=['home','about','catalog','services','news','search','support'];
const photo='/photos/bundled-toyota-vios.jpg', kia='/photos/bundled-kia-morning.jpg', hyundai='/photos/bundled-hyundai-grand-i10.jpg';
const seed=[
 ...[['Trang chủ','home'],['Giới thiệu','about'],['Dịch vụ','services'],['Thuê xe','catalog'],['Tin tức','news']].map(([title,target],i)=>['menu',title,'','','',target,i+1]),
 ['banner','Khởi hành theo cách của bạn','Thuê xe trực tuyến','Tìm xe theo lịch, xem giá minh bạch và đặt xe thuận tiện.',photo,'search',1],
 ['banner','Tự do khám phá Đà Nẵng – Hội An','Xe nhỏ gọn','Chọn xe phù hợp cho hành trình cá nhân và gia đình.',kia,'search',2],
 ['about','Vehicle Rental – VR3','Giới thiệu chung','Dự án học phần Công nghệ phần mềm của Nhóm 03, mô phỏng nền tảng đặt thuê xe trực tuyến. Khách hàng tìm xe, xem giá theo ngày và theo dõi phiếu; nhân viên xử lý tiền cọc và giao nhận xe.',photo,'',1],
 ['about','Tầm nhìn và sứ mệnh','Định hướng','Xây dựng trải nghiệm đặt xe dễ dùng, minh bạch về giá và lịch thuê. Hệ thống hỗ trợ quản lý đội xe, giảm trùng lịch và tăng khả năng theo dõi đơn thuê.','','',2],
 ['about','Năng lực và cam kết','Đội ngũ','Nhóm phát triển gồm năm sinh viên. Sản phẩm minh họa quản lý xe, phân quyền, thanh toán cọc đối soát thủ công và hỗ trợ khách hàng. Đây là hệ thống demo học phần, không phải doanh nghiệp đang kinh doanh.','','',3],
 ['service','Thuê ô tô tự lái','Ô tô','Chọn ô tô 4 hoặc 7 chỗ, ngày nhận và trả xe. Giá và tình trạng được lấy từ danh mục xe.',photo,'search',1],
 ['service','Thuê xe máy','Xe máy','Lựa chọn xe máy theo lịch, phù hợp nhu cầu di chuyển trong thành phố.','','search',2],
 ['service','Thuê xe nhiều ngày','Dài ngày','Chọn khoảng ngày thuê; hệ thống tính tiền theo số ngày và ưu đãi hợp lệ.',hyundai,'search',3],
 ['service','Tư vấn xe có tài xế / đưa đón','Theo yêu cầu','Liên hệ nhân viên để được tư vấn. Chưa hỗ trợ đặt tài xế tự động trong bản demo.',kia,'support',4],
 ['news','5 lưu ý khi đặt xe trực tuyến','Kinh nghiệm','Kiểm tra ngày nhận và trả, loại xe, giá thuê, tiền cọc và điều kiện hủy. Kiểm tra giấy tờ và tình trạng xe lúc nhận. Giữ lại xác nhận đặt xe để đối chiếu.',photo,'',1],
 ['news','Hướng dẫn đặt xe trên Vehicle Rental','Hướng dẫn','Chọn ngày thuê và loại xe; thêm xe vào phiếu, nhập nơi giao nhận, áp dụng mã ưu đãi nếu có, xem tạm tính và xác nhận. Đăng nhập trước khi đặt xe.',kia,'',2],
 ['news','Thanh toán cọc và nhận xe','Hướng dẫn','Chọn MoMo QR cá nhân hoặc tiền mặt tại quầy. Nhân viên kiểm tra tiền thực nhận rồi xác nhận cọc; sau đó giao xe theo lịch. Có thể tải chứng từ XLSX sau xác nhận.',hyundai,'',3],
 ...[['Hoàng Gia Bảo','3120224008'],['Trần Hồ Trung Hậu','3120224053'],['Phạm Hồng Phong','3120224110'],['Nguyễn Hữu Tài','3120224126'],['Lê Công Huy','3120224069']].map(([title,category],i)=>['team',title,category,'Thành viên Nhóm 03','/team/member-'+(i+1)+'.png','',i+1])
];
function init(db){
 db.exec(`CREATE TABLE IF NOT EXISTS WEB_CONTENT(Id INTEGER PRIMARY KEY AUTOINCREMENT, Kind TEXT NOT NULL CHECK(Kind IN ('menu','banner','about','service','news','team')), Title TEXT NOT NULL, Category TEXT NOT NULL DEFAULT '', Body TEXT NOT NULL DEFAULT '', Image TEXT NOT NULL DEFAULT '', Target TEXT NOT NULL DEFAULT '', Position INTEGER NOT NULL DEFAULT 0, Published INTEGER NOT NULL DEFAULT 1 CHECK(Published IN(0,1))); CREATE TABLE IF NOT EXISTS WEB_CONTENT_INIT(Id INTEGER PRIMARY KEY CHECK(Id=1));`);
 if(!db.prepare('SELECT 1 FROM WEB_CONTENT_INIT').get()){db.exec('BEGIN IMMEDIATE');try{const add=db.prepare('INSERT INTO WEB_CONTENT(Kind,Title,Category,Body,Image,Target,Position) VALUES(?,?,?,?,?,?,?)');for(const row of seed)add.run(...row);db.exec('INSERT INTO WEB_CONTENT_INIT VALUES(1); COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}
 // One-time migration for databases created before the third banner was removed.
 if(!db.prepare('PRAGMA table_info(WEB_CONTENT_INIT)').all().some(c=>c.name==='BannerRefresh')) db.exec('ALTER TABLE WEB_CONTENT_INIT ADD COLUMN BannerRefresh INTEGER NOT NULL DEFAULT 0');
 if(!db.prepare('SELECT BannerRefresh FROM WEB_CONTENT_INIT WHERE Id=1').get().BannerRefresh){
   db.exec('BEGIN IMMEDIATE');try{
     db.prepare('UPDATE WEB_CONTENT SET Published=0 WHERE Kind=? AND Title=? AND Category=? AND Body=? AND Image=? AND Target=?').run('banner','Chuyến đi trọn vẹn','Đặt xe dễ dàng','Xem xe còn trống, chọn ưu đãi và theo dõi phiếu đặt xe.',hyundai,'search');
     db.exec('UPDATE WEB_CONTENT_INIT SET BannerRefresh=1 WHERE Id=1; COMMIT');
   }catch(e){db.exec('ROLLBACK');throw e;}
 }
}
function content(db){
 const all=(sql,...p)=>db.prepare(sql).all(...p), get=(sql,...p)=>db.prepare(sql).get(...p),run=(sql,...p)=>db.prepare(sql).run(...p);
 function list(publicOnly=false){return all('SELECT * FROM WEB_CONTENT '+(publicOnly?'WHERE Published=1 ':'')+'ORDER BY Position,Id');}
 function str(v,max,required=false){if(typeof v!=='string'||v.length>max||(required&&!v.trim()))fail('Nội dung không hợp lệ.');return v.trim();}
 function save(id,b){const kind=b.Kind;if(!KINDS.includes(kind))fail('Loại nội dung không hợp lệ.');const title=str(b.Title,150,true),category=str(b.Category??'',100),body=str(b.Body??'',12000),image=str(b.Image??'',550000),target=str(b.Target??'',30);if(target&&!TARGETS.includes(target)||kind==='menu'&&!target)fail('Trang liên kết không hợp lệ.');if(image&&!/^\/(?:photos\/bundled-[a-z0-9-]+\.jpg|team\/member-[1-5]\.png)$/.test(image)&&!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image))fail('Ảnh không hợp lệ. Hãy tải JPG, PNG hoặc WebP.');const position=Number(b.Position),published=Number(b.Published);if(!Number.isInteger(position)||position<0||position>99999||![0,1].includes(published))fail('Thứ tự hoặc trạng thái không hợp lệ.');const args=[kind,title,category,body,image,target,position,published];if(id){if(!run('UPDATE WEB_CONTENT SET Kind=?,Title=?,Category=?,Body=?,Image=?,Target=?,Position=?,Published=? WHERE Id=?',...args,id).changes)fail('Không tìm thấy nội dung.',404);}else id=Number(run('INSERT INTO WEB_CONTENT(Kind,Title,Category,Body,Image,Target,Position,Published) VALUES(?,?,?,?,?,?,?,?)',...args).lastInsertRowid);return get('SELECT * FROM WEB_CONTENT WHERE Id=?',id);}
 function remove(id){if(!run('DELETE FROM WEB_CONTENT WHERE Id=?',id).changes)fail('Không tìm thấy nội dung.',404);return {ok:true};}
 return {list,save,remove};
}
module.exports={init,content};
