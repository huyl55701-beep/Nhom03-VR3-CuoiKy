'use strict';
const fs=require('node:fs'),path=require('node:path');
const {PDFDocument,rgb,fontkit}=require('../vendor/pdf/renderer.cjs');
const face=s=>fs.readFileSync(path.join(__dirname,'../vendor/pdf/DejaVuSans'+s+'.ttf'));
const regular=face(''),bold=face('-Bold');
const hex=s=>rgb(...s.match(/../g).map(x=>parseInt(x,16)/255));
const white=hex('ffffff'),ink=hex('192335'),gray=hex('526073');
const money=n=>n.toLocaleString('vi-VN')+' đ';
const date=s=>s.split('-').reverse().join('/');
const time=s=>new Date(s).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
const clean=v=>String(v??'').normalize('NFC').replace(/\s+/gu,' ').trim();
const schemes=[
  ['30204E','6543AD','F1ECFC','E1D5F8','FF927E','813027','FFF1EC','AB8BE3'],
  ['092F46','00667A','E5F6F6','BEE6EA','FFD16A','784410','FFF4D9','44D7D1']
].map(p=>p.map(hex));
async function generate(r,inspection,paid){
  const doc=await PDFDocument.create();doc.registerFontkit(fontkit);
  const normal=await doc.embedFont(regular,{subset:true}),heavy=await doc.embedFont(bold,{subset:true});
  const [deep,accent,pale,rule,bright,warm,wash,light]=schemes[+inspection];
  const p=r.contract, title=inspection?'Biên bản giao nhận xe':'Hợp đồng thuê xe';
  const code=(inspection?'BB':'HĐ')+'–'+String(p.MaPDX).padStart(4,'0');
  const status=inspection?(r.reports.return?'ĐÃ NHẬN LẠI XE':'ĐÃ GIAO XE'):(r.staff&&r.customer?'ĐÃ KÝ HAI BÊN':'BẢN CHỜ KÝ');
  const n=p.chiTiet.length, hasAppendix=n>3;
  const end=780, left=34, right=561, width=527;
  doc.setTitle(title+' · '+code);doc.setAuthor('VR3 · Nhóm 03');
  let page,y;
  function text(v,x,top,size=10,font=normal,color=ink,align='left',max=Infinity){
    v=clean(v);if(!v)return;
    const w=font.widthOfTextAtSize(v,size);
    if(w>max)size*=max/w;
    const offset=font.widthOfTextAtSize(v,size)*(align==='right'?1:align==='center'?.5:0);
    page.drawText(v,{x:x-offset,y:842-top-size,size,font,color});
  }
  function box(x,top,w,h,color){page.drawRectangle({x,y:842-top-h,width:w,height:h,color});}
  function line(x1,y1,x2,y2,color=rule,thickness=.7,dashArray){
    page.drawLine({start:{x:x1,y:842-y1},end:{x:x2,y:842-y2},color,thickness,dashArray});
  }
  function dot(x,top,r,color){page.drawCircle({x,y:842-top,size:r,color});}
  function svg(d,x,t,opts){page.drawSvgPath(d,{x,y:842-t,...opts});}
  function wrap(v,w,size=10,font=normal){
    const lines=[];let current='';
    for(const word of clean(v).split(' ')){
      const s=current?current+' '+word:word;
      if(font.widthOfTextAtSize(s,size)<=w){current=s;continue;}
      if(current)lines.push(current);
      current='';
      for(const ch of word){
        if(font.widthOfTextAtSize(current+ch,size)>w){lines.push(current);current='';}
        current+=ch;
      }
    }
    return [...lines,current];
  }
  function lines(a,x,t,sz=10,font=normal,col=ink,lh=14){
    a.forEach((v,i)=>text(v,x,t+i*lh,sz,font,col));
  }
  function logo(x,t){
    for(let j=0;j<3;j++)svg('M0 13 L6 0 H11 L5 13 Z',x+8*j,t,{color:j===2?bright:light});
    text('VR3',x+35,t-3,14,heavy,white);
  }
  // Vector track with two distinct routes. It prints without external assets.
  function track(){
    const d=inspection?'M0 118 L88 30 Q98 20 112 20 H147 C180 20 180 71 147 71 H112 C92 71 92 102 112 102 H244':
      'M0 118 L76 42 C120 -2 166 39 128 77 L111 94 C88 117 127 143 163 107 L252 18';
    const x=361;
    for(const [size,col] of [[26,light],[22,deep],[17,accent],[13,deep]])
      svg(d,x,0,{borderColor:col,borderWidth:size});
    svg(d,x,0,{borderColor:white,borderWidth:1.3,borderDashArray:[6,5]});
    const px=x+(inspection?146:130),py=inspection?20:75;
    dot(px,py,7,bright);dot(px,py,3,deep);
  }
  function next(cover=false){
    page=doc.addPage([595,842]);
    if(cover){
      box(0,0,595,152,deep);track();box(0,109,595,57,white);
      logo(left,21);text('VEHICLE RENTAL   /   NHÓM 03',119,23,8,heavy,white);
      text(title,left-1,48,27,heavy,white,'left',356);
      text('PHIẾU #'+p.MaPDX+'     /     '+code,left,87,8.5,heavy,light);
      box(0,109,372,4,accent);box(372,109,223,4,bright);
      y=130;
    }else{
      box(0,0,595,53,deep);logo(left,20);text(title,122,17,13,heavy,white);
      text(code,right,18,11,heavy,bright,'right',124);
      box(0,53,118,3,bright);y=72;
    }
  }
  const need=h=>{if(y+h>end)next();};
  function section(no,label,aside=''){
    need(47);
    box(left,y,23,18,accent);text(no,left+11.5,y+3,8.5,heavy,white,'center');
    text(label,66,y-.3,13,heavy,deep);
    text(aside,right,y+3,8.5,heavy,accent,'right',216);
    y+=26;
  }
  function parties(){
    const name=wrap(p.HoTen,230,11,heavy);
    const high=50+name.length*14;
    box(left,y,width,high,pale);
    text(inspection?'NGƯỜI THUÊ':'BÊN B   /   NGƯỜI THUÊ',46,y+9,8,heavy,accent);
    lines(name,46,y+22,11,heavy,deep);
    text(p.SDT,46,y+high-21,9.5,normal,gray);
    line(296,y+10,296,y+high-10,rule,1);
    text(inspection?'ĐƠN VỊ BÀN GIAO':'BÊN A   /   ĐƠN VỊ CHO THUÊ',310,y+9,8,heavy,accent);
    text('Vehicle Rental VR3',310,y+22,11,heavy,deep);
    text(status,310,y+high-21,8.5,heavy,accent);
    y+=high+11;
    const route=[[p.NgayNhan,p.DiaDiemNhan,'NHẬN XE'],[p.NgayTra,p.DiaDiemTra,'HẸN TRẢ']];
    const locs=route.map(x=>wrap(x[1],230,9.5,normal));
    const top=y;
    line(43,top+9,309,top+9,rule,1.3,[3,3]);
    route.forEach(([day,,label],i)=>{
      const x=43+i*266;
      dot(x,y+9,7.5,accent);text(i?'B':'A',x,y+4,7.5,heavy,white,'center');
      box(x+13,y,155,18,white);text(label,x+16,y+3.5,8,heavy,gray);
      text(date(day),x+72,y+1,10.5,heavy,deep);
      lines(locs[i],x+16,y+21,9.5,normal,ink,13);
    });
    y+=32+Math.max(...locs.map(a=>a.length))*13;
  }
  function paragraph(content){
    const a=wrap(content,506,9.5);
    need(14*a.length+7);box(left+1,y+4,5,5,accent);
    lines(a,48,y,9.5,normal,ink,14);y+=14*a.length+6;
  }
  function stat(x,w,label,value,reverse=false){
    box(x,y,w,49,reverse?deep:pale);
    text(label,x+10,y+8,7.8,heavy,reverse?light:accent);
    text(value,x+10,y+21,13,heavy,reverse?white:deep,'left',w-20);
  }
  function signature(sig,label,x,h){
    box(x,y,256,h,pale);box(x,y,256,3,accent);
    text(label,x+13,y+10,9,heavy,deep);
    box(x+11,y+30,234,64,white);
    if(sig){
      const pt=([a,b])=>({x:x+41+a*.29,y:842-y-33-b*.29});
      for(const stroke of sig.lines)for(let i=1;i<stroke.length;i++)
        page.drawLine({start:pt(stroke[i-1]),end:pt(stroke[i]),thickness:1.28,color:deep});
      lines(wrap(sig.name,230,9.5,heavy),x+13,y+101,9.5,heavy,deep,13);
      text(time(sig.at)+'  (VN)',x+13,y+h-19,8,normal,gray);
    }else{
      text('Chưa ký',x+128,y+56,10,normal,gray,'center');
      text('Chờ xác nhận trên tài khoản',x+13,y+102,9,normal,gray);
    }
  }
  function recordBlock(a,number){
    const note=wrap(a.note,490,9.5);
    const author=wrap('Người lập · '+a.actor+'   /   '+time(a.at)+' (VN)',490,8.5);
    const h=40+note.length*13+author.length*12;
    need(h+8);
    box(left,y,width,h,pale);box(left,y,4,h,accent);
    text(number+'    '+(a.kind==='handover'?'GIAO XE':'NHẬN LẠI XE'),49,y+9,9,heavy,accent);
    text(date(a.date),right-14,y+7,10.5,heavy,deep,'right');
    lines(author,49,y+25,8.5,normal,gray,12);
    lines(note,49,y+29+author.length*12,9.5,normal,ink,13);
    y+=h+7;
  }
  // Vehicles are matched by ID across the two inspections, not by row order.
  function vehicleRows(){
    if(!inspection)return p.chiTiet.map((v,i)=>[i+1,v.TenXe,v.BienSo,v.SoNgay,money(v.DonGia),money(v.ThanhTien)]);
    const byId=kind=>new Map((r.reports[kind]?.vehicles||[]).map(v=>[v.MaXe,v]));
    const a=byId('handover'),b=byId('return');
    const detail=v=>v?(v.detail||'Theo ghi nhận chung'):'Chưa ghi nhận';
    return p.chiTiet.map((x,i)=>{
      const sent=a.get(x.MaXe),back=b.get(x.MaXe),v=sent||back||x;
      const renamed=back&&sent&&(sent.TenXe!==back.TenXe||sent.BienSo!==back.BienSo);
      return [i+1,v.TenXe,v.BienSo,detail(sent),(renamed?back.TenXe+' · '+back.BienSo+' · ':'')+detail(back),back?money(back.fee):'—'];
    });
  }
  function table(data,appendix){
    const head=inspection?['STT','Xe','Biển số','Khi giao','Khi trả','Hư hỏng (đ)']:['STT','Xe','Biển số','Ngày','Đơn giá/ngày','Thành tiền'];
    const widths=inspection?[30,106,79,112,112,88]:[30,145,83,42,112,115];
    const positions=widths.map((_,i)=>left+widths.slice(0,i).reduce((a,b)=>a+b,0));
    const size=inspection?8.25:8.75;
    function draw(cells,heading=false,index=0){
      const font=heading?heavy:normal,sz=heading?8:size;
      const cols=cells.map((v,i)=>wrap(v,widths[i]-10,sz,font));
      const high=heading?24:Math.max(25,Math.max(...cols.map(arr=>arr.length))*11.5+9);
      if(!heading&&y+high>end)start(true);
      const flagged=inspection&&!heading&&Number.parseInt(cells[5],10)>0;
      box(left,y,width,high,heading?deep:flagged?wash:index%2===0?pale:white);
      if(flagged)box(left,y,3,high,bright);
      cols.forEach((a,i)=>{
        const align=(i===0||(!inspection&&i===3))?'center':i===5||(!inspection&&i===4)?'right':'left';
        const x=positions[i]+(align==='center'?widths[i]/2:align==='right'?widths[i]-6:6);
        const f=heading||i===0||i===5?heavy:normal;
        a.forEach((s,j)=>text(s,x,y+(high-a.length*11.5)/2+1+j*11.5,sz,f,heading?white:flagged?warm:i===0?accent:ink,align,widths[i]-10));
      });
      y+=high;
    }
    function start(newPage){
      if(newPage)next();
      if(appendix||newPage){
        text(inspection?'Hiện trạng từng xe':'Danh sách xe thuê',left,y,15,heavy,deep);
        text(n+' XE     /     '+code,right,y+4,8.5,heavy,accent,'right');
        y+=30;
      }
      draw(head,true);
    }
    start(appendix);data.forEach((row,i)=>draw(row,false,i));y+=12;
  }
  function summaryRow(k,v,strong=false){
    if(strong)box(left,y,width,34,deep);
    text(k,left+12,y+(strong?9:5),strong?11:9.5,strong?heavy:normal,strong?white:ink);
    text(money(v),right-12,y+(strong?7:5),strong?14:9.5,heavy,strong?bright:deep,'right',240);
    if(!strong)line(left,y+22,right,y+22);
    y+=strong?34:22;
  }
  next(true);parties();
  const data=vehicleRows();
  if(!inspection){
    const subtotal=p.chiTiet.reduce((s,x)=>s+x.ThanhTien,0);
    need(107);
    section('01','Giá trị hợp đồng',n+' xe   /   '+p.chiTiet[0].SoNgay+' ngày');
    stat(34,173,'TẠM TÍNH',money(subtotal));
    stat(213,165,'GIẢM GIÁ',money(subtotal-p.TongTien));
    stat(384,177,'GIÁ THUÊ SAU GIẢM',money(p.TongTien),true);
    y+=54;summaryRow('Tiền cọc theo phiếu',p.TienCoc);y+=12;
    if(!hasAppendix)table(data,false);
    else{paragraph('Phụ lục liệt kê '+n+' xe, biển số, đơn giá và thành tiền của từng xe, là một phần của hợp đồng này.');y+=6;}
    need(132);
    section('02','Điều kiện giao và trả');
    paragraph('Bên A giao đúng xe trong danh sách. Bên B cùng kiểm tra hiện trạng, bảo quản xe và trả tại điểm hẹn. Hai bên đối chiếu tình trạng từng xe khi nhận lại.');
    paragraph('Mỗi ngày trễ tính theo tổng đơn giá một ngày trước giảm giá. Chi phí hư hỏng ghi riêng trong biên bản trả xe. Tiền cọc đã nhận được trừ khi đối chiếu.');
    const h=127+13*Math.max(1,...[r.staff,r.customer].filter(Boolean).map(s=>wrap(s.name,230,9.5,heavy).length));
    need(h+37);y+=8;
    section('03','Xác nhận của hai bên','Chữ ký vẽ tay');
    signature(r.staff,'BÊN A   /   ĐƠN VỊ CHO THUÊ',left,h);
    signature(r.customer,'BÊN B   /   NGƯỜI THUÊ',305,h);
  }else{
    const out=r.reports.handover,back=r.reports.return;
    section('01','Hiện trạng bàn giao',n+' xe trên phiếu');
    if(out)recordBlock(out,'A');
    if(back)recordBlock(back,'B');
    if(!hasAppendix)table(data,false);
    else{y+=2;paragraph('Xem phụ lục đối chiếu hiện trạng theo từng biển số. Dòng màu vàng đánh dấu xe phát sinh chi phí hư hỏng.');}
    if(back){
      const deposit=paid?p.TienCoc:0;
      need(236);y+=6;section('02','Đối chiếu chi phí',back.days?'Trễ '+back.days+' ngày':'Không trễ hạn');
      box(left,y,width,29,wash);
      text('Phí trễ hạn',left+12,y+8,9,heavy,warm);
      text(back.days+' ngày × '+money(back.daily)+'/ngày  =  '+money(back.late),right-12,y+8,9,heavy,warm,'right',380);
      y+=33;
      summaryRow('Giá thuê sau giảm',p.TongTien);summaryRow('Phí trễ hạn',back.late);
      summaryRow('Phí hư hỏng',back.damage);summaryRow('Tổng sau phụ phí',back.total);
      summaryRow('Đã nhận cọc',deposit);y+=6;summaryRow('Còn phải trả',back.total-deposit,true);
    }else{
      need(60);y+=6;section('02','Chờ nhận lại xe');
      paragraph('Chi phí phát sinh sẽ được đối chiếu khi nhân viên lập biên bản trả xe.');
    }
  }
  if(hasAppendix)table(data,true);
  const pages=doc.getPages();
  pages.forEach((pg,i)=>{
    page=pg;line(left,797,right,797,rule,1);
    box(left,796,43,3,accent);box(left+43,796,17,3,bright);
    text('VR3    /    '+code+'     •     Công nghệ phần mềm     /     Dữ liệu thực hành',left,808,8,normal,gray);
    text('Trang '+(i+1)+' / '+pages.length,right,807,9,heavy,accent,'right');
  });
  return doc.save();
}
module.exports={generate};
