'use strict';
window.rentalRecords=function({h,api,openModal,closeBtn,toast,fmtMoney,dmy,fmtTime,todayISO,sessionHeaders}){
  const btn=(label,action,style='ghost')=>h('button',{type:'button',class:'btn small '+style,onclick:action},label);
  const url=(p,key)=>'/api/orders/'+p.MaPDX+'/'+key;
  const label=(name,input)=>h('label',{class:'rec-field'},name,input);
  const row=(k,v)=>h('div',{class:'rec-row'},h('span',{},k),h('strong',{},v));
  const errorBox=()=>h('div',{class:'rec-error',role:'alert'});
  const info=(title,...nodes)=>h('section',{class:'rec-panel'},h('h3',{},title),...nodes);
  async function download(p,key,error){
    try{
      error.textContent='';
      const r=await fetch(url(p,key+'.pdf'),{headers:sessionHeaders(),credentials:'omit',cache:'no-store'});
      if(!r.ok)throw Error((await r.json()).error);
      const a=h('a',{href:URL.createObjectURL(await r.blob()),download:(key==='contract'?'Hop-dong-':'Bien-ban-')+p.MaPDX+'.pdf'});
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }catch(e){error.textContent=e.message;}
  }
  function pad(saved){
    const canvas=h('canvas',{width:600,height:200,class:'rec-ink','aria-label':saved?'Chữ ký đã lưu':'Ô chữ ký tay'});
    const ctx=canvas.getContext('2d'),lines=saved||[];
    ctx.lineWidth=3;ctx.lineCap='round';ctx.strokeStyle='#123f68';
    function draw(a,b){ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();}
    function clear(){ctx.clearRect(0,0,600,200);lines.length=0;}
    if(saved){
      for(const line of saved)for(let i=1;i<line.length;i++)draw(line[i-1],line[i]);
      return canvas;
    }
    let line=null,id;
    function point(e){
      const r=canvas.getBoundingClientRect();
      return [Math.round(Math.max(0,Math.min(600,(e.clientX-r.left)*600/r.width))),
              Math.round(Math.max(0,Math.min(200,(e.clientY-r.top)*200/r.height)))];
    }
    canvas.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      canvas.setPointerCapture(e.pointerId);id=e.pointerId;line=[point(e)];
    };
    function move(e){
      if(!line||id!==e.pointerId)return;
      const a=line.at(-1),b=point(e);
      if(Math.hypot(a[0]-b[0],a[1]-b[1])<1.5)return;
      line.push(b);draw(a,b);
    }
    canvas.onpointermove=move;
    canvas.onpointerup=canvas.onpointercancel=e=>{
      if(!line||id!==e.pointerId)return;
      move(e);if(line.length>1)lines.push(line);line=null;
    };
    return {canvas,lines,clear};
  }
  async function show(order,role){
    try{
      const initial=await api(url(order,'records'));
      await openModal(finish=>{
        const body=h('div',{class:'modal-body rec-body'});
        function render(r){
          const p=r.contract,err=errorBox(),side=role==='customer'?'customer':'staff';
          const sign=r.customer&&r.staff;
          const top=h('div',{class:'rec-head'},h('div',{},h('small',{},'PHIẾU #'+p.MaPDX),h('h2',{},'Hợp đồng thuê xe')),closeBtn(finish));
          const details=h('details',{},h('summary',{},'Danh sách '+p.chiTiet.length+' xe'),
            h('div',{class:'rec-list'},p.chiTiet.map(v=>row(v.TenXe+' · '+v.BienSo,fmtMoney(v.DonGia)+'/ngày'))));
          const block=info('Điều kiện thuê',row('Khách thuê',p.HoTen),row('Nhận · '+dmy(p.NgayNhan),p.DiaDiemNhan),
            row('Trả · '+dmy(p.NgayTra),p.DiaDiemTra),details,row('Giá thuê sau giảm',fmtMoney(p.TongTien)),row('Cọc theo phiếu',fmtMoney(p.TienCoc)),
            h('small',{},'Đối chiếu tình trạng khi giao và trả. Mỗi ngày trễ tính theo tổng đơn giá một ngày trước giảm. Hư hỏng tính riêng từng xe.'));
          const signs=h('div',{class:'rec-signs'},['customer','staff'].map(k=>info(k==='customer'?'Bên thuê':'Bên cho thuê',
            r[k]?[pad(r[k].lines),h('strong',{},r[k].name),h('small',{},fmtTime(r[k].at))]:h('span',{class:'muted'},'Chưa ký'))));
          const actions=h('div',{class:'rec-actions'},btn('Tải hợp đồng PDF',()=>download(p,'contract',err),'soft'),
            btn('Cập nhật',async()=>{try{render(await api(url(p,'records')));}catch(e){err.textContent=e.message;}}));
          const blocks=[top,block,h('h3',{},sign?'Đã ký hai bên':'Chưa đủ chữ ký'),signs,actions,err];
          if(!r[side]&&['Đã duyệt','Đang thuê'].includes(r.state)){
            const ink=pad(),warning=errorBox();
            const save=btn('Xác nhận ký',async e=>{
              const b=e.currentTarget;
              if(!ink.lines.length){warning.textContent='Vui lòng ký trước khi xác nhận.';return;}
              b.disabled=true;
              try{
                const updated=await api(url(p,'sign'),{method:'POST',body:{version:r.version,lines:ink.lines}});
                render(updated);body.closest('dialog')?.scrollTo(0,0);
              }catch(e){warning.textContent=e.message;b.disabled=false;}
            },'accent');
            blocks.push(info(side==='customer'?'Ký bên thuê':'Ký bên cho thuê',
              h('small',{},'Đọc hợp đồng PDF trước khi ký. Vẽ chữ ký trong khung bằng chuột hoặc ngón tay. Sau khi xác nhận, bạn không thể ký đè.'),
              ink.canvas,warning,h('div',{class:'rec-actions'},btn('Xóa nét',()=>{ink.clear();warning.textContent='';}),save)));
          }
          for(const kind of ['handover','return']){
            const a=r.reports[kind];if(!a)continue;
            blocks.push(info((kind==='handover'?'Biên bản giao xe':'Biên bản trả xe')+' · '+dmy(a.date),
              h('small',{},a.actor+' · '+fmtTime(a.at)),h('p',{},a.note),
              a.vehicles.filter(x=>x.detail).map(v=>row(v.BienSo+' · '+v.detail,fmtMoney(v.fee))),
              kind==='return'?[row('Phí trễ '+a.days+' ngày',fmtMoney(a.late)),row('Hư hỏng',fmtMoney(a.damage)),
                row('Tổng sau phụ phí',fmtMoney(a.total)),row('Còn phải trả',fmtMoney(a.total-(order.Payment?.State==='paid'?p.TienCoc:0)))]:null));
          }
          if(Object.keys(r.reports).length)blocks.push(btn('Tải biên bản PDF',()=>download(p,'inspection',err),'soft'));
          blocks.push(h('small',{class:'muted'},'Mẫu học phần · Chữ ký vẽ tay, chưa có chứng thư số.'),closeBtn(finish));
          body.replaceChildren(...blocks);
        }
        render(initial);return body;
      });
    }catch(e){toast(e.message,'err');}
  }
  async function inspect(p,kind){
    const r=await api(url(p,'records')),back=kind==='return',out=r.reports.handover;
    if(kind==='return'&&r.state!=='Đang thuê'||!back&&r.state!=='Đã duyệt')throw Error('Trạng thái đã thay đổi. Vui lòng tải lại.');
    return openModal(finish=>{
      const min=out?.date||p.NgayNhan;
      const date=h('input',{type:'date',required:true,min,value:todayISO()<min?min:todayISO()});
      const note=h('textarea',{rows:2,required:true,maxlength:350,placeholder:back?'Ghi tình trạng khi nhận lại xe':'Ghi hiện trạng, phụ kiện, mức nhiên liệu…'});
      const list=h('div',{class:'rec-list'}),rows=new Map(),summary=h('div',{class:'rec-panel'}),err=errorBox();
      const cars=r.contract.chiTiet;
      const daily=cars.reduce((s,v)=>s+v.DonGia,0);
      const choose=h('select',{'aria-label':'Xe cần ghi riêng'},cars.map(v=>h('option',{value:v.MaXe},v.BienSo+' · '+v.TenXe)));
      function update(){
        const n=back&&date.value?Math.max(0,(Date.parse(date.value)-Date.parse(p.NgayTra))/86400000):0;
        const damage=[...rows.values()].reduce((s,v)=>s+Number(v.fee.value),0);
        summary.replaceChildren(row('Hẹn trả',dmy(p.NgayTra)),row('Trễ '+n+' ngày × '+fmtMoney(daily),fmtMoney(n*daily)),
          row('Hư hỏng',fmtMoney(damage)),row('Tổng sau phụ phí',fmtMoney(p.TongTien+n*daily+damage)),
          row('Còn phải trả',fmtMoney(p.TongTien+n*daily+damage-(p.Payment?.State==='paid'?p.TienCoc:0))));
      }
      date.onchange=update;update();
      function add(){
        const id=Number(choose.value),car=cars.find(v=>v.MaXe===id);
        if(rows.has(id))return rows.get(id).detail.focus();
        const detail=h('input',{required:true,maxlength:240,placeholder:'Ví dụ xước nhẹ cửa sau'});
        const fee=h('input',{type:'number',min:0,max:1000000000,step:1,value:0,required:true,oninput:update});
        const card=info(car.BienSo+' · '+car.TenXe,label('Tình trạng riêng',detail),
          back?label('Chi phí hư hỏng (đ)',fee):null,
          btn('Bỏ dòng',()=>{rows.delete(id);card.remove();update();}));
        rows.set(id,{detail,fee});list.append(card);detail.focus();
      }
      const form=h('form',{class:'modal-body rec-body',onsubmit:async e=>{
        e.preventDefault();
        const report={date:date.value,note:note.value,items:[...rows].map(([MaXe,v])=>({MaXe,detail:v.detail.value,fee:Number(v.fee.value)}))};
        const submit=e.currentTarget.querySelector('[type=submit]');submit.disabled=true;
        try{await api(url(p,'status'),{method:'PATCH',body:{action:kind,report}});finish(true);}
        catch(e){err.textContent=e.message;submit.disabled=false;}
      }},h('h2',{},back?'Biên bản trả xe':'Biên bản giao xe'),
        h('p',{class:'muted'},'Phiếu #'+p.MaPDX+' · '+cars.length+' xe · '+p.HoTen),
        (!r.customer||!r.staff)?h('small',{class:'rec-error'},'Hợp đồng chưa đủ chữ ký. Muốn ký, hãy quay lại mục Hợp đồng & biên bản trước khi hoàn tất trả xe.'):null,
        out?info('Khi giao · '+dmy(out.date),h('p',{},out.note),out.vehicles.filter(v=>v.detail).map(v=>row(v.BienSo,v.detail))):null,
        label(back?'Ngày trả thực tế':'Ngày giao thực tế',date),label('Tình trạng chung',note),
        h('small',{},'Áp dụng cho cả phiếu. Chọn xe bên dưới khi cần ghi riêng tình trạng hoặc hư hỏng.'),
        h('div',{class:'rec-choose'},choose,btn('Ghi riêng',add,'soft')),list,
        back?[h('small',{},'Phí trễ tính theo số ngày quá hạn và tổng đơn giá mỗi ngày trước giảm giá.'),summary]:null,
        err,h('div',{class:'rec-actions'},closeBtn(finish,'Quay lại'),h('button',{type:'submit',class:'btn'},back?'Lưu và trả xe':'Lưu và giao xe')));
      return form;
    });
  }
  return {show,inspect};
};
