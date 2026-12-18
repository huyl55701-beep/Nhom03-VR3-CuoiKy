'use strict';
/**
 * Máy chủ HTTP của VR3: phục vụ giao diện tĩnh, đăng nhập bằng phiên (cookie), phân quyền và REST API.
 * Chỉ dùng module có sẵn của Node.js, không cần cài thư viện để chạy.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { openDb, service, fail } = require('./src/service');

const PUBLIC_DIR = path.join(__dirname, 'public');
const SESSION_MS = 8 * 3600 * 1000;
const MAX_BODY = 1800000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data: https://tile.openstreetmap.org " + [...new Set(Object.values(require('./public/photo-catalog')).flatMap(r=>[r,...(r.alternates||[]),...(r.studio?[r.studio,...(r.studio.alternates||[])]:[])].map(x=>new URL(x.url).origin)))].join(' ') + "; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'",
};

/** Đọc và kiểm tra thân yêu cầu JSON (tối đa 64 KB). */
async function readJson(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) fail('Yêu cầu JSON.', 415);
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) fail('Dữ liệu quá lớn.', 413);
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    fail('JSON không hợp lệ.');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail('Dữ liệu không hợp lệ.');
  return body;
}

/** Phục vụ file trong thư mục public, chặn đường dẫn thoát khỏi thư mục (path traversal). */
function serveStatic(req, res, pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
  } catch {
    rel = '';
  }
  const file = path.join(PUBLIC_DIR, rel);
  const inside = file.startsWith(PUBLIC_DIR + path.sep);
  const type = MIME[path.extname(file).toLowerCase()];
  if (!['GET', 'HEAD'].includes(req.method) || !inside || !type || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8', ...SECURITY_HEADERS });
    return res.end(JSON.stringify({ error: 'Không tìm thấy.' }));
  }
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache', ...SECURITY_HEADERS });
  return res.end(req.method === 'HEAD' ? undefined : fs.readFileSync(file));
}

function buildServer(db, options = {}) {
  const s = service(db, undefined, options);
  const a = require('./src/admin').adminService(db);
  const records=require('./src/records').records(db);
  const sessions = new Map();
  const cms=require('./src/content').content(db);
  const c = require('./src/commerce').commerce(db);
  const revoke = username => {for(const [key,v] of sessions)if(v.username===username)sessions.delete(key);};

  return http.createServer(async (req, res) => {
    const json = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
      res.end(JSON.stringify(data));
    };

    try {
      const url = new URL(req.url, 'http://localhost');
      const p = url.pathname;
      const m = req.method;
      const q = Object.fromEntries(url.searchParams);

      if (!p.startsWith('/api/')) return serveStatic(req, res, p);

      // --- Phiên đăng nhập ---
      const auth = req.headers.authorization;
      const token = auth !== undefined ? auth.match(/^Bearer ([a-f0-9]{64})$/)?.[1] : req.headers.cookie?.match(/(?:^|;\s*)vr3=([a-f0-9]+)/)?.[1];
      let user = sessions.get(token);
      if (user && user.expires < Date.now()) {
        sessions.delete(token);
        user = null;
      }
      const body = ['POST', 'PUT', 'PATCH'].includes(m) ? await readJson(req) : {};

      if (p === '/api/register' && m === 'POST') {
        return json(201, a.registerCustomer(body));
      }
      if (p === '/api/password/reset' && m === 'POST') {const r=a.resetPassword(body);revoke(r.username);return json(200,{ok:true});}
      if (p === '/api/login' && m === 'POST') {
        const account = a.authenticate(body.username, body.password);
        if (!account) fail('Sai tài khoản hoặc mật khẩu.', 401);
        if (token && (!body.tabSession || auth !== undefined)) sessions.delete(token);
        const newToken = crypto.randomBytes(32).toString('hex');
        const identity = account;
        sessions.set(newToken, { ...identity, expires: Date.now() + SESSION_MS });
        if(body.tabSession===true) return json(200,{...identity,sessionToken:newToken});
        res.setHeader('Set-Cookie', `vr3=${newToken}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}`);
        return json(200, identity);
      }
      if (p === '/api/logout' && m === 'POST') {
        sessions.delete(token);
        if(auth===undefined) res.setHeader('Set-Cookie', 'vr3=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
        return json(200, { ok: true });
      }
      if (user) { const current = a.identity(user.username); user = current && current.id===user.id && current.role===user.role ? {...user,...current} : null; }
      if(p==='/api/public/content'&&m==='GET')return json(200,cms.list(true));
      if(p==='/api/public/types'&&m==='GET')return json(200,s.types());
      if(p==='/api/public/promos'&&m==='GET')return json(200,s.promosActive());
      if(p==='/api/public/catalog'&&m==='GET')return json(200,(q.NgayNhan||q.NgayTra)?s.available(q):a.vehicles());
      if (!user) fail('Vui lòng đăng nhập.', 401);
      const role = (...allowed) => {
        if (!allowed.includes(user.role)) fail('Không có quyền thực hiện.', 403);
      };

      // --- Tài khoản ---
      if (p === '/api/me' && m === 'GET') return json(200, { role: user.role, id: user.id, name: user.name, username: user.username });

      if(p==='/api/password/recovery'&&m==='POST')return json(200,{recoveryCode:a.issueRecovery(user.username,body.password)});
      if(p==='/api/password'&&m==='POST'){const r=a.changePassword(user.username,body);for(const [key,v] of sessions)if(v.username===user.username)sessions.delete(key);return json(200,r);}
      if(p==='/api/notices'&&m==='GET')return json(200,c.notices(user));
      if(p==='/api/chat'){if(m==='GET')return json(200,c.chat(user,q));if(m==='POST')return json(201,c.send(user,body));}
      if(p==='/api/fleet'&&m==='GET'){role('staff','admin');return json(200,a.fleet());}
      if(p==='/api/payment-stats'&&m==='GET'){role('staff','admin');return json(200,c.stats());}
      const paperwork=p.match(/^\/api\/orders\/(\d+)\/(records|sign|contract\.pdf|inspection\.pdf)$/);
      if(paperwork){
        role('customer','staff','admin');
        const id=Number(paperwork[1]),task=paperwork[2];
        const load=()=>{
          c.order(id,user);
          const order=s.orders(user.role,user.id,{MaPDX:id})[0];
          if(!['Đã duyệt','Đang thuê','Hoàn thành'].includes(order.TrangThai))fail('Phiếu chưa duyệt hoặc đã hủy.',409);
          return order;
        };
        if(m==='POST'&&task==='sign')return json(200,records.sign(load,user,body));
        const record=records.read(load());
        if(m==='GET'&&task==='records')return json(200,record);
        if(m==='GET'&&task.endsWith('.pdf')){
          const inspection=task==='inspection.pdf';
          if(inspection&&!Object.keys(record.reports).length)fail('Chưa có biên bản.',409);
          const data=await require('./src/print').generate(record,inspection,c.payment(id)?.State==='paid');
          res.writeHead(200,{'Content-Type':'application/pdf','Cache-Control':'no-store',
            'Content-Disposition':'attachment; filename="'+(inspection?'Bien-ban-':'Hop-dong-')+id+'.pdf"',...SECURITY_HEADERS});
          return res.end(Buffer.from(data));
        }
        fail('Phương thức không hợp lệ.',405);
      }
      const paymentRoute=p.match(/^\/api\/orders\/(\d+)\/(payment|invoice)$/);
      if(paymentRoute){const id=+paymentRoute[1];const order=c.order(id,user);
        if(paymentRoute[2]==='payment'&&m==='POST')return json(200,c.change(id,user,body));
        if(paymentRoute[2]==='invoice'&&m==='GET'){const payment=c.payment(id);if(!payment||payment.State!=='paid')fail('Chưa xác nhận cọc.',409);const full=s.orders(user.role,user.id,{MaPDX:id})[0];const data=require('./src/xlsx').invoice(full,payment);res.writeHead(200,{'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Content-Disposition':`attachment; filename="VR3-${id}.xlsx"`,'Cache-Control':'no-store',...SECURITY_HEADERS});return res.end(data);}}
      // --- Khách hàng: US01, US02 ---
      if (p === '/api/types' && m === 'GET') {
        role('customer');
        return json(200, s.types());
      }
      if (p === '/api/vehicles' && m === 'GET') {
        role('customer');
        return json(200, s.available(q));
      }
      let match = p.match(/^\/api\/vehicles\/(\d+)$/);
      if (match && m === 'GET') {
        role('customer');
        const vehicle = s.vehicle(+match[1]);
        if (!vehicle) fail('Không tìm thấy xe.', 404);
        return json(200, { ...vehicle, LichBan: s.schedule(vehicle.MaXe) });
      }

      // --- Khách hàng: US03 - US06 ---
      if (p === '/api/quote' && m === 'POST') {
        role('customer');
        return json(200, s.quote(body, user.id));
      }
      if (p === '/api/orders' && m === 'POST') {
        role('customer');
        return json(201, s.create(body, user.id));
      }
      if (p === '/api/promos/active' && m === 'GET') {
        role('customer');
        return json(200, s.promosActive());
      }

      // --- Khách hàng (US07) và nhân viên (US09): danh sách phiếu ---
      if (p === '/api/orders' && m === 'GET') {
        role('customer', 'staff', 'admin');
        return json(200, s.orders(user.role, user.id, q).map(p=>({...p,Payment:c.payment(p.MaPDX)})));
      }
      // --- US08, US10, US11: đổi trạng thái phiếu ---
      match = p.match(/^\/api\/orders\/(\d+)\/status$/);
      if (match && m === 'PATCH') {
        role('customer', 'staff', 'admin');
        c.order(+match[1],user); c.guard(+match[1],body.action);
        const result=s.transition(+match[1], user.role, user.id, body.action, body.reason, body.report, user.name+" ("+user.username+")");
        c.orderNotice(result,body.action);
        if(user.role==='admin') a.log(user.username,'Trạng thái phiếu: '+body.action,match[1]);
        return json(200,result);
      }

      if(p==='/api/settings/public' && m==='GET') return json(200,a.settings());
      if(p.startsWith('/api/admin/')) {
        role('admin');
        const contentRoute=p.match(/^\/api\/admin\/content(?:\/(\d+))?$/);
        if(contentRoute){const id=contentRoute[1]?Number(contentRoute[1]):null;if(m==='GET'&&!id)return json(200,cms.list());if(m==='POST'&&!id||m==='PUT'&&id){const result=cms.save(id,body);a.log(user.username,'Lưu nội dung web',result.Id);return json(id?200:201,result);}if(m==='DELETE'&&id){const result=cms.remove(id);a.log(user.username,'Xóa nội dung web',id);return json(200,result);}}
        if(p==='/api/admin/dashboard'&&m==='GET')return json(200,a.dashboard());
        if(p==='/api/admin/settings'){if(m==='GET')return json(200,a.settings());if(m==='PUT')return json(200,a.settingsSave(body,user.username));}
        const assign=p.match(/^\/api\/admin\/orders\/(\d+)\/assign$/);
        if(assign&&m==='PATCH')return json(200,a.assign(+assign[1],body,user.username));
        const r=p.match(/^\/api\/admin\/(vehicles|types|customers|staff)(?:\/(\d+))?$/);
        if(r){const kind=r[1],id=r[2]?+r[2]:null;
          if(m==='GET'&&!id)return json(200,kind==='vehicles'?a.vehicles():kind==='types'?s.types():a.people(kind));
          if((m==='POST'&&!id)||(m==='PUT'&&id))return json(id?200:201,kind==='vehicles'?a.vehicleSave(id,body,user.username):kind==='types'?a.typeSave(id,body,user.username):a.personSave(kind,id,body,user.username));
          if(m==='DELETE'&&id)return json(200,kind==='vehicles'?a.vehicleDelete(id,user.username):kind==='types'?a.typeDelete(id,user.username):a.personDelete(kind,id,user.username));
        }
      }
      // --- Quản trị: US12 ---
      if (p === '/api/promos') {
        role('admin');
        if (m === 'GET') return json(200, s.promos());
        if (m === 'POST') { const r=s.promoSave(null,body);a.log(user.username,'Thêm khuyến mãi',r.MaKM);return json(201,r); }
      }
      match = p.match(/^\/api\/promos\/(\d+)$/);
      if (match) {
        role('admin');
        if (m === 'PUT') {const r=s.promoSave(+match[1],body);a.log(user.username,'Sửa khuyến mãi',r.MaKM);return json(200,r);}
        if (m === 'DELETE') {const r=s.promoDelete(+match[1]);a.log(user.username,'Xóa/ngừng khuyến mãi',match[1]);return json(200,r);}
      }

      return json(404, { error: 'Không tìm thấy.' });
    } catch (err) {
      if (!err.status) console.error(err);
      if (!res.headersSent) json(err.status || 500, { error: err.status ? err.message : 'Lỗi máy chủ.' });
    }
  });
}

if (require.main === module) {
  const file = process.env.VR3_DB || path.join(__dirname, 'data', 'vehicle-rental.sqlite');
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const rate = process.env.VR3_DEPOSIT_RATE;
  const depositRate = rate === undefined || rate === '' ? undefined : Number(rate);
  const db = openDb(file);
  const port = Number(process.env.PORT || 3000);
  buildServer(db, { depositRate }).listen(port, '127.0.0.1', () => console.log(`VR3 — http://localhost:${port}`));
}

module.exports = { buildServer };
