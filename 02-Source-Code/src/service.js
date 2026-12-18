'use strict';
/**
 * Tầng nghiệp vụ VR3 - Đặt hàng (US01 - US12) trên SQLite (node:sqlite, có sẵn trong Node >= 22.13).
 * Mọi truy vấn đều dùng tham số hóa; các thao tác ghi nhiều bảng chạy trong giao dịch.
 */
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');

const ACTIVE_STATUSES = ['Chờ duyệt', 'Đã duyệt', 'Đang thuê'];
const DAY_MS = 86400000;
const DEFAULT_DEPOSIT_RATE = 0.3;
const SCHEMA_VERSION = 5;

const ACTIVE_SQL = ACTIVE_STATUSES.map((s) => `'${s}'`).join(',');
const VEHICLE_SQL = "SELECT x.*, l.TenLoai, l.SoCho, COALESCE(m.MoTa,'') MoTa, COALESCE(m.Anh1,'') Anh1, COALESCE(m.Anh2,'') Anh2, COALESCE(m.Anh3,'') Anh3 FROM XE x JOIN LOAI_XE l USING(MaLoai) LEFT JOIN XE_MEDIA m USING(MaXe)";

/** Ném lỗi nghiệp vụ kèm mã HTTP. */
function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}

/** Kiểm tra chuỗi 'YYYY-MM-DD' có thật (không nhận 2026-02-30) và trả về mili-giây UTC. */
function date(s) {
  const valid =
    typeof s === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s;
  if (!valid) fail('Ngày không hợp lệ.');
  return Date.parse(s);
}

/** Số ngày thuê = ngày trả - ngày nhận, tối thiểu 1; ngày trả không được trước ngày nhận. */
function range(from, to) {
  const start = date(from);
  const end = date(to);
  if (end < start) fail('Ngày trả phải lớn hơn hoặc bằng ngày nhận.');
  return Math.max(1, (end - start) / DAY_MS);
}

/** Chuỗi bắt buộc, cắt khoảng trắng, giới hạn độ dài. */
function text(s, max = 255) {
  if (typeof s !== 'string' || !s.trim() || s.trim().length > max) fail('Thông tin bắt buộc không hợp lệ.');
  return s.trim();
}

/** Ngày hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD. */
function today() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
}

const isBlank = (v) => v === '' || v === null || v === undefined;

/**
 * Mở (hoặc tạo) CSDL SQLite, nạp schema và dữ liệu mẫu.
 *  - CSDL mới: seed.sql (dữ liệu gốc) rồi mở rộng lên 30 và 120 xe qua hai tập lệnh.
 *  - CSDL cũ tạo bởi bản 1.1.x: chỉ bổ sung xe/khuyến mãi mới, không động vào phiếu đã có.
 */
function openDb(file = ':memory:') {
  const db = new DatabaseSync(file);
  const sql = (name) => fs.readFileSync(path.join(__dirname, '../database', name), 'utf8');
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
  db.exec(sql('schema.sql'));

  const steps = [];
  if (!db.prepare('SELECT 1 FROM KHACH_HANG LIMIT 1').get()) steps.push('seed.sql');
  const previousVersion = db.prepare('PRAGMA user_version').get().user_version;
  if (previousVersion < 2) steps.push('seed-doi-xe-mo-rong.sql');
  if (previousVersion < 3) steps.push('migrate-bien-so-v4.sql');
  if (previousVersion < 4) steps.push('migrate-bien-so-catalog2.sql');

  if (steps.length) {
    db.exec('BEGIN IMMEDIATE');
    try {
      for (const name of steps) db.exec(sql(name));
      db.exec('PRAGMA user_version=4');
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
  // Nâng cấp tại chỗ. Phiếu tạo trước khi có bản đồ vẫn dùng địa chỉ cũ.
  const columns = new Set(db.prepare('PRAGMA table_info(PHIEU_DAT_XE)').all().map(c => c.name));
  for (const col of ['ViDoNhan', 'KinhDoNhan', 'ViDoTra', 'KinhDoTra']) {
    if (!columns.has(col)) db.exec('ALTER TABLE PHIEU_DAT_XE ADD COLUMN ' + col + ' REAL');
  }
  require('./admin').initAdmin(db);
  // Các cột màu, nhóm, nổi bật do initAdmin tạo. Chỉ bổ sung một lần.
  if (previousVersion < SCHEMA_VERSION) {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(sql('seed-120-xe.sql'));
      db.exec(`PRAGMA user_version=${SCHEMA_VERSION}`);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  require('./commerce').init(db);
  require('./content').init(db);
  require('./records').init(db);
  return db;
}

/**
 * @param db     đối tượng DatabaseSync từ openDb()
 * @param clock  hàm trả về ngày hôm nay 'YYYY-MM-DD' (đổi được khi kiểm thử)
 * @param opts   { depositRate } tỷ lệ tiền cọc trên tổng tiền (mặc định 30%; 0 = không thu cọc)
 */
function service(db, clock = today, opts = {}) {
  const depositRate = () => opts.depositRate ?? get('SELECT DepositRate FROM CAI_DAT WHERE Id=1')?.DepositRate ?? DEFAULT_DEPOSIT_RATE;
  const all = (s, ...a) => db.prepare(s).all(...a);
  const get = (s, ...a) => db.prepare(s).get(...a);
  const run = (s, ...a) => db.prepare(s).run(...a);

  const tx = (fn) => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  };

  const vehicle = (id) => get(`${VEHICLE_SQL} WHERE MaXe=?`, id);

  /** Xe có phiếu đang hiệu lực giao với [from, to] không (kể cả trùng ngày biên). */
  const overlap = (id, from, to) =>
    get(
      `SELECT p.MaPDX FROM PHIEU_DAT_XE p JOIN CHI_TIET_DAT_XE c USING(MaPDX)
       WHERE c.MaXe=? AND p.TrangThai IN (${ACTIVE_SQL}) AND p.NgayNhan<=? AND p.NgayTra>=?`,
      id, to, from
    );

  /** US01 - xe còn trống: không bảo trì, không trùng lịch, đúng loại và khoảng giá. */
  function available(q) {
    range(q.NgayNhan, q.NgayTra);
    const min = isBlank(q.min) ? 0 : Number(q.min);
    const max = isBlank(q.max) ? Number.MAX_SAFE_INTEGER : Number(q.max);
    if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < min) fail('Khoảng giá không hợp lệ.');
    return all(`${VEHICLE_SQL} ORDER BY x.MaXe`).filter(
      (x) =>
        x.TrangThai === 'Sẵn sàng' &&
        (!q.MaLoai || x.MaLoai === Number(q.MaLoai)) &&
        x.GiaThueNgay >= min &&
        x.GiaThueNgay <= max &&
        !overlap(x.MaXe, q.NgayNhan, q.NgayTra)
    );
  }

  /** US02 - các khoảng ngày xe đã bận từ hôm nay trở đi (không lộ thông tin khách). */
  function schedule(id) {
    return all(
      `SELECT p.NgayNhan, p.NgayTra FROM PHIEU_DAT_XE p JOIN CHI_TIET_DAT_XE c USING(MaPDX)
       WHERE c.MaXe=? AND p.TrangThai IN (${ACTIVE_SQL}) AND p.NgayTra>=? ORDER BY p.NgayNhan`,
      id, clock()
    );
  }

  /** Mã khuyến mãi đang có hiệu lực hôm nay (để khách chọn nhanh). */
  function promosActive() {
    const d = clock();
    return all(
      `SELECT MaCode, PhanTram, NgayKetThuc FROM KHUYEN_MAI
       WHERE TrangThai=1 AND NgayBatDau<=? AND NgayKetThuc>=? ORDER BY PhanTram DESC, MaCode`,
      d, d
    );
  }

  function coordinates(lat, lng) {
    if (lat == null && lng == null) return [null, null];
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      fail('Tọa độ nhận hoặc trả xe không hợp lệ.');
    }
    return [lat, lng];
  }

  /** US03-US06 - kiểm tra yêu cầu và tính tiền (chưa lưu). */
  function quote(input, MaKH) {
    const { NgayNhan, NgayTra } = input;
    const SoNgay = range(NgayNhan, NgayTra);
    const minDays = get('SELECT MinDays FROM CAI_DAT WHERE Id=1').MinDays;
    if (SoNgay < minDays) fail(`Thời gian thuê tối thiểu ${minDays} ngày.`);
    if (!get('SELECT MaKH FROM KHACH_HANG WHERE MaKH=?', MaKH)) fail('Không tìm thấy khách hàng.');
    const DiaDiemNhan = text(input.DiaDiemNhan);
    const DiaDiemTra = text(input.DiaDiemTra);
    const [ViDoNhan, KinhDoNhan] = coordinates(input.ViDoNhan, input.KinhDoNhan);
    const [ViDoTra, KinhDoTra] = coordinates(input.ViDoTra, input.KinhDoTra);

    if (!Array.isArray(input.MaXeList) || !input.MaXeList.length || input.MaXeList.length > 100) {
      fail('Chọn ít nhất một xe (tối đa 100 xe).');
    }
    const ids = input.MaXeList.map(Number);
    if (ids.some((x) => !Number.isSafeInteger(x) || x <= 0) || new Set(ids).size !== ids.length) {
      fail('Danh sách xe không hợp lệ hoặc bị trùng.');
    }

    const chiTiet = ids.map((MaXe) => {
      const x = vehicle(MaXe);
      if (!x) fail('Không tìm thấy xe.');
      if (x.TrangThai === 'Bảo trì') fail('Xe đang bảo trì.');
      if (x.TrangThai === 'Đang thuê') fail('Xe đang thuê, chưa được trả về cửa hàng.');
      if (overlap(MaXe, NgayNhan, NgayTra)) {
        fail(`Xe ${x.BienSo} đã được đặt trong khoảng thời gian này. Vui lòng chọn xe hoặc ngày khác.`);
      }
      return {
        MaXe, TenXe: x.TenXe, BienSo: x.BienSo, MaLoai: x.MaLoai,
        DonGia: x.GiaThueNgay, SoNgay, ThanhTien: x.GiaThueNgay * SoNgay,
      };
    });

    let km = null;
    if (!isBlank(input.MaCode)) {
      const code = text(input.MaCode, 20);
      km = get(
        'SELECT * FROM KHUYEN_MAI WHERE MaCode=? AND TrangThai=1 AND NgayBatDau<=? AND NgayKetThuc>=?',
        code, clock(), clock()
      );
      if (!km) fail('Mã khuyến mãi không hợp lệ hoặc đã hết hạn.');
    }

    const TamTinh = chiTiet.reduce((n, x) => n + x.ThanhTien, 0);
    const PhanTram = km ? km.PhanTram : 0;
    const TongTien = Math.round(TamTinh * (1 - PhanTram / 100));
    return {
      MaKH, MaKM: km ? km.MaKM : null, MaCode: km ? km.MaCode : null,
      NgayNhan, NgayTra, SoNgay, DiaDiemNhan, DiaDiemTra, ViDoNhan, KinhDoNhan, ViDoTra, KinhDoTra, TrangThai: 'Chờ duyệt',
      TienCoc: Math.round(TongTien * depositRate()),
      TamTinh, PhanTram, GiamGia: TamTinh - TongTien, TongTien, chiTiet,
    };
  }

  /** US03/US04/US05 - lưu phiếu và các dòng chi tiết trong một giao dịch. */
  function create(input, MaKH) {
    return tx(() => {
      const q = quote(input, MaKH); // kiểm tra lại lịch ngay trong giao dịch
      const method = input.paymentMethod === undefined ? 'cash' : input.paymentMethod;
      if (!['cash', 'momo'].includes(method)) fail('Chỉ hỗ trợ MoMo hoặc tiền mặt.');
      const MaPDX = Number(
        run(
          `INSERT INTO PHIEU_DAT_XE(MaKH,MaKM,NgayDat,NgayNhan,NgayTra,DiaDiemNhan,DiaDiemTra,ViDoNhan,KinhDoNhan,ViDoTra,KinhDoTra,TienCoc,TongTien,TrangThai)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          MaKH, q.MaKM, new Date().toISOString(), q.NgayNhan, q.NgayTra, q.DiaDiemNhan, q.DiaDiemTra,
          q.ViDoNhan, q.KinhDoNhan, q.ViDoTra, q.KinhDoTra, q.TienCoc, q.TongTien, q.TrangThai
        ).lastInsertRowid
      );
      for (const c of q.chiTiet) run('INSERT INTO CHI_TIET_DAT_XE VALUES(?,?,?,?,?)', MaPDX, c.MaXe, c.DonGia, c.SoNgay, c.ThanhTien);
      require('./commerce').commerce(db).add(MaPDX, method, q.TienCoc);
      return { ...q, MaPDX };
    });
  }

  /** US07 (khách xem phiếu của mình) và US09 (nhân viên xem tất cả), có lọc mã phiếu, trạng thái, ngày nhận. */
  function orders(role, id, q = {}) {
    const base = 'SELECT p.*, k.HoTen, k.SDT, n.HoTen TenNV FROM PHIEU_DAT_XE p JOIN KHACH_HANG k USING(MaKH) LEFT JOIN NHAN_VIEN n USING(MaNV)';
    const rows =
      role === 'customer'
        ? all(`${base} WHERE p.MaKH=? ORDER BY NgayDat DESC, MaPDX DESC`, id)
        : all(`${base} ORDER BY NgayDat DESC, MaPDX DESC`);
    if (q.NgayNhan) date(q.NgayNhan);
    const orderId = isBlank(q.MaPDX) ? null : Number(q.MaPDX);
    if (orderId !== null && (!Number.isSafeInteger(orderId) || orderId <= 0)) fail('Mã phiếu không hợp lệ.');
    return rows
      .filter(
        (p) =>
          (orderId === null || p.MaPDX === orderId) &&
          (!q.TrangThai || p.TrangThai === q.TrangThai) &&
          (!q.NgayNhan || p.NgayNhan === q.NgayNhan)
      )
      .map((p) => ({
        ...p,
        chiTiet: all(
          `SELECT c.*, x.TenXe, x.BienSo, x.MaLoai, m.Anh1 FROM CHI_TIET_DAT_XE c JOIN XE x USING(MaXe) LEFT JOIN XE_MEDIA m USING(MaXe)
           WHERE MaPDX=? ORDER BY c.MaXe`,
          p.MaPDX
        ),
      }));
  }

  /** US08, US10, US11 - chuyển trạng thái phiếu đúng vai trò và đúng thứ tự. */
  function transition(id, role, actor, action, reason = '', report, operator) {
    return tx(() => {
      const p = get('SELECT * FROM PHIEU_DAT_XE WHERE MaPDX=?', id);
      if (!p || (role === 'customer' && p.MaKH !== actor)) fail('Không tìm thấy phiếu đặt xe.', 404);

      const allowed =
        role === 'customer'
          ? { cancel: ['Đã hủy', ['Chờ duyệt', 'Đã duyệt']] }
          : ['staff','admin'].includes(role)
            ? {
                approve: ['Đã duyệt', ['Chờ duyệt']],
                reject: ['Đã hủy', ['Chờ duyệt']],
                ...(role === 'admin' ? {cancel: ['Đã hủy', ['Chờ duyệt','Đã duyệt']]} : {}),
                handover: ['Đang thuê', ['Đã duyệt']],
                return: ['Hoàn thành', ['Đang thuê']],
              }
            : {};
      const rule = allowed[action];
      if (!rule) fail('Không có quyền thực hiện.', 403);
      const [next, from] = rule;
      if (role==='customer' && action==='cancel' && p.TrangThai==='Đã duyệt' && !get('SELECT CancelApproved FROM CAI_DAT WHERE Id=1').CancelApproved) fail('Cửa hàng không cho khách tự hủy phiếu đã duyệt.');
      if (!from.includes(p.TrangThai)) {
        fail(action === 'cancel' ? 'Phiếu đặt xe không thể hủy ở trạng thái hiện tại.' : `Không thể chuyển phiếu từ ${p.TrangThai} sang ${next}.`);
      }
      if (action === 'handover') {
        const notReady = get(
          "SELECT 1 FROM CHI_TIET_DAT_XE c JOIN XE x USING(MaXe) WHERE c.MaPDX=? AND x.TrangThai<>'Sẵn sàng'",
          id
        );
        if (notReady) fail('Xe chưa sẵn sàng để giao.');
      }

      run(
        'UPDATE PHIEU_DAT_XE SET TrangThai=?, MaNV=?, GhiChu=? WHERE MaPDX=?',
        next,
        role === 'staff' ? actor : role === 'admin' ? (p.MaNV || actor) : p.MaNV,
        action === 'reject' && reason ? text(reason) : p.GhiChu,
        id
      );
      if (action === 'handover' || action === 'return') {
        require('./records').records(db).record(id,action,report,operator||role+' #'+actor);
        run(
          'UPDATE XE SET TrangThai=? WHERE MaXe IN (SELECT MaXe FROM CHI_TIET_DAT_XE WHERE MaPDX=?)',
          action === 'handover' ? 'Đang thuê' : 'Sẵn sàng',
          id
        );
      }
      return get('SELECT * FROM PHIEU_DAT_XE WHERE MaPDX=?', id);
    });
  }

  /** US12 - thêm (id = null) hoặc sửa khuyến mãi. */
  function promoSave(id, input) {
    return tx(() => {
      const MaCode = text(input.MaCode, 20).toUpperCase();
      const PhanTram = Number(input.PhanTram);
      const { NgayBatDau, NgayKetThuc } = input;
      range(NgayBatDau, NgayKetThuc);
      const badPercent =
        isBlank(input.PhanTram) ||
        !Number.isFinite(PhanTram) ||
        PhanTram < 0 ||
        PhanTram > 100 ||
        Math.abs(PhanTram * 100 - Math.round(PhanTram * 100)) > 1e-8;
      if (badPercent) fail('Phần trăm giảm phải từ 0 đến 100, tối đa 2 số thập phân.');
      const TrangThai = Number(input.TrangThai);
      if (![0, 1].includes(TrangThai)) fail('Trạng thái không hợp lệ.');

      const dup = get('SELECT MaKM FROM KHUYEN_MAI WHERE MaCode=?', MaCode);
      if (dup && dup.MaKM !== id) fail('Mã khuyến mãi đã tồn tại.');

      if (id) {
        if (!get('SELECT 1 FROM KHUYEN_MAI WHERE MaKM=?', id)) fail('Không tìm thấy khuyến mãi.', 404);
        run('UPDATE KHUYEN_MAI SET MaCode=?, PhanTram=?, NgayBatDau=?, NgayKetThuc=?, TrangThai=? WHERE MaKM=?',
          MaCode, PhanTram, NgayBatDau, NgayKetThuc, TrangThai, id);
      } else {
        id = Number(
          run('INSERT INTO KHUYEN_MAI(MaCode,PhanTram,NgayBatDau,NgayKetThuc,TrangThai) VALUES(?,?,?,?,?)',
            MaCode, PhanTram, NgayBatDau, NgayKetThuc, TrangThai).lastInsertRowid
        );
      }
      return get('SELECT * FROM KHUYEN_MAI WHERE MaKM=?', id);
    });
  }

  /** US12 - đã có phiếu dùng mã thì ngừng áp dụng (giữ lại để tra cứu), chưa có thì xóa hẳn. */
  function promoDelete(id) {
    return tx(() => {
      if (!get('SELECT 1 FROM KHUYEN_MAI WHERE MaKM=?', id)) fail('Không tìm thấy khuyến mãi.', 404);
      const used = !!get('SELECT 1 FROM PHIEU_DAT_XE WHERE MaKM=?', id);
      if (used) run('UPDATE KHUYEN_MAI SET TrangThai=0 WHERE MaKM=?', id);
      else run('DELETE FROM KHUYEN_MAI WHERE MaKM=?', id);
      return { disabled: used };
    });
  }

  return {
    available, vehicle, schedule, quote, create, orders, transition, promoSave, promoDelete, promosActive,
    promos: () => all('SELECT * FROM KHUYEN_MAI ORDER BY MaKM DESC'),
    types: () => all('SELECT * FROM LOAI_XE'),
  };
}

module.exports = { openDb, service, range, fail };
