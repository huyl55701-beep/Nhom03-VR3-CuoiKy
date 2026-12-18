'use strict';
/**
 * Kiểm thử đội xe 120 chiếc, tiền cọc, lịch bận, khuyến mãi đang chạy,
 * nâng cấp CSDL cũ và các lớp bảo vệ của máy chủ tĩnh. Chạy bằng: npm run test:offline
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { openDb, service } = require('../src/service');
const { buildServer } = require('../server');

const TODAY = '2026-12-10';
const input = { MaXeList: [1], NgayNhan: '2026-12-10', NgayTra: '2026-12-12', DiaDiemNhan: 'Đà Nẵng', DiaDiemTra: 'Đà Nẵng' };

/** Hàng từ node:sqlite có prototype null; chuyển thành object thường để so sánh sâu. */
const plain = (rows) => rows.map((r) => ({ ...r }));

/** Chạy một ca kiểm thử với CSDL trong bộ nhớ và đồng hồ cố định. */
function withService(id, name, fn, opts) {
  test(`${id} - ${name}`, (t) => {
    const db = openDb();
    t.after(() => db.close());
    return fn(service(db, () => TODAY, opts), db);
  });
}

// ---- Đội xe mở rộng ----
withService('V01', 'CSDL mới có 120 xe: 12 xe máy, 108 ô tô gồm 25 siêu xe', (s, db) => {
  const count = (sql) => db.prepare(sql).get().n;
  assert.equal(count('SELECT COUNT(*) n FROM XE'), 120);
  for (const [loai, n] of [[1, 12], [2, 20], [3, 13], [4, 25], [5, 3], [6, 47]]) assert.equal(count(`SELECT COUNT(*) n FROM XE WHERE MaLoai=${loai}`), n);
  assert.equal(count('SELECT COUNT(DISTINCT BienSo) n FROM XE'), 120);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 5);
});

withService('V02', 'US01 tìm xe còn trống trả về cả xe gốc lẫn xe mới, bỏ xe bảo trì', (s) => {
  const ids = s.available(input).map((x) => x.MaXe);
  assert.equal(ids.length, 118); // 120 xe trừ 2 xe bảo trì (MaXe 4 và 22)
  assert.ok(ids.includes(1) && ids.includes(30));
  assert.ok(!ids.includes(4) && !ids.includes(22));
});

withService('V03', 'US01 lọc loại xe 7 chỗ và giá tối đa trên đội xe mở rộng', (s) => {
  const rows = s.available({ ...input, MaLoai: 3, max: 900000 });
  assert.deepEqual(rows.map((x) => x.MaXe), [24, 25, 30]); // Xpander, Ertiga, Avanza (Innova 1.000.000 đ vượt mức giá)
  assert.ok(rows.every((x) => x.SoCho === 7 && x.GiaThueNgay <= 900000));
});

// ---- Tiền cọc ----
withService('V04', 'Tiền cọc mặc định 30% tổng tiền sau giảm giá', (s) => {
  const q = s.quote({ ...input, MaXeList: [1, 3], MaCode: 'GIAM10' }, 1);
  assert.equal(q.TongTien, 2070000);
  assert.equal(q.TienCoc, 621000);
  assert.equal(q.GiamGia, 230000);
  assert.equal(q.SoNgay, 2);
  assert.equal(q.MaCode, 'GIAM10');
});

withService('V05', 'Đặt xe lưu đúng tiền cọc vào phiếu', (s, db) => {
  const p = s.create(input, 1);
  assert.equal(p.TienCoc, 90000);
  assert.equal(db.prepare('SELECT TienCoc FROM PHIEU_DAT_XE WHERE MaPDX=?').get(p.MaPDX).TienCoc, 90000);
});

withService('V06', 'Đặt tỷ lệ cọc 0 thì không thu cọc', (s) => {
  assert.equal(s.quote(input, 1).TienCoc, 0);
}, { depositRate: 0 });

withService('V07', 'Tỷ lệ cọc tùy chỉnh 50%', (s) => {
  assert.equal(s.quote(input, 1).TienCoc, 150000);
}, { depositRate: 0.5 });

// ---- Lịch bận, khuyến mãi đang chạy, thông tin phiếu ----
withService('V08', 'US02 lịch bận chỉ gồm phiếu còn hiệu lực và từ hôm nay trở đi', (s) => {
  assert.deepEqual(s.schedule(1), []);
  const p = s.create(input, 1);
  assert.deepEqual(plain(s.schedule(1)), [{ NgayNhan: '2026-12-10', NgayTra: '2026-12-12' }]);
  s.transition(p.MaPDX, 'customer', 1, 'cancel');
  assert.deepEqual(s.schedule(1), []);
  s.create({ ...input, NgayNhan: '2026-12-01', NgayTra: '2026-12-05' }, 2); // đã qua, không hiện
  assert.deepEqual(s.schedule(1), []);
});

withService('V09', 'Khuyến mãi đang chạy: bỏ mã hết hạn, chưa bắt đầu hoặc đã ngừng', (s) => {
  const codes = (list) => list.map((p) => p.MaCode);
  assert.deepEqual(codes(s.promosActive()), ['TET2027', 'GIAM10', 'CHAOBAN5']); // sắp theo % giảm giảm dần
  s.promoSave(null, { MaCode: 'SAPDEN', PhanTram: 30, NgayBatDau: '2026-12-20', NgayKetThuc: '2026-12-31', TrangThai: 1 });
  s.promoSave(null, { MaCode: 'TAMDUNG', PhanTram: 25, NgayBatDau: '2026-12-01', NgayKetThuc: '2026-12-31', TrangThai: 0 });
  assert.ok(!codes(s.promosActive()).includes('SAPDEN'));
  assert.ok(!codes(s.promosActive()).includes('TAMDUNG'));
  assert.ok(!codes(s.promosActive()).includes('HETHAN'));
});

withService('V10', 'TET2027 chỉ có hiệu lực từ 01/12/2026', (s, db) => {
  const before = service(db, () => '2026-11-30');
  assert.ok(!before.promosActive().some((p) => p.MaCode === 'TET2027'));
  assert.throws(() => before.quote({ ...input, MaCode: 'TET2027' }, 1), /khuyến mãi không hợp lệ/);
  assert.equal(s.quote({ ...input, MaCode: 'TET2027' }, 1).PhanTram, 15);
  assert.throws(() => s.quote({ ...input, MaCode: 'SAI' }, 1), /khuyến mãi không hợp lệ/);
});

withService('V11', 'US07/US09 danh sách phiếu có SĐT khách và loại xe để hiển thị', (s) => {
  const p = s.create({ ...input, MaXeList: [1, 24] }, 1);
  const [row] = s.orders('staff', 1, { MaPDX: String(p.MaPDX) });
  assert.equal(row.SDT, '0900000001');
  assert.equal(row.HoTen, 'Nguyễn Văn An');
  assert.deepEqual(row.chiTiet.map((c) => c.MaLoai), [1, 3]);
});

// ---- Nâng cấp CSDL tạo bởi bản cũ ----
test('V12 - Nâng cấp CSDL bản 1.1 (5 xe, đã có phiếu): thêm xe mới, giữ nguyên phiếu', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vr3-migrate-'));
  const file = path.join(dir, 'old.sqlite');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  // Dựng CSDL "cũ": schema + seed gốc, user_version = 0, có một phiếu đặt.
  const root = path.join(__dirname, '..', 'database');
  const old = new DatabaseSync(file);
  old.exec('PRAGMA foreign_keys=ON;');
  old.exec(fs.readFileSync(path.join(root, 'schema.sql'), 'utf8'));
  old.exec(fs.readFileSync(path.join(root, 'seed.sql'), 'utf8'));
  old.exec(
    "INSERT INTO PHIEU_DAT_XE(MaKH,NgayDat,NgayNhan,NgayTra,DiaDiemNhan,DiaDiemTra,TienCoc,TongTien,TrangThai) VALUES (1,'2026-12-09T03:00:00.000Z','2026-12-20','2026-12-22','A','B',0,300000,'Chờ duyệt');" +
    'INSERT INTO CHI_TIET_DAT_XE VALUES (1,1,150000,2,300000);'
  );
  assert.equal(old.prepare('SELECT COUNT(*) n FROM XE').get().n, 5);
  assert.equal(old.prepare('PRAGMA user_version').get().user_version, 0);
  old.close();

  const db = openDb(file);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM XE').get().n, 120);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM PHIEU_DAT_XE').get().n, 1);
  assert.equal(db.prepare('SELECT TongTien FROM PHIEU_DAT_XE WHERE MaPDX=1').get().TongTien, 300000);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 5);
  db.close();

  const again = openDb(file); // mở lần hai không nạp lại, không lỗi
  assert.equal(again.prepare('SELECT COUNT(*) n FROM XE').get().n, 120);
  assert.equal(again.prepare('SELECT COUNT(*) n FROM KHUYEN_MAI').get().n, 4);
  again.close();
});

// ---- Máy chủ HTTP ----
async function withServer(t, fn) {
  const db = openDb();
  const server = buildServer(db);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(async () => {
    await new Promise((r) => server.close(r));
    db.close();
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const login = async (username) => {
    const res = await fetch(`${base}/api/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: 'demo123' }),
    });
    return res.headers.get('set-cookie').split(';')[0];
  };
  return fn({ base, login });
}

test('V13 - /api/promos/active chỉ dành cho khách hàng', async (t) => {
  await withServer(t, async ({ base, login }) => {
    assert.equal((await fetch(`${base}/api/promos/active`)).status, 401);
    const staff = await login('staff');
    assert.equal((await fetch(`${base}/api/promos/active`, { headers: { Cookie: staff } })).status, 403);
    const an = await login('an');
    const res = await fetch(`${base}/api/promos/active`, { headers: { Cookie: an } });
    assert.equal(res.status, 200);
    const codes = (await res.json()).map((p) => p.MaCode);
    assert.ok(codes.includes('GIAM10') && !codes.includes('HETHAN'));
  });
});

test('V14 - GET /api/vehicles/:id kèm lịch bận LichBan; xe không có trả 404', async (t) => {
  await withServer(t, async ({ base, login }) => {
    const an = await login('an');
    const get = (p) => fetch(`${base}${p}`, { headers: { Cookie: an } });
    const ok = await get('/api/vehicles/24');
    assert.equal(ok.status, 200);
    const body = await ok.json();
    assert.equal(body.TenXe, 'Mitsubishi Xpander');
    assert.ok(Array.isArray(body.LichBan));
    assert.equal((await get('/api/vehicles/999')).status, 404);
  });
});

test('V15 - Máy chủ tĩnh: có header bảo mật, chặn path traversal và file ngoài danh sách', async (t) => {
  await withServer(t, async ({ base }) => {
    const home = await fetch(`${base}/`);
    assert.equal(home.status, 200);
    assert.match(home.headers.get('content-type'), /text\/html/);
    assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(home.headers.get('x-frame-options'), 'DENY');
    assert.match(home.headers.get('content-security-policy'), /script-src 'self'/);

    for (const file of ['/style.css', '/app.js', '/art.js', '/favicon.svg']) {
      assert.equal((await fetch(`${base}${file}`)).status, 200, file);
    }
    // Dùng http.request để gửi nguyên đường dẫn thô (fetch sẽ chuẩn hóa "..").
    const http = require('node:http');
    const raw = (p) =>
      new Promise((resolve, reject) => {
        http.get({ host: '127.0.0.1', port: new URL(base).port, path: p }, (res) => {
          res.resume();
          res.on('end', () => resolve(res.statusCode));
        }).on('error', reject);
      });
    assert.equal(await raw('/../server.js'), 404);
    assert.equal(await raw('/..%2fserver.js'), 404);
    assert.equal(await raw('/%2e%2e/package.json'), 404);
    assert.equal(await raw('/%00.html'), 404);
    assert.equal(await raw('/missing.js'), 404);
  });
});

test('V16 - Phiếu đặt qua API trả về tiền cọc và số ngày', async (t) => {
  await withServer(t, async ({ base, login }) => {
    const an = await login('an');
    const res = await fetch(`${base}/api/orders`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: an },
      body: JSON.stringify({ ...input, MaXeList: [30, 12], NgayNhan: '2027-01-05', NgayTra: '2027-01-08', MaCode: 'giam10' }),
    });
    assert.equal(res.status, 201);
    const p = await res.json();
    assert.equal(p.SoNgay, 3);
    assert.equal(p.TamTinh, (800000 + 210000) * 3);
    assert.equal(p.TongTien, Math.round((800000 + 210000) * 3 * 0.9));
    assert.equal(p.TienCoc, Math.round(p.TongTien * 0.3));
  });
});
