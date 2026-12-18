'use strict';
// Chỉ khởi tạo Leaflet khi mở hộp thoại. Tọa độ chỉ được ghi vào phiếu sau khi bấm lưu.
window.VR3Locations = function ({h, openModal, modal, icon}) {
  const places = [
    ['Ga Đà Nẵng', 16.07160, 108.20920],
    ['Sân bay Đà Nẵng', 16.053063, 108.202917],
    ['Cầu Rồng', 16.06117, 108.22790],
    ['Chùa Cầu, Hội An', 15.880058, 108.338047]
  ];
  const kind = {
    nhan: {letter: 'A', name: 'nhận xe', other: 'tra'},
    tra: {letter: 'B', name: 'trả xe', other: 'nhan'}
  };
  const button = (label, action, cls, ...children) =>
    h('button', {type:'button', class:cls, onclick:action}, ...children, label);
  const coords = p => p.lat.toFixed(6) + ', ' + p.lng.toFixed(6);
  const url = p => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.lat + ',' + p.lng);
  const external = p => h('a', {class:'vr-directions', href:url(p), target:'_blank', rel:'noopener noreferrer'}, 'Google Maps ↗');
  const badge = key => h('span', {class:'vr-point vr-' + key, 'aria-hidden':'true'}, kind[key].letter);
  const clean = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').trim();

  function field(cs, key, input, refresh) {
    const meta = kind[key];
    const info = h('div',{class:'vr-coords'});
    const pick = button('Bản đồ', async () => {
      const result = await choose(key, cs.pins, input.value, false);
      if (!result || !input.isConnected) return;
      cs.pins[key] = result.point;
      cs[key] = input.value = result.label;
      cs.placeChosen = true;
      render();
      refresh();
    },'vr-pick',icon('pin'));
    pick.setAttribute('aria-label','Chọn điểm ' + meta.name + ' trên bản đồ');
    function render() {
      const pin = cs.pins[key];
      info.hidden = !pin;
      info.replaceChildren();
      if (pin) {
        const remove = button('Bỏ ghim', () => {
          if (input.value === coords(pin)) input.value = '';
          input.dispatchEvent(new Event('input'));
          input.focus();
        }, 'vr-remove');
        info.append(h('span',{},coords(pin)),remove);
      }
    }
    input.addEventListener('input', () => {
      // Sửa chữ ngoài hộp thoại đồng nghĩa chuyển sang nhập địa chỉ thủ công.
      cs[key] = input.value;
      cs.pins[key] = null;
      cs.placeChosen = true;
      render();
      refresh();
    });
    render();
    return h('div',{class:'field vr-place'},
      h('div',{class:'vr-head'},h('label',{for:input.id},badge(key),'Địa điểm ' + meta.name),pick),
      input,info);
  }

  function summary(order, key) {
    function read(lat,lng) {
      return Number.isFinite(lat) && Number.isFinite(lng) ? {lat,lng} : null;
    }
    const pins = {nhan:read(order.ViDoNhan,order.KinhDoNhan),tra:read(order.ViDoTra,order.KinhDoTra)};
    if (!pins[key]) return null;
    const name = key === 'nhan' ? order.DiaDiemNhan : order.DiaDiemTra;
    const view = button('Xem bản đồ',()=>choose(key,pins,name,true),'vr-pick',icon('pin'));
    view.setAttribute('aria-label','Xem điểm ' + kind[key].name + ' trên bản đồ');
    return h('div',{class:'vr-saved'},view,external(pins[key]));
  }

  async function choose(key, pins, address, readOnly) {
    const meta = kind[key], other = pins[meta.other];
    let chosen = pins[key], map, observer, timer, generation = 0;
    let marker, layer;
    const title = (readOnly ? 'Điểm ' : 'Chọn điểm ') + meta.name;
    const heading = h('h2',{id:'vr-title'},badge(key),title);
    const stage = h('div',{class:'vr-map',role:'region','aria-label':title});
    const status = h('div',{class:'vr-message',role:'status',hidden:true});
    const notice = h('div',{class:'vr-warning',role:'status',hidden:true});
    const name = h('input',{id:'vr-label',maxlength:120,placeholder:'Ví dụ: Cổng chính, sảnh đón khách',
      value:chosen && address !== coords(chosen) ? address : ''});
    const pos = h('output',{class:'vr-pos','aria-live':'polite'},chosen ? coords(chosen) : 'Chưa đặt ghim');
    const confirm = button('Lưu điểm ' + meta.name,()=>{},'btn');
    confirm.disabled = !chosen;
    const quick = h('div',{class:'vr-quick'});
    const gps = button('Vị trí của tôi',locate,'vr-gps',icon('pin'));
    function message(s) {status.textContent = s; status.hidden = !s;}
    function pin(at, type, movable) {
      const opts = kind[type];
      return L.marker(at,{
        draggable:movable,autoPan:movable,keyboard:false,
        title:'Điểm ' + opts.name,zIndexOffset:type===key ? 500 : 0,
        icon:L.divIcon({className:'vr-marker vr-' + type,iconSize:[34,42],iconAnchor:[17,41],
          html:'<span>'+opts.letter+'</span>'})
      }).addTo(map);
    }
    function selectPoint(at, label, zoom) {
      generation++;
      gps.disabled = false;
      message('');
      const ll = L.latLng(at).wrap();
      chosen = {lat:+ll.lat.toFixed(6),lng:+ll.lng.toFixed(6)};
      if (marker) marker.setLatLng(chosen);
      else {
        marker = pin(chosen,key,!readOnly);
        marker.on('dragend',()=>selectPoint(marker.getLatLng()));
      }
      if (label !== undefined) name.value = label;
      else if (places.some(([n])=>n===name.value) || name.value==='Vị trí của tôi') name.value='';
      if (zoom) map.setView(chosen,zoom,{animate:false});
      pos.textContent=coords(chosen);
      confirm.disabled=false;
    }
    function locate() {
      if (!navigator.geolocation || !window.isSecureContext) {
        return message('Không thể định vị. Dùng localhost hoặc HTTPS, hoặc tự đặt ghim.');
      }
      const id = ++generation;
      gps.disabled=true;
      message('Đang tìm vị trí của bạn…');
      navigator.geolocation.getCurrentPosition(result=>{
        if (id!==generation || !map) return;
        const {latitude,longitude,accuracy}=result.coords;
        selectPoint([latitude,longitude],'',17);
        message('Sai số ước tính ' + Math.round(accuracy) + ' m. Kéo ghim để chỉnh lại.');
      },()=>{
        if (id!==generation || !map) return;
        gps.disabled=false;
        message('Không lấy được vị trí. Bạn có thể tự đặt ghim trên bản đồ.');
      },{enableHighAccuracy:true,timeout:10000,maximumAge:15000});
    }
    function showWarning() {
      if (!map) return;
      notice.hidden=false;
      notice.replaceChildren(h('span',{},'Chưa tải đủ bản đồ. Bạn có thể đóng và nhập địa chỉ bằng tay.'),
        button('Thử lại',()=>{notice.hidden=true;layer.redraw();},'vr-remove'));
    }
    function mount() {
      if (!stage.isConnected) return;
      const known=places.find(([n])=>clean(n)===clean(address));
      const initial=chosen || (known && known.slice(1)) || other || [16.06117,108.221];
      map=L.map(stage,{zoomControl:false,attributionControl:false,maxZoom:19,minZoom:2,
        doubleClickZoom:false,worldCopyJump:true}).setView(initial,chosen||known ? 16 : 13);
      L.control.zoom({position:'topright',zoomInTitle:'Phóng to',zoomOutTitle:'Thu nhỏ'}).addTo(map);
      L.control.attribution({prefix:false}).addTo(map);
      layer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
        maxZoom:19,referrerPolicy:'strict-origin-when-cross-origin',
        attribution:'© <a href="https://www.openstreetmap.org/copyright" rel="noopener" target="_blank">OpenStreetMap</a> contributors'
      });
      let errors=0;
      layer.on('loading',()=>{errors=0; clearTimeout(timer);timer=setTimeout(showWarning,9000);});
      layer.on('tileerror',()=>{errors++;showWarning();});
      layer.on('load',()=>{clearTimeout(timer);if (!errors) notice.hidden=true;});
      layer.addTo(map);
      if (other) pin(other,meta.other,false).on('click',()=>{if(!readOnly) selectPoint(other,'');});
      if (chosen) selectPoint(chosen, name.value);
      if (!readOnly) map.on('click',e=>selectPoint(e.latlng));
      if (window.ResizeObserver) {
        observer=new ResizeObserver(()=>map?.invalidateSize({pan:false}));
        observer.observe(stage);
      }
    }
    if (!window.L) {
      return openModal(done=>h('div',{class:'modal-body'},h('p',{},'Thiếu thư viện bản đồ. Vui lòng nhập địa chỉ trực tiếp.'),
        button('Đóng',()=>done(),'btn')));
    }
    const prevLabel=modal.getAttribute('aria-labelledby');
    modal.setAttribute('aria-labelledby','vr-title');
    modal.classList.add('vr-dialog');
    try {
      return await openModal(done=>{
        const cancel=()=>done();
        confirm.addEventListener('click',()=>{
          if (chosen) done({point:chosen,label:name.value.trim() || coords(chosen)});
        });
        const close=button('',cancel,'vr-close',icon('x'));
        close.setAttribute('aria-label','Đóng bản đồ');
        if (!readOnly) {
          for (const [label,lat,lng] of places) {
            quick.append(button(label,()=>selectPoint([lat,lng],label,16),'vr-landmark'));
          }
          if (other) quick.prepend(button('Dùng điểm '+kind[meta.other].name,
            ()=>selectPoint(other,document.getElementById('p-'+meta.other)?.value || '',16),'vr-landmark'));
        }
        const center = button('Ghim ở giữa',()=>selectPoint(map.getCenter()),'vr-center');
        requestAnimationFrame(mount);
        return h('section',{class:'vr-panel'},
          h('header',{class:'vr-head'},heading,close),
          readOnly ? h('p',{class:'vr-place-name'},address) :
            h('p',{class:'vr-help'},'Chạm vào bản đồ hoặc kéo ghim. Các địa danh bên dưới là điểm gợi ý.'),
          !readOnly && quick,
          h('div',{class:'vr-stage'},stage,!readOnly && h('span',{class:'vr-cross','aria-hidden':'true'}),
            !readOnly && h('div',{class:'vr-tools'},gps,center)),
          notice,status,
          !readOnly && h('label',{class:'field',for:'vr-label'},h('span',{},'Tên điểm hẹn (tùy chọn)'),name),
          h('div',{class:'vr-bottom'},pos,h('div',{class:'vr-actions'},
            readOnly ? external(chosen) : button('Hủy',cancel,'btn ghost'),
            readOnly ? button('Đóng',cancel,'btn') : confirm)));
      });
    } finally {
      generation++;
      clearTimeout(timer);
      observer?.disconnect();
      if (map) {map.remove(); map=null;}
      modal.classList.remove('vr-dialog');
      if (prevLabel) modal.setAttribute('aria-labelledby',prevLabel);
      else modal.removeAttribute('aria-labelledby');
    }
  }
  return { field, summary };
};
