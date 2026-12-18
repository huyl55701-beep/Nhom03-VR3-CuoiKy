const ACTIVE = ['Chờ duyệt', 'Đã duyệt', 'Đang thuê'];
const DAY = 86400000;
function dateValue(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error('Ngày không hợp lệ.');
  const n = Date.parse(s);
  if (!Number.isFinite(n) || new Date(n).toISOString().slice(0,10) !== s) throw new Error('Ngày không hợp lệ.');
  return n;
}
async function createBooking(input, db) {
  const { MaKH, MaXe, NgayNhan, NgayTra, DiaDiemNhan, DiaDiemTra } = input;
  const start = dateValue(NgayNhan), end = dateValue(NgayTra);
  if (end < start) throw new Error('Ngày trả phải lớn hơn hoặc bằng ngày nhận.');
  if (!DiaDiemNhan?.trim() || !DiaDiemTra?.trim()) throw new Error('Thiếu địa điểm nhận hoặc trả xe.');
  if (!await db.findCustomer(MaKH)) throw new Error('Không tìm thấy khách hàng.');
  const xe = await db.findVehicle(MaXe);
  if (!xe) throw new Error('Không tìm thấy xe.');
  if (xe.TrangThai === 'Bảo trì') throw new Error('Xe đang bảo trì.');
  const bookings = await db.findBookings(MaXe);
  if (bookings.some(b => ACTIVE.includes(b.TrangThai) && b.NgayNhan <= NgayTra && b.NgayTra >= NgayNhan)) {
    throw new Error(`Xe ${xe.BienSo} đã được đặt trong khoảng thời gian này. Vui lòng chọn xe hoặc ngày khác.`);
  }
  const SoNgay = Math.max(1, (end-start)/DAY);
  const ThanhTien = xe.GiaThueNgay * SoNgay;
  return db.createBooking({MaKH, NgayNhan, NgayTra, DiaDiemNhan, DiaDiemTra, TrangThai:'Chờ duyệt', TienCoc:0, TongTien:ThanhTien, chiTiet:[{MaXe, DonGia:xe.GiaThueNgay, SoNgay, ThanhTien}]});
}
module.exports = {createBooking};
