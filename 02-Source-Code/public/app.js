'use strict';
/**
 * Giao diện VR3 - Vehicle Rental (JavaScript và Leaflet cho bản đồ).
 * Quy ước an toàn: nội dung từ máy chủ luôn đi qua h() (textContent), không ghép vào innerHTML;
 * không dùng trình xử lý sự kiện nội tuyến vì CSP chỉ cho phép script cùng nguồn.
 */
(() => {
  // ====================================================================
  // 1. Tiện ích chung
  // ====================================================================
  const TZ = 'Asia/Ho_Chi_Minh';
  const DAY_MS = 86400000;
  const app = document.getElementById('app');
  const navEl = document.getElementById('nav');
  const identityEl = document.getElementById('identity');
  const toastsEl = document.getElementById('toasts');
  const modal = document.getElementById('modal');

  const PROPS = new Set(['value', 'checked', 'disabled', 'hidden', 'selected', 'textContent']);

  /** Tạo phần tử DOM: h('div', {class:'x', onclick: fn}, 'chữ', node, [..]). */
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    const late = [];
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (PROPS.has(k)) late.push([k, v]);
      else el.setAttribute(k, v === true ? '' : v);
    }
    const add = (kid) => {
      if (kid === null || kid === undefined || kid === false) return;
      if (Array.isArray(kid)) kid.forEach(add);
      else el.append(kid.nodeType ? kid : String(kid));
    };
    kids.forEach(add);
    for (const [k, v] of late) el[k] = v; // đặt sau cùng để <select> đã có <option>
    return el;
  }

  const ICONS = {
    pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/>',
    check: '<path d="M5 13l4 4L19 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  };
  function icon(name) {
    const t = document.createElement('template');
    t.innerHTML = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
    return t.content.firstElementChild;
  }

  // Ảnh quản trị viên được ưu tiên; tiếp theo là ảnh mẫu lưu cục bộ và nguồn dự phòng.
  const catalogPhoto = v => Object.hasOwn(window.VehiclePhotos || {}, v.TenXe || '') ? window.VehiclePhotos[v.TenXe] : null;
  const ownPhoto = v => [v.Anh1,v.Anh2,v.Anh3].find(x=>typeof x==='string' && /^data:image\/(jpeg|png|webp);base64,/.test(x));
  function art(v) {
    const photo=ownPhoto(v), catalog=catalogPhoto(v);
    const options=window.VehiclePhotos.photoCandidates(catalog,photo);
    const wrap=h('div',{class:'photo-wrap'});
    function show(i){
      if(i>=options.length){wrap.replaceChildren(h('div',{class:'photo-empty'},'Chưa có ảnh xe'));return;}
      const image=h('img',{class:'vehicle-photo',alt:v.TenXe||'Ảnh xe',loading:'lazy',referrerpolicy:'no-referrer',onerror:()=>show(i+1)});
      wrap.replaceChildren(image);image.src=options[i];
    }
    show(0);return wrap;
  }
  function plateLabel(v){
    const value=String(v.BienSo||'').trim().toUpperCase();
    // Nhận cả biển mô tô cũ một chữ + số và biển cấp mới hai chữ.
    const motorcycle=v.MaLoai===1 || /xe máy|mô tô/i.test(v.TenLoai||'');
    const match=motorcycle && value.match(/^(\d{2})-?([A-Z](?:[A-Z]|[1-9]))\s*[- ]?\s*(\d{3}\.\d{2})$/);
    return match?h('span',{class:'plate moto',title:'Biển số mẫu'},h('span',{},match[1]+'-'+match[2]),h('span',{},match[3])):h('span',{class:'plate car',title:'Biển số mẫu'},value);
  }

  const fmtMoney = (n) => `${new Intl.NumberFormat('vi-VN').format(Math.round(n))} đ`;
  const dmy = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
  const todayISO = () => new Intl.DateTimeFormat('sv-SE', { timeZone: TZ }).format(new Date());
  const addDays = (iso, n) => new Date(Date.parse(iso) + n * DAY_MS).toISOString().slice(0, 10);
  const diffDays = (a, b) => Math.max(1, Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS));
  const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase();

  /** Giờ đặt phiếu (lưu UTC trong CSDL) hiển thị theo giờ Việt Nam: "09:13 11/12/2026". */
  function fmtTime(stamp) {
    const d = new Date(stamp);
    if (Number.isNaN(d.getTime())) return '';
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
      }).formatToParts(d).map((p) => [p.type, p.value])
    );
    return `${parts.hour}:${parts.minute} ${parts.day}/${parts.month}/${parts.year}`;
  }

  const STATUS_CLASS = { 'Chờ duyệt': 's-wait', 'Đã duyệt': 's-ok', 'Đang thuê': 's-rent', 'Hoàn thành': 's-done', 'Đã hủy': 's-cancel' };
  const orderStatusLabel = status => status === 'Hoàn thành' ? 'Đã trả xe' : status;
  const badge = (status, cls) => h('span', { class: `badge ${cls || STATUS_CLASS[status] || 's-off'}` }, orderStatusLabel(status));
  const ROLE_LABEL = { customer: 'Khách hàng', staff: 'Nhân viên', admin: 'Quản trị viên' };

  // ====================================================================
  // 2. Gọi API, thông báo, hộp thoại
  // ====================================================================
  const state = { user: null, tab: null };
  // Mỗi tab giữ phiên riêng. Không dùng cookie chung để tránh nhầm quyền giữa các tab.
  let sessionToken = sessionStorage.getItem('vr3.tabSession') || '';
  function setSession(token){sessionToken=token||'';if(sessionToken)sessionStorage.setItem('vr3.tabSession',sessionToken);else sessionStorage.removeItem('vr3.tabSession');}
  function sessionHeaders(){return {Authorization:'Bearer '+sessionToken};}
  async function downloadInvoice(id){try{const r=await fetch('/api/orders/'+id+'/invoice',{credentials:'omit',headers:sessionHeaders(),cache:'no-store'});if(!r.ok){const e=await r.json().catch(()=>({}));throw new Error(e.error||'Không tải được hóa đơn.');}const url=URL.createObjectURL(await r.blob());const a=h('a',{href:url,download:'VR3-'+id+'.xlsx'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){toast(e.message,'err');}}


  async function api(path, { method = 'GET', body, auth = true } = {}) {
    const requestToken=sessionToken;
    const init = { method, credentials: 'omit', cache:'no-store', headers: sessionHeaders() };
    if (method !== 'GET' && method !== 'DELETE') {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body || {});
    }
    let res;
    try {
      res = await fetch(path, init);
    } catch {
      throw new Error('Không kết nối được máy chủ. Hãy kiểm tra server đang chạy.');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401 && auth && state.user && requestToken===sessionToken) {
        state.user = null;
        setSession('');
        toast('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.', 'err');
        renderShell();
      }
      throw Object.assign(new Error(data.error || 'Có lỗi xảy ra.'), { status: res.status });
    }
    return data;
  }

  function toast(message, type = 'ok') {
    const el = h('div', { class: `toast ${type === 'err' ? 'err' : ''}` }, message);
    toastsEl.append(el);
    setTimeout(() => el.remove(), type === 'err' ? 6000 : 4000);
  }

  let modalResolve = null;
  modal.addEventListener('close', () => {
    // Bỏ qua nếu hộp thoại đã được mở lại ngay sau khi đóng (sự kiện 'close' đến muộn).
    if (modal.open || !modalResolve) return;
    const resolve = modalResolve;
    modalResolve = null;
    resolve(undefined);
  });
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.close();
  });

  /** Mở hộp thoại; build(finish) trả về nội dung, finish(giá trị) đóng và trả kết quả cho Promise. */
  function openModal(build) {
    return new Promise((resolve) => {
      if (modalResolve) {
        const previous = modalResolve;
        modalResolve = null;
        previous(undefined);
      }
      const finish = (value) => {
        if (modalResolve !== resolver) return;
        modalResolve = null;
        if (modal.open) modal.close();
        resolve(value);
      };
      const resolver = resolve;
      modalResolve = resolver;
      modal.replaceChildren(build(finish));
      if (!modal.open) modal.showModal();
    });
  }

  const closeBtn = (finish, label = 'Đóng') => h('button', { type: 'button', class: 'btn ghost', onclick: () => finish(undefined) }, label);

  function confirmDialog({ title, message, ok = 'Đồng ý', cancel = 'Không', danger = false }) {
    return openModal((finish) =>
      h('div', { class: 'modal-body' },
        h('h2', {}, title),
        h('p', {}, message),
        h('div', { class: 'modal-actions' },
          h('button', { type: 'button', class: 'btn ghost', onclick: () => finish(false) }, cancel),
          h('button', { type: 'button', class: `btn ${danger ? 'solid-danger' : ''}`, onclick: () => finish(true) }, ok)
        )
      )
    ).then((v) => v === true);
  }

  /** Hỏi một dòng văn bản (lý do từ chối). Trả về chuỗi, hoặc null nếu bấm hủy. */
  function reasonDialog({ title, message, label, ok }) {
    return openModal((finish) => {
      const input = h('textarea', { id: 'reason', maxlength: label === 'Mã giao dịch' ? '100' : '200', placeholder: label === 'Mã giao dịch' ? 'Nhập mã giao dịch MoMo' : 'Ví dụ: Xe đang được sử dụng cho lịch khác' });
      setTimeout(() => input.focus(), 30);
      return h('form', { class: 'modal-body', onsubmit: (e) => { e.preventDefault(); finish(input.value.trim()); } },
        h('h2', {}, title),
        h('p', {}, message),
        h('div', { class: 'field' }, h('label', { for: 'reason' }, label), input),
        h('div', { class: 'modal-actions' },
          h('button', { type: 'button', class: 'btn ghost', onclick: () => finish(null) }, 'Quay lại'),
          h('button', { type: 'submit', class: 'btn solid-danger' }, ok)
        )
      );
    }).then((v) => (v === undefined ? null : v));
  }

  // ====================================================================
  // 3. Khung trang, điều hướng, đăng nhập
  // ====================================================================
  const TABS = {
    customer: [['search', 'Đặt xe'], ['history', 'Đơn của tôi'], ['support','Hỗ trợ'], ['notices','Thông báo'], ['account','Tài khoản']],
    staff: [['staff', 'Quầy giao nhận'], ['fleet','Tình trạng xe'], ['support','Tin nhắn hỗ trợ'], ['notices','Thông báo'], ['account','Tài khoản']],
    admin: [['dashboard','Tổng quan'],['vehicles','Xe'],['fleet','Tình trạng xe'],['types','Loại xe'],['customers','Khách hàng'],['employees','Nhân viên'],['adminorders','Phiếu đặt'],['promos','Khuyến mãi'],['content','Nội dung website'],['settings','Cài đặt'],['support','Hỗ trợ & khiếu nại'],['notices','Thông báo'],['account','Tài khoản']],
  };
  const VIEWS = {
    home:viewHome, about:()=>viewArticles('about'), services:()=>viewArticles('service'), news:()=>viewArticles('news'), catalog:viewCatalog, content:viewContentAdmin, login:()=>{newView();viewLogin();},
    fleet: viewFleet, support: viewSupport, notices: viewNotices, account: viewAccount,
    search: () => viewSearch(),
    history: () => viewOrders('customer'),
    staff: () => viewOrders('staff'),
    promos: () => viewPromos(),
    dashboard: viewDashboard, vehicles: () => viewManage('vehicles'), types: () => viewManage('types'), customers: () => viewManage('customers'), employees: () => viewManage('staff'), adminorders: () => viewOrders('admin'), settings: viewSettings,
  };

  let viewSeq = 0; // tăng mỗi lần đổi màn hình để bỏ qua kết quả bất đồng bộ cũ
  const newView = () => ++viewSeq;

  function go(tab) {
    state.tab = tab;
    renderShell();
    window.scrollTo(0,0);
  }

  function renderShell() {
    document.body.classList.toggle('admin-mode',state.user?.role==='admin');
    document.body.classList.toggle('public-mode',!state.user||state.user.role==='customer');
    document.body.classList.toggle('home-mode',state.tab==='home'||(!state.tab&&(!state.user||state.user.role==='customer')));
    renderFooter();
    document.getElementById('support-fab')?.remove();
    if(state.user?.role==='customer') document.body.append(h('button',{id:'support-fab',class:'btn support-fab',onclick:()=>go('support')},'✉ Tin nhắn · Hỗ trợ'));
    const noticeKey=state.user?state.user.role+':'+state.user.id:null; if(noticeUser!==noticeKey){noticeUser=noticeKey;noticeSeen=null;}
    navEl.replaceChildren();
    identityEl.replaceChildren();
    const publicPages=['home','about','services','news','catalog','login'];
    if(!state.user){if(!publicPages.includes(state.tab))state.tab='home';updateNavigation();identityEl.append(h('button',{class:'btn small',onclick:()=>go('login')},'Đăng nhập'));return VIEWS[state.tab]();}
    const tabs = TABS[state.user.role];
    if (!tabs.some(([id]) => id === state.tab) && !(state.user.role==='customer'&&publicPages.includes(state.tab)&&state.tab!=='login')) state.tab = state.user.role==='customer'?'home':tabs[0][0];
    updateNavigation();
    const initial = state.user.name.trim().split(/\s+/).pop().charAt(0).toUpperCase();
    identityEl.append(
      h('span', { class: 'avatar', 'aria-hidden': 'true' }, initial),
      h('div', { class: 'who' }, h('strong', {}, state.user.name), h('span', {}, ROLE_LABEL[state.user.role])),
      h('button', { type: 'button', class: 'btn ghost small', onclick: logout }, 'Đăng xuất')
    );
    return VIEWS[state.tab]();
  }

  function renderFooter(){
    const footer=document.querySelector('.footer');
    if(!footer)return;
    if(state.user&&state.user.role!=='customer'){footer.replaceChildren('Nhóm 03 · Công nghệ phần mềm · Bản demo học phần');return;}
    const links=(items)=>items.map(([id,label])=>h('button',{type:'button',onclick:()=>{go(id);window.scrollTo(0,0);}},label));
    footer.replaceChildren(h('div',{class:'footer-inner'},h('div',{class:'footer-intro'},h('span',{class:'brand-mark'},'VR'),h('h2',{},'Vehicle Rental'),h('p',{},'Đặt xe theo cách của bạn. Tìm xe, kiểm tra lịch thuê và theo dõi đơn đặt trực tuyến.'),h('small',{},'Dự án học phần · Nhóm 03')),h('div',{class:'footer-links'},h('h3',{},'Khám phá'),links([['home','Trang chủ'],['catalog','Danh mục xe'],['services','Dịch vụ']])),h('div',{class:'footer-links'},h('h3',{},'Thông tin'),links([['about','Giới thiệu'],['news','Tin tức'],[state.user?'support':'login','Hỗ trợ khách hàng']])),h('div',{class:'footer-links'},h('h3',{},'Tài khoản'),links(state.user?[['history','Đơn của tôi'],['account','Tài khoản']]:[['login','Đăng nhập']]))),h('div',{class:'footer-bottom'},'Vehicle Rental · VR3 — Website demo môn Công nghệ phần mềm.',h('small',{class:'footer-image-disclosure'},'Ảnh minh họa dòng xe, có thể khác màu, đời xe và biển số mẫu. Ảnh trang trí có sử dụng AI.')));
  }

  async function login(username, password) {
    const {sessionToken:token,...identity} = await api('/api/login', { method: 'POST', body: { username, password, tabSession:true }, auth: false });
    setSession(token);state.user=identity;customer=newCustomerState();
    state.tab = null;
    if(identity.role==='customer'&&pendingRental){applyRental(pendingRental);pendingRental=null;state.tab='search';}
    renderShell();
  }

  async function logout() {
    try {
      await api('/api/logout', { method: 'POST', auth: false });
    } catch { /* đăng xuất phía máy khách vẫn tiếp tục */ }
    state.user = null;
    setSession('');
    customer = newCustomerState();
    state.tab='home';pendingRental=null;
    renderShell();
  }

  const DEMO_ACCOUNTS = [
    ['an', 'Nguyễn Văn An', 'Khách hàng'],
    ['binh', 'Trần Thị Bình', 'Khách hàng'],
    ['staff', 'Lê Minh Quân', 'Nhân viên'],
    ['admin', 'Quản trị viên', 'Quản trị'],
  ];

  function viewLogin(prefill = '') {
    const error = h('div', { class: 'error-box', role: 'alert', hidden: true });
    const user = h('input', { id: 'username', autocomplete: 'username', required: true, value: prefill, placeholder: 'Nhập tên đăng nhập' });
    const pass = h('input', { id: 'password', type: 'password', autocomplete: 'current-password', required: true, placeholder: 'Nhập mật khẩu' });
    const submit = h('button', { type: 'submit', class: 'btn block' }, 'Đăng nhập');
    const reveal=h('button',{type:'button',class:'password-toggle','aria-pressed':'false',onclick:()=>{const show=pass.type==='password';pass.type=show?'text':'password';reveal.textContent=show?'Ẩn':'Hiện';reveal.setAttribute('aria-pressed',String(show));}},'Hiện');

    async function attempt(u, p) {
      error.hidden = true;
      submit.disabled = true;
      try {
        await login(u, p);
      } catch (e) {
        error.textContent = e.message;
        error.hidden = false;
        submit.disabled = false;
      }
    }

    app.replaceChildren(
      h('section', { class: 'auth' },
        h('div', { class: 'auth-side' },
          
          h('span', { class: 'eyebrow' }, 'Vehicle Rental · VR3'),
          h('h1', {}, 'Thuê xe dễ như đặt một cuộc hẹn'),
          h('p', {}, 'Xe máy, ô tô 4 chỗ, 7 chỗ. Chọn ngày, xem giá ngay và theo dõi phiếu đặt xe từ lúc chờ duyệt đến khi trả xe.')
        ),
        h('div', { class: 'auth-main' },
          h('div', {}, h('span',{class:'site-kicker'},'CHÀO MỪNG TRỞ LẠI'), h('h2', {}, 'Đăng nhập'), h('p', { class: 'muted' }, 'Đăng nhập để quản lý chuyến đi và đặt xe của bạn.')),
          h('form', { onsubmit: (e) => { e.preventDefault(); attempt(user.value.trim(), pass.value); } },
            h('div', { class: 'field' }, h('label', { for: 'username' }, 'Tên đăng nhập'), user),
            h('div', { class: 'field' }, h('label', { for: 'password' }, 'Mật khẩu'), h('div',{class:'password-wrap'},pass,reveal)),
            error,
            submit
          ),
          h('div',{class:'forgot-link'},h('button',{type:'button',class:'btn ghost',onclick:()=>viewForgot(user.value.trim())},'Quên mật khẩu?')),
          h('div', { class: 'register-link' }, h('span', {}, 'Chưa có tài khoản?'), h('button', {type:'button',class:'btn ghost',onclick:viewRegister}, 'Tạo tài khoản')),
          h('details',{class:'demo-fold'},
            h('summary',{},'Tài khoản demo · Mở để dùng thử'),h('p', { class: 'hint', style: 'margin:.75rem 0 .5rem' }, 'Đăng nhập nhanh (mật khẩu demo123):'),
            h('div', { class: 'demo-list' },
              DEMO_ACCOUNTS.map(([u, name, role]) =>
                h('button', { type: 'button', class: 'demo-card', onclick: () => attempt(u, 'demo123') },
                  h('strong', {}, name), h('span', {}, `${role} · ${u}`))
              )
            )
          )
        )
      )
    );
    user.focus();
  }

  function showRecovery(code){return openModal(finish=>h('div',{class:'modal-body'},h('h2',{},'Lưu mã khôi phục mật khẩu'),h('p',{},'Mã bí mật dùng một lần để đặt lại mật khẩu. Hãy lưu riêng, không gửi cho người khác.'),h('input',{readonly:true,value:code,class:'recovery-code',onfocus:e=>e.target.select()}),h('p',{class:'hint'},'Sau khi dùng mã hoặc đổi mật khẩu, tạo mã mới trong Tài khoản.'),h('button',{class:'btn',type:'button',onclick:()=>finish(true)},'Đã lưu mã')));}
  function viewForgot(prefill=''){
    const fields={};const field=(key,label,attrs)=>{const el=h('input',{required:true,...attrs});fields[key]=el;return h('label',{class:'field'},label,el);};
    const err=h('div',{class:'error-box',role:'alert',hidden:true});const submit=h('button',{type:'submit',class:'btn block'},'Đặt lại mật khẩu');
    app.replaceChildren(h('section',{class:'auth'},h('div',{class:'auth-side'},h('span',{class:'eyebrow'},'Vehicle Rental · VR3'),h('h1',{},'Khôi phục tài khoản'),h('p',{},'Sử dụng mã khôi phục bí mật đã lưu để đặt mật khẩu mới.')),h('div',{class:'auth-main'},h('h2',{},'Quên mật khẩu?'),h('p',{class:'muted'},'Nhập tên đăng nhập, mã khôi phục và mật khẩu mới.'),h('form',{onsubmit:async e=>{e.preventDefault();submit.disabled=true;err.hidden=true;try{await api('/api/password/reset',{method:'POST',auth:false,body:Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value]))});toast('Đặt lại mật khẩu thành công. Đăng nhập bằng mật khẩu mới.');viewLogin(fields.username.value);}catch(ex){err.hidden=false;err.textContent=ex.message;submit.disabled=false;}}},field('username','Tên đăng nhập',{autocomplete:'username',value:prefill,maxlength:40}),field('recoveryCode','Mã khôi phục',{autocomplete:'off',maxlength:50}),field('newPassword','Mật khẩu mới',{type:'password',autocomplete:'new-password',minlength:6,maxlength:128}),field('confirmPassword','Nhập lại mật khẩu mới',{type:'password',autocomplete:'new-password',minlength:6,maxlength:128}),err,submit),h('p',{class:'hint'},'Chưa có mã hoặc mất mã? Liên hệ quản trị viên để xác minh danh tính và cấp lại mật khẩu. Website demo không gửi OTP email/SMS.'),h('button',{class:'btn ghost',type:'button',onclick:()=>viewLogin(prefill)},'Quay lại đăng nhập'))));
  }
  function recoverySettings(){const pass=h('input',{type:'password',required:true,autocomplete:'current-password',placeholder:'Mật khẩu hiện tại'});const btn=h('button',{type:'submit',class:'btn ghost'},'Tạo mã khôi phục mới');return h('section',{class:'card dash-panel settings-form'},h('h3',{},'Khôi phục mật khẩu'),h('p',{class:'muted'},'Tạo và lưu mã bí mật để sử dụng khi quên mật khẩu. Mã mới thay thế mã cũ.'),h('form',{class:'account-form',onsubmit:async e=>{e.preventDefault();btn.disabled=true;try{const r=await api('/api/password/recovery',{method:'POST',body:{password:pass.value}});pass.value='';await showRecovery(r.recoveryCode);}catch(ex){toast(ex.message,'err');}finally{btn.disabled=false;}}},h('label',{class:'field'},'Mật khẩu hiện tại',pass),btn));}
  function viewRegister() {
    const error=h('div',{class:'error-box',role:'alert',hidden:true});
    const fields={};
    function field(key,label,attrs={}){
      const id='reg-'+key;
      const input=h('input',{id,required:true,...attrs}); fields[key]=input;
      return h('div',{class:'field'},h('label',{for:id},label),input);
    }
    const submit=h('button',{type:'submit',class:'btn block'},'Đăng ký');
    const form=h('form',{onsubmit:async e=>{
      e.preventDefault(); error.hidden=true; submit.disabled=true;
      try {
        const body=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value]));
        const result=await api('/api/register',{method:'POST',body,auth:false});
        toast('Tạo tài khoản thành công. Bạn có thể đăng nhập ngay.');
        await showRecovery(result.recoveryCode);
        viewLogin(result.username);
      }catch(err){error.textContent=err.message;error.hidden=false;submit.disabled=false;}
    }},
      field('HoTen','Họ và tên',{autocomplete:'name',maxlength:100,placeholder:'Nguyễn Văn A'}),
      h('div',{class:'register-grid'},field('SDT','Số điện thoại',{type:'tel',autocomplete:'tel',pattern:'0[0-9]{9}',maxlength:10,placeholder:'09xxxxxxxx'}),field('CCCD','CCCD (12 chữ số)',{inputmode:'numeric',pattern:'[0-9]{12}',maxlength:12,placeholder:'Dữ liệu mẫu khi demo'})),
      field('Email','Email (không bắt buộc)',{type:'email',autocomplete:'email',maxlength:100,required:false}),
      field('username','Tên đăng nhập',{autocomplete:'username',pattern:'[a-zA-Z0-9_.\\-]{3,40}',maxlength:40,placeholder:'3–40 ký tự, không dấu hoặc khoảng trắng'}),
      h('div',{class:'register-grid'},field('password','Mật khẩu',{type:'password',autocomplete:'new-password',minlength:6,maxlength:128,placeholder:'Từ 6 ký tự'}),field('confirmPassword','Nhập lại mật khẩu',{type:'password',autocomplete:'new-password',minlength:6,maxlength:128})),
      error,submit);
    app.replaceChildren(h('section',{class:'auth'},
      h('div',{class:'auth-side'},h('span',{class:'eyebrow'},'Vehicle Rental · VR3'),h('h1',{},'Bắt đầu chuyến đi của bạn'),h('p',{},'Tạo tài khoản khách hàng để chọn xe, đặt lịch và theo dõi phiếu thuê.')),
      h('div',{class:'auth-main'},h('div',{},h('h2',{},'Tạo tài khoản'),h('p',{class:'muted'},'Đăng ký tài khoản khách hàng. Khi demo, chỉ sử dụng thông tin giả lập.')),form,
      h('div',{class:'register-link'},h('span',{},'Đã có tài khoản?'),h('button',{type:'button',class:'btn ghost',onclick:()=>viewLogin()},'Đăng nhập')))));
    fields.HoTen.focus();
  }

  // ====================================================================
  // 4. Khách hàng: tìm xe, chọn xe, báo giá, đặt xe (US01 - US06)
  // ====================================================================
  const locations = window.VR3Locations({ h, openModal, modal, icon });
  const PLACES = ['Đà Nẵng', 'Sân bay quốc tế Đà Nẵng', 'Ga Đà Nẵng', 'Bến xe Trung tâm Đà Nẵng', 'Bãi biển Mỹ Khê', 'Phố cổ Hội An'];

  function newCustomerState() {
    return {
      from: null, to: null, max: '', chip: 'all', q: '', sort: 'price-asc',
      results: [], types: [], loaded: false, loading: false, error: '', seq: 0,
      selected: new Map(), pins: { nhan: null, tra: null }, nhan: 'Đà Nẵng', tra: 'Đà Nẵng', code: '', promos: [],
      quote: null, quoteKey: '', quoteError: '', paymentMethod:'cash',
    };
  }
  let customer = newCustomerState();

  function viewSearch() {
    const my = newView();
    const cs = customer;
    const today = todayISO();
    if (!cs.from || cs.from < today) {
      cs.from = today;
      cs.to = addDays(today, 2);
    }
    if (!cs.to || cs.to < cs.from) cs.to = addDays(cs.from, 1);
    const days = () => diffDays(cs.from, cs.to);

    // ---- Khung tìm kiếm ----
    const fromIn = h('input', { id: 'f-from', type: 'date', min: today, value: cs.from, required: true });
    const toIn = h('input', { id: 'f-to', type: 'date', min: cs.from, value: cs.to, required: true });
    const maxIn = h('input', { id: 'f-max', type: 'number', min: '0', step: '10000', inputmode: 'numeric', placeholder: 'Không giới hạn', value: cs.max });
    const daysNote = h('p', { class: 'days-note' });
    const updateDaysNote = () => {
      daysNote.replaceChildren(
        icon('calendar'),
        cs.from === cs.to
          ? `Thuê trong ngày ${dmy(cs.from)} (tính 1 ngày)`
          : `Thuê ${days()} ngày · nhận ${dmy(cs.from)}, trả ${dmy(cs.to)}`
      );
    };
    updateDaysNote();

    fromIn.addEventListener('change', () => {
      if (!fromIn.value || fromIn.value < today) fromIn.value = today;
      cs.from = fromIn.value;
      toIn.min = cs.from;
      if (!toIn.value || toIn.value < cs.from) toIn.value = addDays(cs.from, 1);
      cs.to = toIn.value;
      updateDaysNote();
      runSearch();
    });
    toIn.addEventListener('change', () => {
      if (!toIn.value || toIn.value < cs.from) toIn.value = cs.from;
      cs.to = toIn.value;
      updateDaysNote();
      runSearch();
    });
    maxIn.addEventListener('change', () => {
      cs.max = maxIn.value;
      runSearch();
    });

    const hero = h('section', { class: 'hero' },
      h('div', { class: 'art', 'aria-hidden': 'true' }, art({ MaXe: 2, MaLoai: 2, TenXe:'Toyota Vios' })),
      h('span', { class: 'eyebrow' }, 'Thuê xe tự lái'),
      h('h1', {}, 'Chọn xe ưng ý cho chuyến đi của bạn'),
      h('p', {}, 'Tìm xe còn trống theo ngày, xem giá ngay và đặt nhiều xe trong một phiếu.')
    );
    const searchCard = h('form', { class: 'card search-card', onsubmit: (e) => { e.preventDefault(); cs.max = maxIn.value; runSearch(); } },
      h('div', { class: 'search-grid' },
        h('div', { class: 'field' }, h('label', { for: 'f-from' }, 'Ngày nhận xe'), fromIn),
        h('div', { class: 'field' }, h('label', { for: 'f-to' }, 'Ngày trả xe'), toIn),
        h('div', { class: 'field' }, h('label', { for: 'f-max' }, 'Giá tối đa / ngày (đ)'), maxIn),
        h('button', { type: 'submit', class: 'btn accent' }, icon('search'), 'Tìm xe')
      ),
      daysNote
    );

    // ---- Thanh lọc kết quả ----
    const chipsEl = h('div', { class: 'chips', role: 'group', 'aria-label': 'Lọc theo loại xe' });
    const qIn = h('input', { type: 'search', placeholder: 'Tìm theo tên xe, hãng, biển số…', 'aria-label': 'Tìm trong danh sách', value: cs.q });
    qIn.addEventListener('input', () => { cs.q = qIn.value; renderResults(); });
    const sortSel = h('select', { 'aria-label': 'Sắp xếp' },
      h('option', { value: 'price-asc' }, 'Giá thấp → cao'),
      h('option', { value: 'price-desc' }, 'Giá cao → thấp'),
      h('option', { value: 'name' }, 'Tên A → Z')
    );
    sortSel.value = cs.sort;
    sortSel.addEventListener('change', () => { cs.sort = sortSel.value; renderResults(); });
    const facet=(label,key)=>h('select',{'aria-label':label,onchange:()=>renderResults()},h('option',{value:''},label));
    const brandFilter=facet('Tất cả hãng'),colorFilter=facet('Tất cả màu'),groupFilter=facet('Tất cả nhóm');
    function updateFacets(){for(const [el,key,label] of [[brandFilter,'HangXe','Tất cả hãng'],[colorFilter,'MauSac','Tất cả màu'],[groupFilter,'NhomXe','Tất cả nhóm']]){const old=el.value;el.replaceChildren(h('option',{value:''},label),[...new Set(cs.results.map(v=>v[key]).filter(Boolean))].sort().map(x=>h('option',{value:x},x)));if([...el.options].some(x=>x.value===old))el.value=old;}}
    const countEl = h('span', { class: 'muted' });
    const gridEl = h('div', { class: 'vgrid' });
    const limit = 100;
    const bulk = h('div', {class:'bulk-select'});

    // ---- Phiếu đặt xe (cột phải) ----
    const countBadge = h('span', { class: 'count' }, '0');
    const itemsEl = h('div');
    const nhanIn = h('input', { id: 'p-nhan', list: 'places', maxlength: '120', value: cs.nhan, autocomplete: 'off' });
    const traIn = h('input', { id: 'p-tra', list: 'places', maxlength: '120', value: cs.tra, autocomplete: 'off' });
    const codeIn = h('input', { id: 'p-code', maxlength: '20', placeholder: 'Nhập mã khuyến mãi', value: cs.code, autocomplete: 'off', style: 'text-transform:uppercase' });
    const applyBtn = h('button', { type: 'button', class: 'btn soft', onclick: () => doQuote() }, 'Áp dụng');
    const promoChips = h('div', { class: 'promo-chips' });
    const staleHint = h('p', { class: 'hint', hidden: true }, 'Thông tin đã thay đổi. Bấm “Xem tạm tính” để cập nhật giá.');
    const quoteEl = h('div');
    const quoteBtn = h('button', { type: 'button', class: 'btn ghost block', onclick: () => doQuote() }, 'Xem tạm tính');
    const confirmBtn = h('button', { type: 'button', class: 'btn block', onclick: () => doConfirm() }, 'Xác nhận đặt xe');

    const pickupField = locations.field(cs, 'nhan', nhanIn, refreshActions);
    const returnField = locations.field(cs, 'tra', traIn, refreshActions);
    codeIn.addEventListener('input', () => { cs.code = codeIn.value; refreshActions(); });

    const method=h('select',{value:cs.paymentMethod,onchange:e=>{cs.paymentMethod=e.target.value;}},h('option',{value:'cash'},'Tiền mặt tại quầy'),h('option',{value:'momo'},'MoMo QR'));
    const ticket = h('aside', { class: 'card ticket', id: 'ticket', 'aria-label': 'Phiếu đặt xe' },
      h('div', { class: 'ticket-head' }, h('h2', {}, 'Phiếu đặt xe'), countBadge),
      h('div', { class: 'ticket-body' },
        itemsEl,
        pickupField, returnField,
        h('datalist', { id: 'places' }, PLACES.map((p) => h('option', { value: p }))),
        h('div', {},
          h('div', { class: 'promo-row' }, h('div', { class: 'field' }, h('label', { for: 'p-code' }, 'Mã khuyến mãi'), codeIn), applyBtn),
          promoChips
        ),
        staleHint,
        quoteEl,
        h('div',{class:'field'},h('label',{},'Phương thức đặt cọc',method),h('p',{class:'hint'},'QR MoMo là mã nhận tiền thật của Lê Công Huy. Khi demo, không chuyển tiền. Nhân viên xác nhận cọc tại quầy.')),
        h('div', { class: 'ticket-actions' }, quoteBtn, confirmBtn)
      )
    );
    const fab = h('button', {
      type: 'button', class: 'btn accent fab', hidden: true,
      onclick: () => ticket.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    }, icon('down'), 'Phiếu đặt');

    app.replaceChildren(
      hero,
      searchCard,
      h('div', { class: 'layout' },
        h('section', { 'aria-label': 'Danh sách xe' },
          h('div', { class: 'section-head' }, h('h2', {}, 'Xe còn trống'), countEl),
          h('div', { class: 'toolbar' }, h('div', { class: 'grow' }, qIn), sortSel),
          h('div', { class: 'toolbar' }, chipsEl),
          h('div',{class:'toolbar search-facets'},brandFilter,colorFilter,groupFilter),
          bulk,
          gridEl
        ),
        ticket
      ),
      fab, homeExtras()
    );

    // ---- Tìm xe (US01) ----
    async function runSearch(quiet = false) {
      if(my!==viewSeq || (quiet && (cs.loading || modal.open))) return;
      const seq = ++cs.seq;
      cs.loading = true;
      if(!quiet){cs.error = '';renderResults();}
      const params = new URLSearchParams({ NgayNhan: cs.from, NgayTra: cs.to });
      if (cs.max !== '') params.set('max', cs.max);
      try {
        const rows = await api(`/api/vehicles?${params}`);
        if (seq !== cs.seq || my!==viewSeq) return;
        if(quiet && !cs.error && JSON.stringify(rows)===JSON.stringify(cs.results)){cs.loading=false;return;}
        cs.error='';
        cs.results = rows;
        updateFacets();
        cs.loaded = true;
        const oldKey=currentKey();
        const available = new Map(rows.map((v) => [v.MaXe, v]));
        const dropped = [...cs.selected.values()].filter((v) => !available.has(v.MaXe));
        for (const v of dropped) cs.selected.delete(v.MaXe);
        for (const [id] of cs.selected) cs.selected.set(id, available.get(id)); // cập nhật giá mới nhất
        if(oldKey!==currentKey()&&cs.quote){cs.quote=null;cs.quoteKey='';cs.quoteError='';if(cs.selected.size)toast('Thông tin xe đã thay đổi. Vui lòng xem tạm tính lại.');}
        if (dropped.length) {
          toast(`Đã bỏ khỏi phiếu: ${dropped.map((v) => v.TenXe).join(', ')} (không còn trống hoặc vượt mức giá).`, 'err');
        }
      } catch (e) {
        if (seq !== cs.seq || my!==viewSeq) return;
        if(quiet){cs.loading=false;return;}
        cs.results = [];
        cs.error = e.message;
      }
      cs.loading = false;
      renderResults();
      renderTicket();
    }

    function filtered() {
      const q = norm(cs.q.trim());
      const rows = cs.results.filter(
        (v) => (!brandFilter.value||v.HangXe===brandFilter.value)&&(!colorFilter.value||v.MauSac===colorFilter.value)&&(!groupFilter.value||v.NhomXe===groupFilter.value)&&(cs.chip === 'all' || (cs.chip === 'cars' ? v.MaLoai !== 1 : v.MaLoai === Number(cs.chip))) && (!q || norm(`${v.TenXe} ${v.HangXe || ''} ${v.BienSo}`).includes(q))
      );
      const sorters = {
        'price-asc': (a, b) => a.GiaThueNgay - b.GiaThueNgay || a.MaXe - b.MaXe,
        'price-desc': (a, b) => b.GiaThueNgay - a.GiaThueNgay || a.MaXe - b.MaXe,
        name: (a, b) => a.TenXe.localeCompare(b.TenXe, 'vi'),
      };
      return rows.sort(sorters[cs.sort]);
    }

    function renderChips() {
      const counts = new Map();
      for (const v of cs.results) counts.set(v.MaLoai, (counts.get(v.MaLoai) || 0) + 1);
      const mk = (id, label, n) =>
        h('button', { type: 'button', class: 'chip', 'aria-pressed': String(cs.chip === String(id)), onclick: () => { cs.chip = String(id); renderResults(); } },
          label, h('span', { class: 'count' }, n));
      chipsEl.replaceChildren(
        mk('all', 'Tất cả', cs.results.length),
        mk('cars', 'Chỉ ô tô', cs.results.length - (counts.get(1)||0)),
        ...cs.types.map((t) => mk(t.MaLoai, t.TenLoai, counts.get(t.MaLoai) || 0))
      );
    }

    function renderResults(focusId) {
      renderChips();
      bulk.replaceChildren();
      if (cs.loading && !cs.loaded) {
        countEl.textContent = 'Đang tìm xe…';
        gridEl.replaceChildren(...Array.from({ length: 6 }, () => h('div', { class: 'skeleton' })));
        return;
      }
      if (cs.error) {
        countEl.textContent = '';
        gridEl.replaceChildren(h('div', { class: 'empty card', style: 'grid-column:1/-1' }, h('strong', {}, 'Chưa tìm được xe'), cs.error));
        return;
      }
      const rows = filtered();
      const next = rows.filter(v => !cs.selected.has(v.MaXe)).slice(0, limit - cs.selected.size);
      bulk.replaceChildren(
        h('span', {role:'status'}, `Đã chọn ${cs.selected.size}/${limit} xe`),
        h('button', {type:'button', class:'btn small', disabled:cs.loading || !next.length,
          onclick:() => {
            if (cs.loading) return;
            for (const v of next) cs.selected.set(v.MaXe, v);
            selectionChanged();
          }}, next.length ? `${cs.selected.size ? 'Chọn thêm' : 'Chọn nhanh'} ${next.length} xe` :
             cs.selected.size === limit ? 'Đã đủ 100 xe' : 'Hết xe phù hợp'),
        h('button', {type:'button',class:'btn ghost small',disabled:!cs.selected.size,
          onclick:()=>{cs.selected.clear();selectionChanged();}},'Bỏ chọn tất cả'),
        h('small', {class:'muted'},'Chọn theo bộ lọc và thứ tự đang hiển thị. Có thể bỏ từng xe trong phiếu.')
      );
      countEl.textContent = `${rows.length} xe · ${dmy(cs.from)} → ${dmy(cs.to)}`;
      if (!rows.length) {
        gridEl.replaceChildren(
          h('div', { class: 'empty card', style: 'grid-column:1/-1' },
            h('strong', {}, 'Không có xe phù hợp'),
            'Hãy thử đổi ngày thuê, nới mức giá tối đa hoặc bỏ bộ lọc loại xe.')
        );
        return;
      }
      gridEl.replaceChildren(...rows.map(vehicleCard));
      if (focusId) gridEl.querySelector(`[data-toggle="${focusId}"]`)?.focus();
    }

    function vehicleCard(v) {
      const picked = cs.selected.has(v.MaXe);
      return h('article', { class: `vcard ${picked ? 'selected' : ''}` },
        h('div', { class: 'vart' },
          plateLabel(v),
          h('span', { class: 'tag' }, v.MaLoai === 1 ? 'Xe máy' : `${v.SoCho} chỗ`),
          art(v)
        ),
        h('div', { class: 'vbody' },
          h('h3', {}, v.TenXe),
          h('p', { class: 'vmeta' }, [v.HangXe||'Khác',v.TenLoai,v.MauSac,v.NhomXe===v.TenLoai ? '' : v.NhomXe].filter(Boolean).join(' · ')),
          h('div', { class: 'vprice' }, h('strong', {}, fmtMoney(v.GiaThueNgay)), h('small', {}, '/ ngày')),
          h('p', { class: 'vtotal' }, `${days()} ngày: ${fmtMoney(v.GiaThueNgay * days())}`),
          h('div', { class: 'vactions' },
            h('button', { type: 'button', class: 'btn ghost small', onclick: () => openDetail(v) }, 'Chi tiết'),
            h('button', {
              type: 'button', class: `btn small ${picked ? 'soft' : ''}`, 'data-toggle': v.MaXe, 'aria-pressed': String(picked),
              onclick: () => toggle(v),
            }, picked ? [icon('check'), 'Đã chọn'] : 'Chọn xe')
          )
        )
      );
    }

    function toggle(v) {
      if (cs.selected.has(v.MaXe)) cs.selected.delete(v.MaXe);
      else if (cs.selected.size >= limit) return toast('Một phiếu tối đa 100 xe. Hãy bỏ bớt xe trước khi chọn thêm.', 'err');
      else cs.selected.set(v.MaXe, v);
      selectionChanged(v.MaXe);
    }

    function selectionChanged(focusId) {
      cs.quote = null;
      cs.quoteKey = cs.quoteError = '';
      renderResults(focusId);
      renderTicket();
    }

    // ---- Chi tiết xe và lịch bận (US02) ----
    async function openDetail(v) {
      let detail = v;
      let busy = [];
      let failed = '';
      try {
        const data = await api(`/api/vehicles/${v.MaXe}`);
        detail = data;
        busy = data.LichBan || [];
      } catch (e) {
        failed = e.message;
      }
      const shot = !ownPhoto(detail) && catalogPhoto(detail)?.shot;
      const picked = () => cs.selected.has(v.MaXe);
      await openModal((finish) =>
        h('div', { class: 'modal-body' },
          h('div', { class: 'detail-art' }, art(detail)),
          (detail.Anh2||detail.Anh3)?h('div',{class:'gallery'},[detail.Anh1,detail.Anh2,detail.Anh3].filter(Boolean).map(src=>h('button',{type:'button',class:'gallery-thumb',onclick:e=>{e.currentTarget.closest('.modal-body').querySelector('.detail-art').replaceChildren(h('img',{class:'vehicle-photo',src,alt:detail.TenXe}));}},h('img',{src,alt:'Góc chụp xe'})))):null,
          shot ? h('small',{class:'muted'},'Ảnh mẫu · ',
            h('a',{href:shot.source,target:'_blank',rel:'noopener noreferrer'},shot.credit),' · ',
            shot.licenseUrl ? h('a',{href:shot.licenseUrl,target:'_blank',rel:'noopener noreferrer'},shot.license) : shot.license) : null,
          detail.MoTa?h('p',{class:'muted'},detail.MoTa):null,
          h('div', {}, h('h2', {}, detail.TenXe), h('p', { class: 'muted' }, `${detail.HangXe || 'Khác'} · ${detail.TenLoai}`)),
          h('dl', { class: 'detail-list' },
            h('dt', {}, 'Biển số'), h('dd', {}, plateLabel(detail)),
            h('dt', {}, 'Số chỗ'), h('dd', {}, String(detail.SoCho)),
            h('dt', {}, 'Giá thuê'), h('dd', {}, `${fmtMoney(detail.GiaThueNgay)} / ngày`),
            h('dt', {}, 'Tình trạng'), h('dd', {}, detail.TrangThai)
          ),
          h('div', {},
            h('h3', { style: 'margin-bottom:.4rem' }, 'Lịch xe đã được đặt'),
            failed
              ? h('div', { class: 'error-box' }, failed)
              : busy.length
                ? h('ul', { class: 'busy-list' }, busy.map((b) => h('li', {}, `${dmy(b.NgayNhan)} → ${dmy(b.NgayTra)}`)))
                : h('p', { class: 'muted' }, 'Chưa có lịch đặt sắp tới. Xe đang rảnh.')
          ),
          h('div', { class: 'modal-actions' },
            closeBtn(finish),
            h('button', {
              type: 'button', class: 'btn',
              onclick: () => {
                if (cs.results.some((r) => r.MaXe === v.MaXe)) toggle(cs.results.find((r) => r.MaXe === v.MaXe));
                else toast('Xe này không còn trống trong khoảng ngày đang chọn.', 'err');
                finish(true);
              },
            }, picked() ? 'Bỏ chọn xe' : 'Chọn xe này')
          )
        )
      );
    }

    // ---- Phiếu đặt: danh sách xe đã chọn, báo giá, xác nhận ----
    const currentKey = () =>
      JSON.stringify([[...cs.selected.values()].sort((a,b)=>a.MaXe-b.MaXe).map(v=>[v.MaXe,v.GiaThueNgay,v.TenXe,v.BienSo]), cs.from, cs.to, cs.nhan.trim(), cs.tra.trim(), cs.pins, cs.code.trim().toUpperCase()]);
    const isFresh = () => !!cs.quote && cs.quoteKey === currentKey();

    function renderTicket() {
      const items = [...cs.selected.values()];
      countBadge.textContent = `${items.length}/${limit}`;
      fab.hidden = !items.length;
      fab.replaceChildren(icon('down'), `Phiếu đặt (${items.length})`);
      itemsEl.replaceChildren(
        items.length
          ? h('ul', { class: 'ticket-items' },
              items.map((v) =>
                h('li', {},
                  art(v),
                  h('div', {}, h('div', { class: 'n' }, v.TenXe), h('div', { class: 'p' }, `${v.BienSo} · ${fmtMoney(v.GiaThueNgay)}/ngày`)),
                  h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Bỏ ${v.TenXe} khỏi phiếu`, onclick: () => toggle(v) }, icon('x'))
                )
              ))
          : h('p', { class: 'ticket-empty' }, 'Chưa chọn xe nào. Bấm “Chọn xe” ở danh sách để thêm vào phiếu.')
      );
      renderQuote();
      refreshActions();
    }

    function renderQuote() {
      if (cs.quoteError) {
        quoteEl.replaceChildren(h('div', { class: 'error-box', role: 'alert' }, cs.quoteError));
        return;
      }
      const q = cs.selected.size ? cs.quote : null;
      if (!q) {
        quoteEl.replaceChildren();
        return;
      }
      const depositPct = q.TongTien > 0 && q.TienCoc > 0 ? ` (${Math.round((q.TienCoc * 100) / q.TongTien)}%)` : '';
      quoteEl.replaceChildren(
        h('div', { class: 'quote' },
          h('div', {class:'quote-lines'}, q.chiTiet.map((c) =>
            h('div', { class: 'row' },
              h('span', {}, c.TenXe, h('small', { class: 'sub' }, `${c.SoNgay} ngày × ${fmtMoney(c.DonGia)}`)),
              h('span', {}, fmtMoney(c.ThanhTien))
            )
          )),
          h('div', { class: 'row' }, h('span', {}, 'Tạm tính'), h('span', {}, fmtMoney(q.TamTinh))),
          q.PhanTram > 0
            ? h('div', { class: 'row discount' }, h('span', {}, `Giảm ${q.PhanTram}% (${q.MaCode})`), h('span', {}, `− ${fmtMoney(q.GiamGia)}`))
            : null,
          h('div', { class: 'row total' }, h('span', {}, 'Tổng tiền'), h('strong', {}, fmtMoney(q.TongTien))),
          h('div', { class: 'row deposit' }, h('span', {}, `Tiền cọc dự kiến${depositPct}`), h('span', {}, q.TienCoc > 0 ? fmtMoney(q.TienCoc) : 'Không thu cọc'))
        )
      );
    }

    function refreshActions() {
      const hasItems = cs.selected.size > 0;
      const fresh = isFresh();
      quoteBtn.disabled = !hasItems;
      applyBtn.disabled = !hasItems || !cs.code.trim();
      confirmBtn.disabled = !fresh;
      staleHint.hidden = !(cs.quote && !fresh);
      quoteEl.classList.toggle('stale', !!cs.quote && !fresh);
    }

    const payload = () => ({
      MaXeList: [...cs.selected.keys()],
      paymentMethod: cs.paymentMethod,
      NgayNhan: cs.from,
      NgayTra: cs.to,
      DiaDiemNhan: cs.nhan,
      DiaDiemTra: cs.tra,
      ViDoNhan: cs.pins.nhan?.lat, KinhDoNhan: cs.pins.nhan?.lng,
      ViDoTra: cs.pins.tra?.lat, KinhDoTra: cs.pins.tra?.lng,
      ...(cs.code.trim() ? { MaCode: cs.code.trim() } : {}),
    });

    async function doQuote() {
      if (!cs.selected.size) return;
      const key = currentKey();
      quoteBtn.disabled = true;
      try {
        const quoted=await api('/api/quote', { method: 'POST', body: payload() });
        if(my!==viewSeq||key!==currentKey()){refreshActions();return;}
        cs.quote=quoted;cs.quoteKey = key;
        cs.quoteError = '';
      } catch (e) {
        cs.quote = null;
        cs.quoteError = e.message;
      }
      renderQuote();
      refreshActions();
    }

    async function doConfirm() {
      if (!isFresh()) return;
      confirmBtn.disabled = true;
      try {
        const order = await api('/api/orders', { method: 'POST', body: payload() });
        cs.selected.clear();
        cs.quote = null;
        cs.quoteError = '';
        cs.code = '';
        codeIn.value = '';
        renderTicket();
        runSearch();
        const next = await openModal((finish) =>
          h('div', { class: 'modal-body' },
            h('div', { class: 'success-mark' }, icon('check')),
            h('div', {}, h('h2', {}, 'Đặt xe thành công'), h('p', { class: 'muted' }, `Phiếu #${order.MaPDX} đang chờ nhân viên duyệt.`)),
            h('dl', { class: 'detail-list' },
              h('dt', {}, 'Thời gian thuê'), h('dd', {}, `${dmy(order.NgayNhan)} → ${dmy(order.NgayTra)} (${order.SoNgay} ngày)`),
              h('dt', {}, 'Số xe'), h('dd', {}, String(order.chiTiet.length)),
              h('dt', {}, 'Tổng tiền'), h('dd', {}, fmtMoney(order.TongTien)),
              h('dt', {}, 'Tiền cọc'), h('dd', {}, order.TienCoc > 0 ? fmtMoney(order.TienCoc) : 'Không thu cọc')
            ),
            h('div', { class: 'modal-actions' },
              h('button', { type: 'button', class: 'btn ghost', onclick: () => finish('more') }, 'Tiếp tục tìm xe'),
              h('button', { type: 'button', class: 'btn', onclick: () => finish('history') }, cs.paymentMethod==='momo'?'Quét QR đặt cọc':'Xem phiếu đặt xe')
            )
          )
        );
        if (next === 'history') go('history');
      } catch (e) {
        toast(e.message, 'err');
        runSearch(); // làm mới lịch xe nếu có người đặt trước
        refreshActions();
      }
    }

    // Mã khuyến mãi đang chạy để chọn nhanh
    function renderPromoChips() {
      promoChips.replaceChildren(
        ...cs.promos.map((p) =>
          h('button', {
            type: 'button', class: 'chip', title: `Giảm ${p.PhanTram}% đến ${dmy(p.NgayKetThuc)}`,
            onclick: () => {
              cs.code = p.MaCode;
              codeIn.value = p.MaCode;
              refreshActions();
              doQuote();
            },
          }, `${p.MaCode} −${p.PhanTram}%`)
        )
      );
    }

    // ---- Khởi tạo màn hình ----
    renderResults();
    renderTicket();
    renderPromoChips();
    (async () => {
      try {
        { const first=!cs.types.length; cs.types = await api('/api/types'); const cfg=await api('/api/settings/public'); if(first&&!cs.placeChosen&&cs.nhan==='Đà Nẵng'&&cs.tra==='Đà Nẵng'){cs.nhan=cfg.Pickup;cs.tra=cfg.Dropoff;nhanIn.value=cs.nhan;traIn.value=cs.tra;} }
        cs.promos = await api('/api/promos/active');
      } catch { /* chip khuyến mãi và loại xe chỉ là phần phụ trợ */ }
      if (my !== viewSeq) return;
      renderPromoChips();
      runSearch();
    })();
    const onFocus=()=>runSearch(true);window.addEventListener('focus',onFocus);
    const timer=setInterval(()=>{if(my!==viewSeq){clearInterval(timer);window.removeEventListener('focus',onFocus);}else runSearch(true);},3000);
  }

  // ====================================================================
  // 5. Phiếu đặt xe: lịch sử của khách (US07, US08) và màn hình nhân viên (US09 - US11)
  // ====================================================================
  const STEPS = ['Chờ duyệt', 'Đã duyệt', 'Đang thuê', 'Hoàn thành'];
  const ALL_STATUSES = [...STEPS, 'Đã hủy'];
  const ACTION_DONE = {
    cancel: 'Đã hủy phiếu đặt xe.',
    approve: 'Đã duyệt phiếu.',
    reject: 'Đã từ chối phiếu.',
    handover: 'Đã giao xe cho khách.',
    return: 'Đã xác nhận trả xe thành công.',
  };

  const paperwork=window.rentalRecords({h,api,openModal,closeBtn,toast,fmtMoney,dmy,fmtTime,todayISO,sessionHeaders});
  function orderCard(p, role, onAction) {
    const idx = STEPS.indexOf(p.TrangThai);
    const actions = [];
    const btn = (label, cls, action) => h('button', { type: 'button', class: `btn small ${cls}`, onclick: (e) => onAction(p, action, e.currentTarget) }, label);
    if (role === 'customer' && ['Chờ duyệt', 'Đã duyệt'].includes(p.TrangThai)) actions.push(btn('Hủy phiếu', 'danger', 'cancel'));
    if (role !== 'customer') {
      if (p.TrangThai === 'Chờ duyệt') actions.push(btn('Duyệt', '', 'approve'), btn('Từ chối', 'danger', 'reject'));
      if (p.TrangThai === 'Đã duyệt' && (!p.Payment || p.Payment.State==='paid')) actions.push(btn('Giao xe', 'accent', 'handover'));
      if (p.TrangThai === 'Đang thuê') actions.push(btn('Xác nhận đã trả xe', '', 'return'));
      if(role==='admin' && ['Chờ duyệt','Đã duyệt','Đang thuê'].includes(p.TrangThai)) actions.push(adminButton('Phân công',()=>assignOrder(p)));
      if(role==='admin' && p.TrangThai==='Đã duyệt') actions.push(btn('Hủy phiếu','danger','cancel'));
    }
    return h('article', { class: 'order' },
      h('div', { class: 'order-head' },
        h('h3', {}, `Phiếu #${p.MaPDX}`, h('span', { class: 'when' }, `Đặt lúc ${fmtTime(p.NgayDat)}`)),
        badge(p.TrangThai)
      ),
      p.TrangThai==='Đã duyệt'?h('div',{class:'approved-note'},icon('check'),h('strong',{},'Phiếu đã được nhân viên duyệt'),h('small',{},p.Payment&&p.Payment.State!=='paid'?'Tiền cọc: chưa xác nhận.':'Bạn có thể theo dõi lịch nhận xe.')):null,
      p.TrangThai==='Hoàn thành'?h('div',{class:'approved-note'},icon('check'),h('strong',{},'Đã trả xe thành công'),h('small',{},'Xem phí phát sinh trong Hợp đồng & biên bản.')):null,
      p.TrangThai === 'Đã hủy'
        ? h('div', { class: 'cancel-note' }, p.GhiChu ? `Phiếu đã hủy. Lý do: ${p.GhiChu}` : 'Phiếu đã hủy.')
        : h('div', { class: 'stepper', 'aria-label': `Tiến trình: ${orderStatusLabel(p.TrangThai)}` },
            STEPS.map((s, i) =>
              h('div', { class: `step ${i < idx || p.TrangThai === 'Hoàn thành' ? 'done' : ''} ${i === idx ? 'current' : ''}` }, orderStatusLabel(s))
            )),
      role !== 'customer'
        ? h('p', { class: 'customer-line' }, 'Khách: ', h('strong', {}, p.HoTen), ` · ${p.SDT} · NV: ${p.TenNV || 'Chưa phân công'}`)
        : null,
      h('div', { class: 'route' },
        h('div', {}, h('div', { class: 'k' }, 'Nhận xe'), h('div', { class: 'v' }, p.DiaDiemNhan), h('div', { class: 'w' }, dmy(p.NgayNhan)), locations.summary(p, 'nhan')),
        h('div', {}, h('div', { class: 'k' }, 'Trả xe'), h('div', { class: 'v' }, p.DiaDiemTra), h('div', { class: 'w' }, dmy(p.NgayTra)), locations.summary(p, 'tra'))
      ),
      h('ul', { class: 'order-items' },
        p.chiTiet.map((c) =>
          h('li', {},
            art(c),
            h('div', {}, h('div', { class: 'n' }, c.TenXe), h('div', { class: 'p' }, `${c.BienSo} · ${fmtMoney(c.DonGia)} × ${c.SoNgay} ngày`)),
            h('div', { class: 't' }, fmtMoney(c.ThanhTien))
          )
        )
      ),
      ['Đã duyệt','Đang thuê','Hoàn thành'].includes(p.TrangThai)?
        h('button',{class:'btn soft small',type:'button',style:'margin:.65rem 1rem',onclick:()=>paperwork.show(p,role)},'Hợp đồng & biên bản'):null,
      paymentPanel(p,role,onAction),
      h('div', { class: 'order-foot' },
        h('div', { class: 'money' }, h('small', {}, 'Tổng tiền'), h('strong', {}, fmtMoney(p.TongTien)),
          h('small', {}, p.TienCoc > 0 ? `Tiền cọc: ${fmtMoney(p.TienCoc)}` : 'Không thu cọc')),
        h('div', { class: 'order-actions' }, actions)
      )
    );
  }

  function viewOrders(role) {
    const my = newView();
    const filter = { status: '', id: '', date: '' };
    let rows = [];

    const listEl = h('div', { class: 'orders' });
    const kpiEl = h('div', { class: 'kpis' });
    const fleetOverview=h('div',{class:'fleet-kpis'});
    const countEl = h('span', { class: 'muted' });
    const statusSel = h('select', { id: 'o-status' },
      h('option', { value: '' }, 'Tất cả trạng thái'),
      ALL_STATUSES.map((s) => h('option', { value: s }, orderStatusLabel(s)))
    );
    const idIn = h('input', { id: 'o-id', type: 'number', min: '1', inputmode: 'numeric', placeholder: 'Ví dụ: 12' });
    const dateIn = h('input', { id: 'o-date', type: 'date' });
    statusSel.addEventListener('change', () => { filter.status = statusSel.value; render(); });
    idIn.addEventListener('input', () => { filter.id = idIn.value.trim(); render(); });
    dateIn.addEventListener('change', () => { filter.date = dateIn.value; render(); });

    const reset = () => {
      Object.assign(filter, { status: '', id: '', date: '' });
      statusSel.value = '';
      idIn.value = '';
      dateIn.value = '';
      render();
    };

    app.replaceChildren(
      ...[
        h('div', { class: 'section-head' },
          h('h2', {}, role !== 'customer' ? 'Phiếu đặt xe của khách' : 'Lịch sử đặt xe của bạn'),
          countEl,
          h('button', { type: 'button', class: 'btn ghost small', style: 'margin-left:auto', onclick: load }, icon('refresh'), 'Tải lại')
        ),
        role !== 'customer' ? kpiEl : null,
        role !== 'customer' ? h('section',{},h('div',{class:'section-head'},h('h3',{},'Tình trạng đội xe'),adminButton('Xem danh sách xe',()=>goFleet())),fleetOverview) : null,
        h('div', { class: 'card filter-card' },
          h('div', { class: 'field' }, h('label', { for: 'o-status' }, 'Trạng thái'), statusSel),
          h('div', { class: 'field' }, h('label', { for: 'o-id' }, 'Mã phiếu'), idIn),
          h('div', { class: 'field' }, h('label', { for: 'o-date' }, 'Ngày nhận xe'), dateIn),
          h('button', { type: 'button', class: 'btn ghost', onclick: reset }, 'Xóa bộ lọc')
        ),
        listEl,
      ].filter(Boolean)
    );

    function render() {
      if (role !== 'customer') {
        const counts = Object.fromEntries(ALL_STATUSES.map((s) => [s, rows.filter((r) => r.TrangThai === s).length]));
        kpiEl.replaceChildren(
          ...ALL_STATUSES.map((s) =>
            h('button', {
              type: 'button', class: 'kpi', 'aria-pressed': String(filter.status === s),
              onclick: () => { filter.status = filter.status === s ? '' : s; statusSel.value = filter.status; render(); },
            }, h('span', { class: 'num' }, counts[s]), h('span', { class: 'lbl' }, orderStatusLabel(s)))
          )
        );
      }
      const shown = rows.filter(
        (p) =>
          (!filter.status || p.TrangThai === filter.status) &&
          (!filter.id || String(p.MaPDX) === filter.id) &&
          (!filter.date || p.NgayNhan === filter.date)
      );
      countEl.textContent = `${shown.length}/${rows.length} phiếu`;
      if (!shown.length) {
        listEl.replaceChildren(
          h('div', { class: 'empty card', style: 'grid-column:1/-1' },
            h('strong', {}, rows.length ? 'Không có phiếu khớp bộ lọc' : role !== 'customer' ? 'Chưa có phiếu đặt xe nào' : 'Bạn chưa có phiếu đặt xe nào'),
            rows.length ? 'Thử xóa bớt điều kiện lọc.' : role === 'customer' ? h('button', { type: 'button', class: 'btn', style: 'margin-top:.75rem', onclick: () => go('search') }, 'Đi thuê xe') : '')
        );
        return;
      }
      listEl.replaceChildren(...shown.map((p) => orderCard(p, role, act)));
    }

    async function load() {
      listEl.replaceChildren(...Array.from({ length: 2 }, () => h('div', { class: 'skeleton' })));
      try {
        const data = await api('/api/orders');
        if (my !== viewSeq) return;
        rows = data;
        render();
      } catch (e) {
        if (my !== viewSeq) return;
        listEl.replaceChildren(h('div', { class: 'empty card', style: 'grid-column:1/-1' }, h('strong', {}, 'Không tải được danh sách'), e.message));
      }
    }

    async function act(p, action, button) {
      if(action.startsWith('pay:')) {
        const a=action.slice(4); let ref='';
        if(a==='report'){ref=await reasonDialog({title:'Báo đã chuyển khoản',message:'Nhập mã giao dịch MoMo sau khi chuyển đúng số tiền. Nhân viên sẽ kiểm tra.',label:'Mã giao dịch',ok:'Gửi xác nhận'});if(!ref)return;}
        else if(!await confirmDialog({title:a==='confirm'?'Xác nhận đã nhận cọc?':'Chưa nhận được khoản chuyển?',message:a==='confirm'?'Chỉ xác nhận khi đã kiểm tra giao dịch thực tế hoặc thu tiền mặt.':'Khách sẽ được yêu cầu kiểm tra và gửi lại.',ok:'Xác nhận'}))return;
        button.disabled=true;try{await api(`/api/orders/${p.MaPDX}/payment`,{method:'POST',body:{action:a,ref}});toast(a==='confirm'?'✓ Đã xác nhận nhận cọc.':a==='report'?'✓ Đã báo chuyển khoản thành công, chờ nhân viên xác nhận.':'Đã gửi yêu cầu kiểm tra lại.');}catch(e){toast(e.message,'err');}await load();return;
      }
      let reason = '';
      if (action === 'cancel') {
        const ok = await confirmDialog({
          title: `Hủy phiếu #${p.MaPDX}?`, message: 'Sau khi hủy, xe sẽ được trả về lịch trống cho khách khác.', ok: 'Hủy phiếu', cancel: 'Giữ phiếu', danger: true,
        });
        if (!ok) return;
      } else if (action === 'reject') {
        const r = await reasonDialog({
          title: `Từ chối phiếu #${p.MaPDX}`, message: 'Phiếu sẽ chuyển sang “Đã hủy”. Lý do sẽ hiển thị cho khách (không bắt buộc).',
          label: 'Lý do từ chối', ok: 'Từ chối phiếu',
        });
        if (r === null) return;
        reason = r;
      } else if (action === 'handover' || action === 'return') {
        try {
          if(await paperwork.inspect(p,action)){toast(ACTION_DONE[action]);await load();}
        } catch(e){toast(e.message,'err');await load();}
        return;
      }
      button.disabled = true;
      try {
        await api(`/api/orders/${p.MaPDX}/status`, { method: 'PATCH', body: { action, reason } });
        toast(ACTION_DONE[action]);
      } catch (e) {
        toast(e.message, 'err');
      }
      load();
    }

    load();
    if(role!=='customer'){let fleetBusy=false;const refreshFleet=async()=>{if(my!==viewSeq||fleetBusy)return;fleetBusy=true;try{const list=await api('/api/fleet');if(my!==viewSeq)return;fleetOverview.replaceChildren(...['',...FLEET_STATES].map(x=>h('button',{class:'kpi',type:'button',onclick:()=>goFleet(x)},h('span',{class:'lbl'},x||'Tổng số xe'),h('span',{class:'num'},x?list.filter(v=>v.TrangThai===x).length:list.length),x?fleetBadge(x):null)));}catch(e){if(my===viewSeq)fleetOverview.textContent=e.message;}finally{fleetBusy=false;}};refreshFleet();const fleetTimer=setInterval(()=>{if(my!==viewSeq)clearInterval(fleetTimer);else refreshFleet();},3000);}
    let syncing=false;const sync=async()=>{if(my!==viewSeq||modal.open||syncing)return;syncing=true;try{const data=await api('/api/orders');if(my===viewSeq&&JSON.stringify(data)!==JSON.stringify(rows)){rows=data;render();}}catch{}finally{syncing=false;}};const onFocus=()=>sync();window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onFocus);const refresh=setInterval(()=>{if(my!==viewSeq){clearInterval(refresh);window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onFocus);}else sync();},2000);
  }

  // ====================================================================
  // 6. Quản trị: khuyến mãi (US12)
  // ====================================================================
  function promoState(p) {
    const today = todayISO();
    if (!p.TrangThai) return ['Ngừng áp dụng', 's-off'];
    if (today < p.NgayBatDau) return ['Chưa bắt đầu', 's-ok'];
    if (today > p.NgayKetThuc) return ['Hết hạn', 's-cancel'];
    return ['Đang áp dụng', 's-done'];
  }

  function viewPromos() {
    const my = newView();
    const body = h('tbody');
    const wrap = h('div', { class: 'card table-wrap', style: 'padding:0' });
    app.replaceChildren(
      h('div', { class: 'section-head' },
        h('h2', {}, 'Quản lý khuyến mãi'),
        h('span', { class: 'muted' }, 'Mã giảm giá khách nhập khi đặt xe'),
        h('button', { type: 'button', class: 'btn', style: 'margin-left:auto', onclick: () => editPromo(null) }, icon('plus'), 'Thêm khuyến mãi')
      ),
      wrap
    );

    async function load() {
      try {
        const rows = await api('/api/promos');
        if (my !== viewSeq) return;
        body.replaceChildren(
          ...rows.map((p) => {
            const [label, cls] = promoState(p);
            return h('tr', {},
              h('td', {}, h('span', { class: 'code' }, p.MaCode)),
              h('td', {}, h('span', { class: 'pct' }, `${p.PhanTram}%`)),
              h('td', {}, dmy(p.NgayBatDau)),
              h('td', {}, dmy(p.NgayKetThuc)),
              h('td', {}, badge(label, cls)),
              h('td', {}, h('div', { class: 'row-actions' },
                h('button', { type: 'button', class: 'btn ghost small', onclick: () => editPromo(p) }, icon('edit'), 'Sửa'),
                h('button', { type: 'button', class: 'btn danger small', onclick: () => removePromo(p) }, icon('trash'), 'Xóa')
              ))
            );
          })
        );
        wrap.replaceChildren(
          rows.length
            ? h('table', { class: 'data' },
                h('thead', {}, h('tr', {}, ['Mã', 'Giảm', 'Từ ngày', 'Đến ngày', 'Trạng thái', ''].map((t) => h('th', { scope: 'col' }, t)))),
                body)
            : h('div', { class: 'empty' }, h('strong', {}, 'Chưa có khuyến mãi nào'), 'Bấm “Thêm khuyến mãi” để tạo mã đầu tiên.')
        );
      } catch (e) {
        wrap.replaceChildren(h('div', { class: 'empty' }, h('strong', {}, 'Không tải được danh sách'), e.message));
      }
    }

    async function editPromo(p) {
      const saved = await openModal((finish) => {
        const err = h('div', { class: 'error-box', role: 'alert', hidden: true });
        const code = h('input', { id: 'k-code', maxlength: '20', required: true, value: p ? p.MaCode : '', style: 'text-transform:uppercase', placeholder: 'VD: HE2027' });
        const pct = h('input', { id: 'k-pct', type: 'number', min: '0', max: '100', step: '0.01', required: true, value: p ? p.PhanTram : '' });
        const from = h('input', { id: 'k-from', type: 'date', required: true, value: p ? p.NgayBatDau : todayISO() });
        const to = h('input', { id: 'k-to', type: 'date', required: true, value: p ? p.NgayKetThuc : addDays(todayISO(), 30) });
        const status = h('select', { id: 'k-status' }, h('option', { value: '1' }, 'Đang áp dụng'), h('option', { value: '0' }, 'Ngừng áp dụng'));
        status.value = p ? String(p.TrangThai) : '1';
        const submit = h('button', { type: 'submit', class: 'btn' }, p ? 'Lưu thay đổi' : 'Thêm khuyến mãi');
        setTimeout(() => code.focus(), 30);
        return h('form', {
          class: 'modal-body',
          onsubmit: async (e) => {
            e.preventDefault();
            err.hidden = true;
            submit.disabled = true;
            try {
              await api(p ? `/api/promos/${p.MaKM}` : '/api/promos', {
                method: p ? 'PUT' : 'POST',
                body: { MaCode: code.value, PhanTram: pct.value, NgayBatDau: from.value, NgayKetThuc: to.value, TrangThai: Number(status.value) },
              });
              finish(true);
            } catch (ex) {
              err.textContent = ex.message;
              err.hidden = false;
              submit.disabled = false;
            }
          },
        },
          h('h2', {}, p ? `Sửa khuyến mãi ${p.MaCode}` : 'Thêm khuyến mãi'),
          h('div', { class: 'form-grid' },
            h('div', { class: 'field' }, h('label', { for: 'k-code' }, 'Mã khuyến mãi'), code),
            h('div', { class: 'field' }, h('label', { for: 'k-pct' }, 'Phần trăm giảm (%)'), pct),
            h('div', { class: 'field' }, h('label', { for: 'k-from' }, 'Từ ngày'), from),
            h('div', { class: 'field' }, h('label', { for: 'k-to' }, 'Đến ngày'), to),
            h('div', { class: 'field wide' }, h('label', { for: 'k-status' }, 'Trạng thái'), status)
          ),
          err,
          h('div', { class: 'modal-actions' }, closeBtn(finish, 'Hủy'), submit)
        );
      });
      if (saved) {
        toast(p ? 'Đã cập nhật khuyến mãi.' : 'Đã thêm khuyến mãi.');
        load();
      }
    }

    async function removePromo(p) {
      const ok = await confirmDialog({
        title: `Xóa khuyến mãi ${p.MaCode}?`,
        message: 'Nếu mã đã được dùng trong phiếu đặt xe, hệ thống sẽ chuyển sang “Ngừng áp dụng” để giữ lại lịch sử.',
        ok: 'Xóa', cancel: 'Không', danger: true,
      });
      if (!ok) return;
      try {
        const r = await api(`/api/promos/${p.MaKM}`, { method: 'DELETE' });
        toast(r.disabled ? `Mã ${p.MaCode} đã có phiếu sử dụng nên được chuyển sang “Ngừng áp dụng”.` : `Đã xóa mã ${p.MaCode}.`);
      } catch (e) {
        toast(e.message, 'err');
      }
      load();
    }

    load();
  }

  // ====================================================================
  // V4: quản trị tổng thể; tất cả thao tác gọi API có kiểm tra quyền.
  const adminConfigs = {
    vehicles: { title:'Quản lý xe', id:'MaXe', cols:[['Xe','TenXe'],['Biển số','BienSo'],['Hãng','HangXe'],['Màu','MauSac'],['Nhóm','NhomXe'],['Loại','TenLoai'],['Giá/ngày','GiaThueNgay'],['Trạng thái','TrangThai']], fields:[['TenXe','Tên xe'],['BienSo','Biển số'],['HangXe','Hãng xe'],['MauSac','Màu sắc'],['NhomXe','Nhóm sản phẩm con'],['NoiBat','Xe nổi bật','active'],['MaLoai','Loại xe','types'],['GiaThueNgay','Giá thuê/ngày (đ)','number'],['TrangThai','Trạng thái',['Sẵn sàng','Bảo trì','Đang thuê']],['MoTa','Mô tả','textarea']] },
    types: {title:'Quản lý loại xe', id:'MaLoai',cols:[['Mã','MaLoai'],['Tên loại','TenLoai'],['Số chỗ','SoCho']],fields:[['TenLoai','Tên loại'],['SoCho','Số chỗ','number']]},
    customers: {title:'Quản lý khách hàng',id:'MaKH',cols:[['Họ tên','HoTen'],['SĐT','SDT'],['Email','Email'],['Tài khoản','Username'],['Số phiếu','SoPhieu'],['Trạng thái','Active']],fields:[['HoTen','Họ tên'],['SDT','Số điện thoại'],['Email','Email','email'],['CCCD','CCCD'],['SoGPLX','Số GPLX'],['DiaChi','Địa chỉ'],['Username','Tên đăng nhập'],['Password','Mật khẩu mới','password'],['Active','Trạng thái','active']]},
    staff: {title:'Quản lý nhân viên',id:'MaNV',cols:[['Họ tên','HoTen'],['SĐT','SDT'],['Tài khoản','Username'],['Vai trò','Role'],['Trạng thái','Active']],fields:[['HoTen','Họ tên'],['SDT','Số điện thoại'],['Username','Tên đăng nhập'],['Password','Mật khẩu mới','password'],['Role','Quyền','roles'],['Active','Trạng thái','active']]}
  };
  const adminButton=(label,fn,cls='ghost')=>h('button',{type:'button',class:`btn small ${cls}`,onclick:fn},label);
  async function compressPhoto(file){
    if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Chọn ảnh JPG, PNG hoặc WebP.');
    if(file.size>15000000)throw Error('Ảnh gốc tối đa 15 MB.');
    const bitmap=await createImageBitmap(file); const canvas=document.createElement('canvas');const scale=Math.min(1,900/Math.max(bitmap.width,bitmap.height));canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();const data=canvas.toDataURL('image/jpeg',.76);if(data.length>550000)throw Error('Ảnh sau nén quá lớn.');return data;
  }
  const FLEET_STATES=['Sẵn sàng','Bảo trì','Đang thuê'];
  const fleetBadge=status=>badge(status,{'Sẵn sàng':'s-done','Bảo trì':'s-cancel','Đang thuê':'s-rent'}[status]);
  let fleetFilter='';
  function goFleet(status=''){fleetFilter=status;go('fleet');}
  function viewFleet(){
    const my=newView();let rows=[],last='',busy=false;
    const cards=h('div',{class:'fleet-kpis'}),table=h('div',{class:'card table-wrap'}),count=h('span',{class:'muted'}),error=h('p',{class:'muted','aria-live':'polite'});
    const search=h('input',{type:'search',placeholder:'Tìm tên xe, biển số, hãng…','aria-label':'Tìm xe'});
    const status=h('select',{'aria-label':'Tình trạng xe'},h('option',{value:''},'Tất cả tình trạng'),FLEET_STATES.map(x=>h('option',{value:x},x)));status.value=fleetFilter;
    search.addEventListener('input',render);status.addEventListener('change',()=>{fleetFilter=status.value;render();});
    app.replaceChildren(h('div',{class:'section-head'},h('h2',{},'Tình trạng đội xe'),count,adminButton('Tải lại',load)),h('p',{class:'muted'},'Theo dõi xe thực tế tại cửa hàng. Xe sẵn sàng vẫn có thể đã được đặt trước theo lịch.'),cards,h('div',{class:'admin-tools'},search,status,state.user.role==='admin'?adminButton('Quản lý xe',()=>go('vehicles')):null),error,table);
    function render(){cards.replaceChildren(...['',...FLEET_STATES].map(x=>h('button',{class:'kpi',type:'button','aria-pressed':String(status.value===x),onclick:()=>{status.value=x;fleetFilter=x;render();}},h('span',{class:'lbl'},x||'Tổng số xe'),h('span',{class:'num'},x?rows.filter(v=>v.TrangThai===x).length:rows.length),x?fleetBadge(x):null)));
      const q=norm(search.value.trim()),shown=rows.filter(v=>(!status.value||v.TrangThai===status.value)&&norm(v.TenXe+' '+v.BienSo+' '+v.HangXe).includes(q));count.textContent=shown.length+'/'+rows.length+' xe';
      table.replaceChildren(shown.length?h('table',{class:'data'},h('thead',{},h('tr',{},['Tên xe','Biển số','Loại xe','Giá/ngày','Tình trạng','Phiếu đang thuê / lịch đặt'].map(x=>h('th',{},x)))),h('tbody',{},shown.map(v=>h('tr',{},h('td',{},h('strong',{},v.TenXe)),h('td',{},v.BienSo),h('td',{},v.TenLoai),h('td',{},fmtMoney(v.GiaThueNgay)),h('td',{},fleetBadge(v.TrangThai)),h('td',{},v.MaPDX?'#'+v.MaPDX+' · trả '+dmy(v.NgayTra):v.SoPhieuDat?v.SoPhieuDat+' phiếu đặt trước':'—'))))):h('div',{class:'empty'},'Không có xe phù hợp.'));
    }
    async function load(){if(my!==viewSeq||busy)return;busy=true;try{const data=await api('/api/fleet');if(my!==viewSeq)return;const key=JSON.stringify(data);if(key!==last){last=key;rows=data;render();}error.textContent='Cập nhật lúc '+new Date().toLocaleTimeString('vi-VN');}catch(e){error.textContent=e.message;}finally{busy=false;}}
    load();const timer=setInterval(()=>{if(my!==viewSeq)clearInterval(timer);else load();},3000);
  }
  function viewManage(kind){
    const my=newView(),c=adminConfigs[kind]; let rows=[],types=[];const statusFilter=h('select',{'aria-label':'Lọc tình trạng xe'},h('option',{value:''},'Tất cả tình trạng'),FLEET_STATES.map(x=>h('option',{value:x},x)));const search=h('input',{type:'search',placeholder:'Tìm kiếm…','aria-label':'Tìm kiếm quản trị'}),wrap=h('div',{class:'card table-wrap'}),count=h('span',{class:'muted'});
    app.replaceChildren(h('div',{class:'section-head'},h('h2',{},c.title),count,h('button',{class:'btn',style:'margin-left:auto',onclick:()=>edit(null)},icon('plus'),'Thêm mới')),h('div',{class:'admin-tools'},search,kind==='vehicles'?statusFilter:null,adminButton('Tải lại',load)),wrap);
    search.addEventListener('input',render);statusFilter.addEventListener('change',render);
    function render(){const shown=rows.filter(r=>(kind!=='vehicles'||!statusFilter.value||r.TrangThai===statusFilter.value)&&c.cols.some(([,k])=>norm(r[k]??'').includes(norm(search.value))));count.textContent=`${shown.length}/${rows.length} mục`;const cell=(r,k)=>k==='GiaThueNgay'?fmtMoney(r[k]):k==='TrangThai'&&kind==='vehicles'?fleetBadge(r[k]):k==='Active'?badge(r[k]==null?'Chưa có tài khoản':r[k]?'Hoạt động':'Đã khóa',r[k]?'s-done':'s-cancel'):k==='Role'?(ROLE_LABEL[r[k]]||'—'):k==='TenXe'?h('div',{class:'fleet-cell'},art(r),h('strong',{},r[k])):String(r[k]??'—');
      wrap.replaceChildren(shown.length?h('table',{class:'data'},h('thead',{},h('tr',{},c.cols.map(([l])=>h('th',{},l)),h('th',{},'Thao tác'))),h('tbody',{},shown.map(r=>h('tr',{},c.cols.map(([,k])=>h('td',{},cell(r,k))),h('td',{},h('div',{class:'row-actions'},adminButton('Sửa',()=>edit(r)),kind==='customers'?adminButton('Lịch sử',()=>history(r)):null,adminButton('Xóa',()=>remove(r),'danger'))))))):h('div',{class:'empty'},'Không có dữ liệu phù hợp.'));
    }
    async function load(){try{rows=await api('/api/admin/'+kind);if(kind==='vehicles')types=await api('/api/admin/types');if(my===viewSeq)render();}catch(e){wrap.replaceChildren(h('div',{class:'empty'},e.message));}}
    async function history(r){try{const orders=(await api('/api/orders')).filter(p=>p.MaKH===r.MaKH);await openModal(f=>h('div',{class:'modal-body'},h('h2',{},'Lịch sử · '+r.HoTen),orders.length?orders.map(p=>h('div',{class:'history-row'},h('strong',{},`#${p.MaPDX} · ${dmy(p.NgayNhan)}`),badge(p.TrangThai),fmtMoney(p.TongTien))):h('p',{},'Chưa có phiếu.'),closeBtn(f)));}catch(e){toast(e.message,'err');}}
    async function remove(r){if(!await confirmDialog({title:'Xóa mục này?',message:'Hệ thống không cho xóa dữ liệu đã được tham chiếu trong lịch sử.',ok:'Xóa',danger:true}))return;try{await api(`/api/admin/${kind}/${r[c.id]}`,{method:'DELETE'});toast('Đã xóa.');load();}catch(e){toast(e.message,'err');}}
    async function edit(r){const result=await openModal(f=>{const values={},pics={},pending=new Set();const error=h('div',{class:'error-box',hidden:true});const submit=h('button',{type:'submit',class:'btn'},'Lưu thay đổi');const fields=c.fields.map(([k,label,t])=>{let v=r?.[k]??({TrangThai:'Sẵn sàng',Active:1,NoiBat:0,Role:'staff',MaLoai:types[0]?.MaLoai}[k]??'');let el;
      const choices=t==='types'?types.map(x=>[x.MaLoai,x.TenLoai]):t==='active'?(k==='NoiBat'?[[1,'Có'],[0,'Không']]:[[1,'Hoạt động'],[0,'Khóa tài khoản']]):t==='roles'?[['staff','Nhân viên'],['admin','Quản trị viên']]:Array.isArray(t)?t.map(x=>[x,x]):null;
      if(choices){el=h('select',{value:String(v)},choices.map(([a,b])=>h('option',{value:String(a)},b)));}else if(t==='textarea'){el=h('textarea',{rows:'3',maxlength:1500,value:v});}else{el=h('input',{type:t||'text',value:v,required:!['Email','SoGPLX','DiaChi','MauSac','NhomXe'].includes(k)&&(k!=='Password'||!r?.Username),min:t==='number'?0:null,placeholder:k==='Password'&&r?.Username?'Bỏ trống để giữ mật khẩu':null});}values[k]=el;return h('label',{class:'field'},label,el);});
      const photos=kind==='vehicles'?h('div',{class:'photo-editor'},h('h3',{},'Ảnh xe (tối đa 3 ảnh)'),h('p',{class:'muted'},'Tải ảnh thật của đúng xe từ máy. Ảnh được nén và lưu trong CSDL.'),[1,2,3].map(i=>{const key='Anh'+i;pics[key]=r?.[key]||'';const preview=h('div',{class:'photo-preview'},pics[key]?h('img',{src:pics[key],alt:'Ảnh xe'}):'Chưa có ảnh');const input=h('input',{type:'file',accept:'image/jpeg,image/png,image/webp',onchange:async e=>{if(!e.target.files.length)return;pending.add(key);submit.disabled=true;try{pics[key]=await compressPhoto(e.target.files[0]);preview.replaceChildren(h('img',{src:pics[key],alt:'Ảnh xe'}));}catch(ex){error.hidden=false;error.textContent=ex.message;}finally{pending.delete(key);submit.disabled=pending.size>0;}}});return h('div',{class:'photo-row'},preview,h('div',{},h('label',{},'Ảnh '+i,input),adminButton('Bỏ ảnh',()=>{pics[key]='';input.value='';preview.textContent='Chưa có ảnh';})));})):null;
      return h('form',{class:'modal-body',onsubmit:async e=>{e.preventDefault();if(pending.size)return;submit.disabled=true;error.hidden=true;try{await api('/api/admin/'+kind+(r?'/'+r[c.id]:''),{method:r?'PUT':'POST',body:{...Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v.value])),...pics}});f(true);}catch(ex){error.hidden=false;error.textContent=ex.message;submit.disabled=false;}}},h('h2',{},(r?'Sửa · ':'Thêm · ')+c.title),h('div',{class:'form-grid'},fields),photos,error,h('div',{class:'modal-actions'},closeBtn(f,'Hủy'),submit));});if(result){toast('Đã lưu dữ liệu.');load();}}
    load();if(kind==='vehicles'){let busy=false;const timer=setInterval(async()=>{if(my!==viewSeq){clearInterval(timer);return;}if(modal.open||busy)return;busy=true;try{const data=await api('/api/admin/vehicles');if(my===viewSeq&&JSON.stringify(data)!==JSON.stringify(rows)){rows=data;render();}}catch{}finally{busy=false;}},3000);}
  }
  async function viewDashboard(){const my=newView();app.replaceChildren(h('div',{class:'section-head'},h('h2',{},'Tổng quan quản trị'),adminButton('Tải lại',viewDashboard)));try{const d=await api('/api/admin/dashboard');const pay=await api('/api/payment-stats');if(my!==viewSeq)return;const n=(list,key)=>list.find(x=>x.TrangThai===key)?.n||0;const total=d.orders.reduce((a,b)=>a+b.n,0),fleet=d.fleet.reduce((a,b)=>a+b.n,0),revenue=d.orders.find(x=>x.TrangThai==='Hoàn thành')?.total||0;
    const kpis=[['Chờ cọc',pay.pending,'adminorders'],['Chờ đối soát MoMo',pay.reported,'adminorders'],['Đã nhận cọc',pay.paid,'adminorders'],['Hội thoại hỗ trợ',pay.threads,'support'],['Đội xe',fleet,'vehicles'],['Xe sẵn sàng',n(d.fleet,'Sẵn sàng'),'fleet','Sẵn sàng'],['Xe bảo trì',n(d.fleet,'Bảo trì'),'fleet','Bảo trì'],['Xe đang thuê',n(d.fleet,'Đang thuê'),'fleet','Đang thuê'],['Phiếu chờ duyệt',n(d.orders,'Chờ duyệt'),'adminorders'],['Phiếu đã trả xe',n(d.orders,'Hoàn thành'),'adminorders'],['Khách hàng',d.customers,'customers'],['Nhân viên',d.staff,'employees'],['Giá trị phiếu hoàn thành',fmtMoney(revenue),'adminorders']];
    const bars=(title,rows,max,format)=>h('section',{class:'card dash-panel'},h('h3',{},title),rows.length?rows.map(([label,v])=>h('div',{class:'bar-row'},h('div',{class:'bar-label'},h('span',{},label),h('strong',{},format(v))),h('div',{class:'bar-track'},h('div',{class:'bar-fill',style:`width:${max?100*v/max:0}%` })))):h('p',{class:'muted'},'Chưa có dữ liệu.'));
    app.append(h('section',{class:'admin-banner'},h('span',{class:'eyebrow'},'VEHICLE RENTAL / QUẢN TRỊ'),h('h1',{},'Trung tâm điều hành'),h('p',{},`${total} phiếu đặt · Quản lý toàn bộ nghiệp vụ trên một hệ thống`)),h('div',{class:'dashboard-kpis'},kpis.map(([label,value,tab,status])=>h('button',{class:'kpi',onclick:()=>tab==='fleet'?goFleet(status):go(tab)},h('span',{class:'lbl'},label),h('span',{class:'num'},value)))),h('div',{class:'dash-grid'},bars('Trạng thái phiếu',ALL_STATUSES.map(s=>[orderStatusLabel(s),n(d.orders,s)]),total,String),bars('Tình trạng đội xe',['Sẵn sàng','Đang thuê','Bảo trì'].map(s=>[s,n(d.fleet,s)]),fleet,String),bars('Giá trị thuê hoàn thành theo tháng',d.revenue.map(x=>[x.month,x.total]),Math.max(0,...d.revenue.map(x=>x.total)),fmtMoney),bars('Lượt sử dụng khuyến mãi',d.promos.map(x=>[x.MaCode,x.n]),Math.max(0,...d.promos.map(x=>x.n)),String)),h('section',{class:'card dash-panel'},h('h3',{},'Nhật ký quản trị gần đây'),d.logs.length?d.logs.map(x=>h('div',{class:'history-row'},h('strong',{},x.Action+' #'+x.Target),h('span',{},x.Actor),h('span',{class:'muted'},fmtTime(x.At)))):h('p',{class:'muted'},'Chưa có thao tác quản trị.')),h('p',{class:'muted'},'Giá trị phiếu hoàn thành là tổng tiền theo đơn, không phải doanh thu đã xác nhận thanh toán.'));
    }catch(e){app.append(h('div',{class:'error-box'},e.message));}}
  async function viewSettings(){const my=newView();app.replaceChildren(h('h2',{},'Cài đặt hệ thống'));try{const r=await api('/api/admin/settings');if(my!==viewSeq)return;const minDays=h('input',{type:'number',min:1,max:30,required:true,value:r.MinDays}),cancel=h('select',{value:String(r.CancelApproved)},h('option',{value:'1'},'Cho phép'),h('option',{value:'0'},'Không cho phép'));const rate=h('input',{type:'number',min:0,max:100,step:.1,required:true,value:r.DepositRate*100}),pickup=h('input',{required:true,value:r.Pickup}),dropoff=h('input',{required:true,value:r.Dropoff});app.append(h('form',{class:'card dash-panel settings-form',onsubmit:async e=>{e.preventDefault();try{await api('/api/admin/settings',{method:'PUT',body:{DepositRate:Number(rate.value)/100,Pickup:pickup.value,Dropoff:dropoff.value,MinDays:Number(minDays.value),CancelApproved:Number(cancel.value)}});toast('Đã lưu cài đặt.');}catch(ex){toast(ex.message,'err');}}},h('label',{class:'field'},'Tiền cọc (%)',rate),h('label',{class:'field'},'Địa điểm nhận mặc định',pickup),h('label',{class:'field'},'Địa điểm trả mặc định',dropoff),h('label',{class:'field'},'Thời gian thuê tối thiểu (ngày)',minDays),h('label',{class:'field'},'Khách tự hủy phiếu đã duyệt',cancel),h('p',{class:'muted'},'Tiền cọc và thời gian tối thiểu áp dụng cho phiếu mới. Quy tắc hủy áp dụng khi thao tác. Không hủy sau giao xe.'),h('button',{type:'submit',class:'btn'},'Lưu cài đặt')));}catch(e){app.append(h('p',{},e.message));}}
  async function assignOrder(p){try{const employees=(await api('/api/admin/staff')).filter(x=>x.Active===1);await openModal(f=>{const sel=h('select',{value:String(p.MaNV||employees[0]?.MaNV||'')},employees.map(x=>h('option',{value:x.MaNV},x.HoTen)));return h('form',{class:'modal-body',onsubmit:async e=>{e.preventDefault();try{await api(`/api/admin/orders/${p.MaPDX}/assign`,{method:'PATCH',body:{MaNV:Number(sel.value)}});f(true);toast('Đã phân công.');go('adminorders');}catch(ex){toast(ex.message,'err');}}},h('h2',{},'Phân công phiếu #'+p.MaPDX),sel,h('div',{class:'modal-actions'},closeBtn(f),h('button',{type:'submit',class:'btn'},'Lưu')));});}catch(e){toast(e.message,'err');}}


  // Thanh toán, thông báo, hỗ trợ và tài khoản.
  function momoQr(p,allowReport,reportButton,alreadyReported=false){
    return h('div',{class:'qr-area'},
      h('a',{href:'/momo-qr.png',target:'_blank',rel:'noopener',class:'qr-link'},h('img',{src:'/momo-qr.png',alt:'Mã QR MoMo người nhận'})),
      h('strong',{},'MoMo · LÊ CÔNG HUY · ***067'),
      h('a',{href:'/momo-qr.webp',target:'_blank',rel:'noopener'},'Mở ảnh QR MoMo gốc'),
      h('a',{href:'/momo-qr.png',target:'_blank',rel:'noopener'},'Mở mã QR kích thước lớn'),
      h('a',{href:'/momo-qr.png',download:'MoMo-QR.png'},'Tải mã QR về điện thoại'),
      h('p',{class:'hint'},alreadyReported?'Chỉ xem lại mã QR để đối chiếu. Nếu đã chuyển tiền, không chuyển lại; hãy chờ nhân viên xác nhận.':`Kiểm tra tên người nhận và số tiền trước khi chuyển. Nội dung: VR3-${p.MaPDX}. Nếu đã chuyển tiền, không chuyển lại.`),
      allowReport?reportButton:null);
  }
  function paymentPanel(p,role,act){
    const r=p.Payment;if(!r||p.TrangThai==='Đã hủy')return null;
    const b=(label,a)=>h('button',{class:'btn small',type:'button',onclick:e=>act(p,'pay:'+a,e.currentTarget)},label);
    if(r.State==='paid')return h('section',{class:'payment-box paid-box'},h('div',{class:'paid-tick','aria-label':'Đã thanh toán'},icon('check')),h('div',{},h('strong',{},p.TienCoc?'Đã thanh toán tiền cọc':'Không cần thanh toán cọc'),h('p',{},fmtMoney(p.TienCoc)+' · '+(r.Method==='momo'?'MoMo QR':'Tiền mặt tại quầy')),r.PaidAt?h('small',{},'Xác nhận lúc '+fmtTime(r.PaidAt)):null,h('p',{},'Tiền thuê còn lại (chưa tính phụ phí) '+fmtMoney(p.TongTien-p.TienCoc))),h('button',{type:'button',class:'btn ghost small',onclick:()=>downloadInvoice(p.MaPDX)},'↓ Xuất hóa đơn cọc XLSX'));
    if(r.State==='reported')return h('section',{class:'payment-box paid-box reported-box'},h('div',{class:'paid-tick','aria-label':'Đã gửi xác nhận chuyển khoản'},icon('check')),h('div',{},h('strong',{},role==='customer'?'Đã báo chuyển khoản thành công':'Khách đã báo chuyển khoản'),h('p',{},fmtMoney(p.TienCoc)+' · MoMo QR'),h('small',{},'Mã giao dịch: '+r.Ref),h('p',{class:'pending-copy'},'Chờ nhân viên xác nhận đã nhận tiền.')),h('details',{class:'qr-review'},h('summary',{},'Xem lại mã QR MoMo'),momoQr(p,false,null,true)),role!=='customer'?h('div',{class:'payment-actions'},b('Xác nhận đã nhận cọc','confirm'),b('Chưa nhận được tiền','reject')):null);
    return h('section',{class:'payment-box'},h('div',{class:'payment-heading'},h('strong',{},r.Method==='momo'?'MoMo QR':'Thanh toán tại quầy'),badge('Chờ cọc','s-wait')),h('p',{},'Số tiền cần cọc: '+fmtMoney(p.TienCoc)),r.Method==='momo'?(role==='customer'?momoQr(p,true,b('Tôi đã thanh toán','report')):h('details',{class:'qr-review'},h('summary',{},'Xem mã QR MoMo'),momoQr(p,false,null),h('p',{class:'hint'},'Chờ khách báo mã giao dịch để đối soát.'))):null,role==='customer'&&r.Method==='cash'?h('p',{class:'muted'},'Vui lòng thanh toán tại quầy. Nhân viên sẽ xác nhận.'):null,role!=='customer'&&r.Method==='cash'?h('div',{class:'payment-actions'},b('Xác nhận đã nhận cọc','confirm')):null);
  }
  let noticeSeen=null,noticeBusy=false,noticeUser=null;
  setInterval(async()=>{if(!state.user||noticeBusy)return;noticeBusy=true;const u=state.user;try{const n=await api('/api/notices');if(state.user!==u)return;const max=n[0]?.Id||0;const key=u.role+':'+u.id;if(noticeUser!==key){noticeUser=key;noticeSeen=null;}if(noticeSeen!==null)n.filter(x=>x.Id>noticeSeen).reverse().forEach(x=>toast(x.Body));noticeSeen=max;}catch{}finally{noticeBusy=false;}},4000);
  async function viewNotices(){const my=newView();const list=h('div',{class:'card dash-panel'});app.replaceChildren(h('div',{class:'section-head'},h('h2',{},'Thông báo'),adminButton('Tải lại',viewNotices)),list);async function refresh(){try{const n=await api('/api/notices');if(my!==viewSeq)return;list.replaceChildren(...(n.length?n.map(x=>h('div',{class:'history-row'},h('strong',{},x.Body),h('small',{class:'muted'},fmtTime(x.At)))):[h('p',{},'Chưa có thông báo.')]));}catch(e){list.textContent=e.message;}}refresh();const timer=setInterval(()=>{if(my!==viewSeq)clearInterval(timer);else refresh();},4000);}
  function viewAccount(){newView();const fields={};const field=(key,label)=>{const input=h('input',{type:'password',required:true,minlength:6,maxlength:128,autocomplete:key==='oldPassword'?'current-password':'new-password'});fields[key]=input;return h('label',{class:'field'},label,input);};const err=h('p',{class:'error-box',hidden:true});const submit=h('button',{class:'btn',type:'submit'},'Lưu mật khẩu mới');app.replaceChildren(h('h2',{},'Tài khoản'),h('section',{class:'card dash-panel settings-form'},h('h3',{},state.user.name),h('p',{class:'muted'},ROLE_LABEL[state.user.role]),h('form',{class:'account-form',onsubmit:async e=>{e.preventDefault();submit.disabled=true;err.hidden=true;try{await api('/api/password',{method:'POST',body:Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value]))});toast('Đổi mật khẩu thành công. Hãy đăng nhập lại.');await logout();}catch(ex){err.hidden=false;err.textContent=ex.message;submit.disabled=false;}}},field('oldPassword','Mật khẩu hiện tại'),field('newPassword','Mật khẩu mới'),field('confirmPassword','Nhập lại mật khẩu mới'),err,submit)),recoverySettings());}
  function viewSupport(){const my=newView(),customerRole=state.user.role==='customer';let selected=null,last='';const threads=h('div',{class:'chat-threads'}),messages=h('div',{class:'chat-messages','aria-live':'polite'}),input=h('textarea',{placeholder:'Nhập tin nhắn hỗ trợ hoặc khiếu nại...',maxlength:1000,required:true,rows:2}),send=h('button',{type:'submit',class:'btn'},'Gửi');const form=h('form',{class:'chat-form',onsubmit:async e=>{e.preventDefault();send.disabled=true;try{await api('/api/chat',{method:'POST',body:{message:input.value,MaKH:selected}});input.value='';await refresh();}catch(ex){toast(ex.message,'err');}finally{send.disabled=false;}}},input,send);form.hidden=!customerRole;app.replaceChildren(h('div',{class:'section-head'},h('h2',{},'Tin nhắn hỗ trợ & khiếu nại')),h('div',{class:'chat-layout'},customerRole?null:h('aside',{class:'card dash-panel'},h('h3',{},'Hội thoại khách hàng'),threads),h('section',{class:'card chat-panel'},h('div',{class:'chat-top'},h('strong',{},'✉ Vehicle Rental · Hỗ trợ'),h('p',{},'Nhân viên trả lời trực tiếp · Lưu lịch sử tin nhắn')),messages,customerRole?h('div',{class:'chat-quick'},['Tư vấn giá thuê','Hỏi thanh toán MoMo','Hỗ trợ đổi lịch','Gửi khiếu nại'].map(x=>h('button',{type:'button',class:'btn ghost small',onclick:()=>{input.value=x+': ';input.focus();}},x))):null,form)));async function refresh(){try{if(!customerRole){const ts=await api('/api/chat');if(my!==viewSeq)return;threads.replaceChildren(...(ts.length?ts.map(x=>h('button',{class:'btn '+(selected===x.MaKH?'':'ghost'),onclick:()=>{selected=x.MaKH;last='';form.hidden=false;refresh();}},x.HoTen+' · #'+x.MaKH)):[h('p',{},'Chưa có hội thoại.')]));if(!selected){messages.textContent='Chọn một khách hàng để trả lời.';return;}}const id=selected;const data=await api('/api/chat'+(customerRole?'':'?MaKH='+id));if(my!==viewSeq||id!==selected)return;const key=JSON.stringify(data);if(last===key)return;last=key;messages.replaceChildren(...(data.length?data.map(x=>h('div',{class:'chat-bubble '+((x.Sender==='customer')===customerRole?'mine':'')},h('small',{},(x.Sender==='customer'?'Khách hàng':'Nhân viên')+' · '+fmtTime(x.At)),h('p',{},x.Body))):[h('p',{class:'muted'},'Xin chào! Bạn cần hỗ trợ thuê xe, đặt cọc hay khiếu nại?')]));messages.scrollTop=messages.scrollHeight;}catch(e){messages.textContent=e.message;}}refresh();const timer=setInterval(()=>{if(my!==viewSeq)clearInterval(timer);else refresh();},4000);}
  function homeExtras(){return h('div',{class:'home-extras'},h('section',{class:'card dash-panel'},h('span',{class:'eyebrow'},'AN TÂM CHO MỖI CHUYẾN ĐI'),h('h2',{},'Tại sao nên thuê xe với Vehicle Rental?'),h('div',{class:'benefits'},[['▣','Đặt xe linh hoạt','Chọn ngày, kiểm tra xe trống và xem giá trước khi đặt.'],['✓','Thanh toán minh bạch','Đặt cọc qua MoMo QR hoặc tiền mặt tại quầy.'],['★','Hỗ trợ tận tâm','Theo dõi đơn thuê và nhắn tin với nhân viên.']].map(([i,t,d])=>h('div',{class:'benefit'},h('span',{},i),h('div',{},h('strong',{},t),h('p',{},d)))))),h('section',{class:'card dash-panel'},h('h2',{},'Các câu hỏi thường gặp'),[['Thuê xe cần giấy tờ gì?','Liên hệ nhân viên để biết yêu cầu giấy tờ theo loại xe.'],['Đặt cọc như thế nào?','Chọn MoMo QR hoặc tiền mặt tại quầy. Nhân viên xác nhận sau đối soát.'],['Làm sao nhận hóa đơn?','Mở Đơn của tôi và tải phiếu xác nhận cọc XLSX sau khi được xác nhận.'],['Làm sao đổi mật khẩu?','Mở Tài khoản và nhập mật khẩu hiện tại cùng mật khẩu mới.']].map(([q,a])=>h('details',{class:'faq'},h('summary',{},q),h('p',{},a)))));}

  // Nội dung công khai và quản trị website (mục 01–05).
  const CMS_LABELS={menu:'Menu chính',banner:'Banner trang chủ',about:'Giới thiệu',service:'Dịch vụ',news:'Tin tức',team:'Thành viên'};
  const CMS_TARGETS={home:'Trang chủ',about:'Giới thiệu',catalog:'Danh mục xe',services:'Dịch vụ',news:'Tin tức',search:'Đặt xe',support:'Hỗ trợ'};
  let siteContent=[], pendingRental=null;
  const byKind=kind=>siteContent.filter(x=>x.Kind===kind);
  const publicTabs=()=>byKind('menu').length?byKind('menu').map(x=>[x.Target,x.Title]):[['home','Trang chủ']];
  function updateNavigation(){
    const role=state.user?.role;
    const base=role==='customer'||!role?publicTabs():[];
    const tabs=[...base,...(role?TABS[role]:[])];
    const seen=new Set();navEl.replaceChildren(...tabs.filter(([id])=>!seen.has(id)&&seen.add(id)).map(([id,label])=>h('button',{type:'button','aria-current':id===state.tab?'page':null,onclick:()=>id==='support'&&!state.user?go('login'):go(id)},label)));
  }
  async function getSite(){siteContent=await api('/api/public/content',{auth:false});updateNavigation();}
  function bookFromPublic(filters={}){
    if(!state.user){pendingRental=filters;go('login');return;}
    if(state.user.role!=='customer'){toast('Hãy đăng nhập tài khoản khách hàng để đặt xe.','err');return;}
    applyRental(filters);go('search');
  }
  function applyRental(f){if(f.from)customer.from=f.from;if(f.to)customer.to=f.to;if(f.type)customer.chip=f.type;if(f.place){customer.nhan=customer.tra=f.place;customer.pins={nhan:null,tra:null};customer.placeChosen=true;}if(f.max!==undefined)customer.max=f.max;if(f.q!==undefined)customer.q=f.q;}
  function publicAction(target){if(target==='search')bookFromPublic();else if(target==='support'&&!state.user)go('login');else go(target||'catalog');}
  function siteHeading(kicker,title,sub){return h('header',{class:'site-heading'},h('span',{class:'site-kicker'},kicker),h('h1',{},title),sub?h('p',{},sub):null);}
  const defaultPhotoModels={'/photos/bundled-toyota-vios.jpg':'Toyota Vios','/photos/bundled-kia-morning.jpg':'Kia Morning','/photos/bundled-hyundai-grand-i10.jpg':'Hyundai Grand i10'};
  function bannerVisual(item,vehicles){
    const model=defaultPhotoModels[item?.Image];
    if(model || !item?.Image){
      const name = model==='Toyota Vios' || !model ? 'Lamborghini Aventador' : model;
      const shot = catalogPhoto({TenXe:name})?.shot;
      if(shot) return h('div',{class:'slide-visual fleet-banner'},
        h('img',{src:shot.path,alt:name}),
        h('a',{href:shot.source,target:'_blank',rel:'noopener noreferrer'},name,' · ',shot.credit,' · ',shot.license));
    }
    return h('div',{class:'slide-visual scene-visual'},h('img',{src:item.Image,alt:item.Title}));
  }
  const articleVisuals={
    '5 lưu ý khi đặt xe trực tuyến':['news','calendar','LỊCH THUÊ'],
    'Hướng dẫn đặt xe trên Vehicle Rental':['news','search','TÌM & ĐẶT XE'],
    'Thanh toán cọc và nhận xe':['news','check','NHẬN XE'],
    'Thuê ô tô tự lái':['service','car','Ô TÔ TỰ LÁI'],
    'Thuê xe máy':['service','car','XE MÁY'],
    'Thuê xe nhiều ngày':['service','calendar','THUÊ DÀI NGÀY'],
    'Tư vấn xe có tài xế / đưa đón':['service','check','TƯ VẤN']
  };
  function articleVisual(item,kind){
    const preset=articleVisuals[item.Title];
    if(preset&&preset[0]===kind&&(!item.Image||defaultPhotoModels[item.Image])){
      if(kind==='service'&&item.Title==='Thuê xe máy')return h('div',{class:'article-vehicle'},art({TenXe:'Honda Vision'}));
      if(kind==='service'&&item.Title==='Thuê ô tô tự lái')return h('div',{class:'article-vehicle'},art({TenXe:'Toyota Vios'}));
      const pict=preset[1]==='check'?'✓':preset[1]==='car'?'VR':null;
      return h('div',{class:'editorial-visual editorial-'+preset[1]},h('div',{class:'editorial-symbol','aria-hidden':'true'},pict||icon(preset[1])),h('strong',{},preset[2]));
    }
    return item.Image?h('img',{src:item.Image,alt:item.Title,loading:'lazy'}):h('div',{class:'article-placeholder'},kind==='news'?'VR · CẨM NANG':'VR · DỊCH VỤ');
  }
  function articleCard(item,kind){return h('article',{class:'site-article card'},articleVisual(item,kind),h('div',{class:'article-content'},h('span',{class:'site-kicker'},item.Category||CMS_LABELS[kind]),h('h3',{},item.Title),h('p',{},item.Body),h('button',{class:'btn ghost small',type:'button',onclick:()=>openModal(f=>h('div',{class:'modal-body site-article-detail'},h('span',{class:'site-kicker'},item.Category),h('h2',{},item.Title),articleVisual(item,kind),h('p',{},item.Body),h('div',{class:'modal-actions'},closeBtn(f),item.Target?h('button',{class:'btn',onclick:()=>{f(true);publicAction(item.Target);}},'Xem dịch vụ'):null)))},'Xem chi tiết')));}
  function teamSection(){return h('section',{class:'site-section'},siteHeading('NHÓM 03','Đội ngũ phát triển','Công nghệ phần mềm · Vehicle Rental'),h('div',{class:'team-grid'},byKind('team').map(x=>h('article',{class:'card team-card'},x.Image?h('img',{src:x.Image,alt:'Avatar minh họa '+x.Title}):h('span',{class:'avatar'},x.Title.slice(0,1)),h('h3',{},x.Title),h('span',{class:'muted'},'MSSV: '+x.Category),h('small',{},x.Body)))));}
  function sectionIntro(kicker,title,subtitle){return h('div',{class:'editorial-heading'},h('span',{class:'site-kicker'},kicker),h('h2',{},title),subtitle?h('p',{},subtitle):null);}
  function rentalCTA(){return h('section',{class:'rental-cta'},h('div',{},h('span',{class:'site-kicker'},'BẮT ĐẦU HÀNH TRÌNH'),h('h2',{},'Chọn xe phù hợp. Đi theo cách của bạn.'),h('p',{},'Kiểm tra lịch thuê, giá và ưu đãi trước khi đặt xe.')),h('button',{class:'btn',type:'button',onclick:()=>go('catalog')},'Khám phá đội xe ↗'));}
  function serviceTiles(rows){return h('div',{class:'service-tiles'},rows.map((x,i)=>h('article',{class:'service-tile tile-'+i%3},articleVisual(x,'service'),h('div',{class:'service-tile-copy'},h('span',{class:'site-kicker'},x.Category||'DỊCH VỤ'),h('h3',{},x.Title),h('p',{},x.Body),h('button',{class:'btn ghost small',type:'button',onclick:()=>openModal(f=>h('div',{class:'modal-body site-article-detail'},h('h2',{},x.Title),articleVisual(x,'service'),h('p',{},x.Body),h('div',{class:'modal-actions'},closeBtn(f),x.Target?h('button',{class:'btn',onclick:()=>{f(true);publicAction(x.Target);}},'Tiếp tục'):null)))},'Xem chi tiết ↗')))));}
  function aboutPage(rows){
    const first=rows[0],remaining=rows.slice(1),defaultImage=first?.Image&&defaultPhotoModels[first.Image];
    const main=first?h('article',{class:'about-feature '+(!first.Image?'about-no-photo':'')},first.Image?h('div',{class:'about-feature-photo'},h('img',{src:defaultImage?'/design/about-journey.webp':first.Image,alt:defaultImage?'Ảnh minh họa hành trình đô thị':first.Title})):null,h('div',{class:'about-feature-copy'},h('span',{class:'site-kicker'},first.Category||'GIỚI THIỆU CHUNG'),h('h2',{},first.Title),h('p',{},first.Body),h('button',{class:'btn',type:'button',onclick:()=>go('catalog')},'Xem xe cho thuê ↗'))):h('p',{class:'empty'},'Chưa có nội dung giới thiệu.');
    const values=h('section',{class:'editorial-section'},sectionIntro('ĐỊNH HƯỚNG PHÁT TRIỂN','Tại sao chọn Vehicle Rental?'),h('div',{class:'about-values'},remaining.map((x,i)=>h('article',{class:'about-value'},x.Image?h('img',{src:x.Image,alt:x.Title}):null,h('span',{class:'value-index'},String(i+1).padStart(2,'0')),h('span',{class:'site-kicker'},x.Category),h('h3',{},x.Title),h('p',{},x.Body))),h('article',{class:'about-value value-accent'},h('span',{class:'value-index'},'VR'),h('span',{class:'site-kicker'},'GIÁ TRỊ CỐT LÕI'),h('h3',{},'Linh hoạt. Tiện lợi. Minh bạch.'),h('p',{},'Chủ động lựa chọn xe và thời gian thuê; theo dõi giá, tiền cọc và từng bước xử lý phiếu.'))));
    return h('div',{class:'about-editorial'},h('section',{class:'about-masthead'},h('span',{class:'site-kicker'},'VEHICLE RENTAL · VR3'),h('h1',{},'Về chúng tôi'),h('p',{},'Giải pháp đặt xe trực tuyến · Dự án học phần Công nghệ phần mềm')),main,values,h('section',{class:'editorial-section services-showcase'},sectionIntro('GIẢI PHÁP DI CHUYỂN','Dịch vụ của Vehicle Rental','Lựa chọn phù hợp cho từng nhu cầu thuê xe.'),serviceTiles(byKind('service'))),h('section',{class:'editorial-section'},sectionIntro('TRẢI NGHIỆM THUÊ XE','Ưu điểm của hệ thống'),h('div',{class:'about-advantages'},[['01','Chọn xe linh hoạt','Tìm theo ngày, hãng xe, loại xe và mức giá.'],['02','Giá thuê minh bạch','Xem chi tiết tổng tiền và khoản cọc trước khi đặt.'],['03','Theo dõi thuận tiện','Kiểm tra trạng thái phiếu, giao nhận và tin nhắn hỗ trợ.']].map(([n,t,d])=>h('article',{},h('span',{},n),h('h3',{},t),h('p',{},d))))),teamSection(),rentalCTA());
  }
  async function viewArticles(kind){
    const my=newView();app.replaceChildren(h('p',{},'Đang tải nội dung…'));
    try{await getSite();if(my!==viewSeq)return;const rows=byKind(kind);
      if(kind==='about'){app.replaceChildren(aboutPage(rows));return;}
      const titles={service:['DỊCH VỤ','Giải pháp thuê xe','Tìm dịch vụ phù hợp với hành trình của bạn.'],news:['CẨM NANG','Tin tức & kinh nghiệm','Thông tin hướng dẫn thuê xe và sử dụng hệ thống.']};
      const list=h('div',{class:kind==='service'?'service-list':'site-article-grid'});
      const category=h('select',{'aria-label':'Lọc chuyên mục'},h('option',{value:''},'Tất cả chuyên mục'),[...new Set(rows.map(x=>x.Category).filter(Boolean))].map(x=>h('option',{value:x},x)));
      function render(){const filtered=rows.filter(x=>!category.value||x.Category===category.value);list.replaceChildren(...(filtered.length?(kind==='service'?[serviceTiles(filtered)]:filtered.map(x=>articleCard(x,kind))):[h('p',{class:'empty'},'Chưa có nội dung.')]));}
      category.addEventListener('change',render);app.replaceChildren(h('div',{class:'editorial-page'},kind==='service'?h('section',{class:'about-masthead service-masthead'},h('span',{class:'site-kicker'},titles[kind][0]),h('h1',{},titles[kind][1]),h('p',{},titles[kind][2])):siteHeading(...titles[kind]),h('div',{class:'site-filter'},category),list,kind==='service'?rentalCTA():null));render();
    }catch(e){if(my===viewSeq)app.textContent=e.message;}
  }
  function publicCar(v,from,to,place){const canBook=v.TrangThai==='Sẵn sàng';return h('article',{class:'vcard public-car'},h('div',{class:'vart'},art(v),h('span',{class:'tag'},v.TenLoai)),h('div',{class:'vbody'},h('h3',{},v.TenXe),h('p',{class:'vmeta'},[v.HangXe,v.MauSac,v.NhomXe].filter(Boolean).join(' · ')),fleetBadge(v.TrangThai),h('div',{class:'vprice'},h('strong',{},fmtMoney(v.GiaThueNgay)),h('small',{},'/ ngày')),h('div',{class:'vactions'},h('button',{class:'btn ghost small',onclick:()=>openModal(f=>h('div',{class:'modal-body'},h('div',{class:'detail-art'},art(v)),h('h2',{},v.TenXe),h('p',{},[v.HangXe,v.TenLoai,v.MauSac,v.NhomXe].filter(Boolean).join(' · ')),h('p',{},v.MoTa||'Thông tin chi tiết liên hệ nhân viên.'),h('p',{},fmtMoney(v.GiaThueNgay)+' / ngày'),h('div',{class:'modal-actions'},closeBtn(f),canBook?h('button',{class:'btn',onclick:()=>{f(true);bookFromPublic({from,to,place,type:String(v.MaLoai),q:v.TenXe});}},'Chọn lịch thuê'):null)))},'Chi tiết'),h('button',{class:'btn small',disabled:!canBook,onclick:()=>bookFromPublic({from,to,place,type:String(v.MaLoai),q:v.TenXe})},canBook?'Đặt xe':'Chưa sẵn sàng'))));}
  async function viewHome(){const my=newView();app.replaceChildren(h('p',{},'Đang tải trang chủ…'));try{const [,types,promos,vehicles]=await Promise.all([getSite(),api('/api/public/types',{auth:false}),api('/api/public/promos',{auth:false}),api('/api/public/catalog',{auth:false})]);if(my!==viewSeq)return;
    const slides=byKind('banner');let active=0;const slider=h('div',{class:'site-slide'}),dots=h('div',{class:'slide-dots'});function draw(){const b=slides[active];slider.replaceChildren(bannerVisual(b,vehicles),h('div',{class:'slide-copy'},h('span',{class:'site-kicker'},b?.Category||'VEHICLE RENTAL'),h('h1',{},b?.Title||'Thuê xe trực tuyến'),h('p',{},b?.Body||'Chọn xe phù hợp cho chuyến đi.'),h('button',{class:'btn site-light',onclick:()=>publicAction(b?.Target||'catalog')},'Khám phá ngay',h('span',{'aria-hidden':'true'},' ↗'))));dots.replaceChildren(...slides.map((x,i)=>h('button',{type:'button','aria-label':'Banner '+(i+1),'aria-pressed':String(i===active),onclick:()=>{active=i;draw();}})));}draw();
    const from=h('input',{type:'date',min:todayISO(),value:todayISO(),required:true}),to=h('input',{type:'date',min:todayISO(),value:addDays(todayISO(),2),required:true}),place=h('input',{value:'Đà Nẵng',maxlength:120,required:true}),type=h('select',{},h('option',{value:'all'},'Tất cả loại xe'),types.map(x=>h('option',{value:x.MaLoai},x.TenLoai)));from.addEventListener('change',()=>{to.min=from.value;if(to.value<from.value)to.value=addDays(from.value,1);});
    const form=h('form',{class:'card hero-booking',onsubmit:e=>{e.preventDefault();if(to.value<from.value){toast('Ngày trả phải sau ngày nhận.','err');return;}if(!state.user){catalogDefaults={from:from.value,to:to.value,type:type.value,place:place.value};go('catalog');}else bookFromPublic({from:from.value,to:to.value,type:type.value,place:place.value,q:''});}},h('h2',{},'Tìm xe cho thuê'),h('label',{class:'field'},'Địa điểm nhận xe',place),h('div',{class:'hero-dates'},h('label',{class:'field'},'Ngày nhận',from),h('label',{class:'field'},'Ngày trả',to)),h('label',{class:'field'},'Loại xe',type),h('button',{class:'btn accent block',type:'submit'},icon('search'),'Tìm xe ngay'),h('small',{},'Giá minh bạch · Đặt xe theo lịch'));
    const featured=h('div',{class:'home-car-grid'});let current=vehicles;function updateFeatured(){const chosen=current.filter(v=>v.NoiBat&&v.TrangThai==='Sẵn sàng');featured.replaceChildren(...(chosen.length?chosen.slice(0,6).map(v=>publicCar(v)):[h('p',{class:'muted'},'Chưa có xe nổi bật đang sẵn sàng.')]));}updateFeatured();const brands=h('div',{class:'brand-strip'},[...new Set(vehicles.map(v=>v.HangXe).filter(Boolean))].map(x=>h('span',{},x)));
    const banner=h('section',{class:'site-hero'},slider,dots);const bookingPanel=h('section',{class:'booking-band'},form);const discount=h('div',{class:'offer-panel'},h('span',{class:'site-kicker'},'ƯU ĐÃI HIỆN HÀNH'),h('h2',{},'Tiết kiệm hơn cho chuyến đi'),promos.length?promos.map(p=>h('div',{class:'offer-code'},h('strong',{},p.MaCode),h('span',{},'−'+p.PhanTram+'%'))):h('p',{},'Chưa có chương trình đang hiệu lực.'),h('button',{class:'btn site-light',onclick:()=>go('catalog')},'Xem xe'));
    app.replaceChildren(banner,bookingPanel,h('section',{class:'site-section brand-section'},h('span',{class:'site-kicker'},'CÁC THƯƠNG HIỆU TRONG DANH MỤC'),brands),h('section',{class:'site-section'},h('div',{class:'site-section-title'},h('div',{},h('span',{class:'site-kicker'},'LỰA CHỌN ĐÁNG CHÚ Ý'),h('h2',{},'Xe nổi bật & ưu đãi')),h('button',{class:'btn ghost',onclick:()=>go('catalog')},'Xem tất cả xe')),h('div',{class:'featured-layout'},discount,featured)),h('section',{class:'site-section service-section'},h('div',{class:'site-section-title'},h('div',{},h('span',{class:'site-kicker'},'GIẢI PHÁP DI CHUYỂN'),h('h2',{},'Dịch vụ cho thuê xe')),h('button',{class:'btn ghost',onclick:()=>go('services')},'Tất cả dịch vụ')),h('div',{class:'site-article-grid'},byKind('service').slice(0,3).map(x=>articleCard(x,'service')))),h('section',{class:'site-section news-section'},h('div',{class:'site-section-title'},h('div',{},h('span',{class:'site-kicker'},'GÓC KINH NGHIỆM'),h('h2',{},'Tin tức & cẩm nang')),h('button',{class:'btn ghost',onclick:()=>go('news')},'Xem tin tức')),h('div',{class:'site-article-grid'},byKind('news').slice(0,3).map(x=>articleCard(x,'news')))),homeExtras());
    let busy=false;const timer=setInterval(async()=>{if(my!==viewSeq){clearInterval(timer);return;}if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&!banner.matches(':hover')&&!banner.contains(document.activeElement)&&slides.length>1){active=(active+1)%slides.length;draw();}if(busy)return;busy=true;try{const next=await api('/api/public/catalog',{auth:false});if(my===viewSeq&&JSON.stringify(next)!==JSON.stringify(current)){current=next;updateFeatured();}}catch{}finally{busy=false;}},5000);
  }catch(e){if(my===viewSeq)app.textContent=e.message;}}
  let catalogDefaults={};
  async function viewCatalog(){const my=newView(),defaults=catalogDefaults;catalogDefaults={};let rows=[],busy=false;const q=h('input',{type:'search',placeholder:'Tên xe, hãng, biển số…','aria-label':'Tìm xe'}),type=h('select',{'aria-label':'Loại xe'},h('option',{value:'all'},'Tất cả loại xe')),brand=h('select',{'aria-label':'Hãng xe'}),color=h('select',{'aria-label':'Màu sắc'}),group=h('select',{'aria-label':'Nhóm xe'}),max=h('input',{type:'number',min:0,placeholder:'Giá tối đa/ngày','aria-label':'Giá tối đa'}),from=h('input',{type:'date',value:defaults.from||'',min:todayISO(),'aria-label':'Ngày nhận'}),to=h('input',{type:'date',value:defaults.to||'',min:todayISO(),'aria-label':'Ngày trả'}),count=h('p',{class:'muted'}),list=h('div',{class:'catalog-grid'});function options(el,field,label){const old=el.value;el.replaceChildren(h('option',{value:''},label),[...new Set(rows.map(v=>v[field]).filter(Boolean))].sort().map(x=>h('option',{value:x},x)));if([...el.options].some(x=>x.value===old))el.value=old;}function render(){const result=rows.filter(v=>(type.value==='all'||String(v.MaLoai)===type.value)&&(!brand.value||brand.value===v.HangXe)&&(!color.value||color.value===v.MauSac)&&(!group.value||group.value===v.NhomXe)&&(!max.value||v.GiaThueNgay<=Number(max.value))&&norm(v.TenXe+' '+v.HangXe+' '+v.BienSo).includes(norm(q.value)));count.textContent=result.length+' xe · '+(from.value&&to.value?'Theo lịch đã chọn':'Tình trạng hiện tại');list.replaceChildren(...(result.length?result.map(v=>publicCar(v,from.value,to.value,defaults.place)):[h('p',{class:'empty'},'Không có xe phù hợp.')]));}async function load(){if(busy||my!==viewSeq)return;busy=true;try{const params=new URLSearchParams();if(from.value&&to.value){params.set('NgayNhan',from.value);params.set('NgayTra',to.value);}const next=await api('/api/public/catalog?'+params,{auth:false});if(my!==viewSeq)return;if(JSON.stringify(rows)!==JSON.stringify(next)||!list.children.length){rows=next;options(brand,'HangXe','Tất cả hãng');options(color,'MauSac','Tất cả màu sắc');options(group,'NhomXe','Tất cả nhóm xe');render();}}catch(e){count.textContent=e.message;}finally{busy=false;}}const apply=h('form',{class:'card catalog-filters',onsubmit:e=>{e.preventDefault();if(Boolean(from.value)!==Boolean(to.value)||from.value&&to.value<from.value){toast('Nhập đủ ngày nhận và trả hợp lệ.','err');return;}load();}},q,type,brand,color,group,max,h('label',{class:'field'},'Ngày nhận',from),h('label',{class:'field'},'Ngày trả',to),h('button',{class:'btn',type:'submit'},'Kiểm tra xe trống'));[q,type,brand,color,group,max].forEach(el=>el.addEventListener('input',render));app.replaceChildren(siteHeading('ĐỘI XE VEHICLE RENTAL','Tìm xe phù hợp','Xem danh mục, giá thuê và trạng thái. Kiểm tra theo ngày trước khi đặt.'),apply,count,list);try{const types=await api('/api/public/types',{auth:false});if(my!==viewSeq)return;type.append(...types.map(x=>h('option',{value:x.MaLoai},x.TenLoai)));type.value=defaults.type||'all';await load();}catch(e){count.textContent=e.message;}const timer=setInterval(()=>{if(my!==viewSeq)clearInterval(timer);else load();},4000);}
  function viewContentAdmin(){const my=newView();let rows=[];const kind=h('select',{'aria-label':'Loại nội dung'},Object.entries(CMS_LABELS).map(([k,v])=>h('option',{value:k},v))),table=h('div',{class:'card table-wrap'});kind.addEventListener('change',render);app.replaceChildren(h('div',{class:'section-head'},h('h2',{},'Quản trị nội dung website'),h('a',{class:'btn ghost',href:'/',target:'_blank',rel:'noopener'},'Xem website ↗'),h('button',{class:'btn',onclick:()=>edit(null)},'Thêm nội dung')),h('p',{class:'muted'},'Thêm, sửa, xóa, sắp xếp và ẩn/hiện nội dung. Nội dung công khai cập nhật khi tải lại trang.'),h('div',{class:'admin-tools'},kind,adminButton('Tải lại',load)),table);async function load(){try{rows=await api('/api/admin/content');if(my===viewSeq)render();}catch(e){table.textContent=e.message;}}function render(){const shown=rows.filter(x=>x.Kind===kind.value);table.replaceChildren(h('table',{class:'data'},h('thead',{},h('tr',{},['Ảnh','Tiêu đề','Chuyên mục','Thứ tự','Hiển thị','Thao tác'].map(x=>h('th',{},x)))),h('tbody',{},shown.map(x=>h('tr',{},h('td',{},x.Image?h('img',{class:'cms-thumb',src:x.Image,alt:x.Title}):'—'),h('td',{},x.Title),h('td',{},x.Category||'—'),h('td',{},x.Position),h('td',{},x.Published?'Công khai':'Ẩn'),h('td',{},h('div',{class:'row-actions'},adminButton('Sửa',()=>edit(x)),adminButton('Xóa',async()=>{if(!await confirmDialog({title:'Xóa nội dung?',message:x.Title,ok:'Xóa',danger:true}))return;try{await api('/api/admin/content/'+x.Id,{method:'DELETE'});toast('Đã xóa.');load();}catch(e){toast(e.message,'err');}},'danger'))))))));}async function edit(r){const selected=kind.value;const ok=await openModal(f=>{const fields={},field=(key,label,el)=>{fields[key]=el;return h('label',{class:'field'},label,el);};let image=r?.Image||'',uploading=false;const preview=h('div',{class:'photo-preview'},image?h('img',{src:image,alt:'Ảnh nội dung'}):'Chưa có ảnh');const err=h('p',{class:'error-box',hidden:true});const submit=h('button',{class:'btn',type:'submit'},'Lưu nội dung');const file=h('input',{type:'file',accept:'image/jpeg,image/png,image/webp',onchange:async e=>{if(!e.target.files.length)return;uploading=true;submit.disabled=true;try{image=await compressPhoto(e.target.files[0]);preview.replaceChildren(h('img',{src:image,alt:'Ảnh nội dung'}));}catch(ex){err.hidden=false;err.textContent=ex.message;}finally{uploading=false;submit.disabled=false;}}});return h('form',{class:'modal-body',onsubmit:async e=>{e.preventDefault();if(uploading)return;submit.disabled=true;try{await api('/api/admin/content'+(r?'/'+r.Id:''),{method:r?'PUT':'POST',body:{Kind:selected,Image:image,...Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value]))}});f(true);}catch(ex){err.hidden=false;err.textContent=ex.message;submit.disabled=false;}}},h('h2',{},(r?'Sửa':'Thêm')+' · '+CMS_LABELS[selected]),field('Title','Tiêu đề',h('input',{value:r?.Title||'',required:true,maxlength:150})),field('Category',selected==='team'?'Mã sinh viên':'Chuyên mục / dòng giới thiệu',h('input',{value:r?.Category||'',maxlength:100})),field('Body','Nội dung',h('textarea',{value:r?.Body||'',rows:6,maxlength:12000})),field('Target','Trang liên kết',h('select',{value:r?.Target||(selected==='menu'?'home':'')},h('option',{value:''},'Không liên kết'),Object.entries(CMS_TARGETS).map(([k,v])=>h('option',{value:k},v)))),field('Position','Thứ tự hiển thị',h('input',{type:'number',min:0,max:99999,required:true,value:r?.Position??0})),field('Published','Trạng thái',h('select',{value:String(r?.Published??1)},h('option',{value:'1'},'Công khai'),h('option',{value:'0'},'Ẩn'))),h('div',{class:'photo-editor'},h('strong',{},'Hình ảnh nội dung'),preview,file,adminButton('Bỏ ảnh',()=>{image='';file.value='';preview.textContent='Chưa có ảnh';})),err,h('div',{class:'modal-actions'},closeBtn(f,'Hủy'),submit));});if(ok){toast('Đã lưu nội dung.');await load();}}load();}

  // 7. Khởi động
  // ====================================================================
  (async () => {
    try {
      state.user = await api('/api/me', { auth: false });
    } catch {
      state.user = null;
    }
    try{await getSite();}catch{}
    renderShell();
  })();
})();
