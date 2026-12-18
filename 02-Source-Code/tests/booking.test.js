const {createBooking} = require('../src/booking');
let db, input;
beforeEach(() => {
  input = {MaKH:1, MaXe:1, NgayNhan:'2026-12-01', NgayTra:'2026-12-03', DiaDiemNhan:'Đà Nẵng', DiaDiemTra:'Đà Nẵng'};
  db = {
    findCustomer:jest.fn().mockResolvedValue({MaKH:1}),
    findVehicle:jest.fn().mockResolvedValue({MaXe:1,BienSo:'43A-12345',TrangThai:'Sẵn sàng',GiaThueNgay:300000}),
    findBookings:jest.fn().mockResolvedValue([]),
    createBooking:jest.fn().mockImplementation(async data => ({MaPDX:100,...data}))
  };
});
async function reject(message) {
  await expect(createBooking(input,db)).rejects.toThrow(message);
  expect(db.createBooking).not.toHaveBeenCalled();
}
 test('UT01 - Đặt xe hợp lệ', async () => {
  const result = await createBooking(input,db);
  expect(result).toMatchObject({MaPDX:100,TrangThai:'Chờ duyệt',TongTien:600000,chiTiet:[{MaXe:1,DonGia:300000,SoNgay:2,ThanhTien:600000}]});
  expect(db.createBooking).toHaveBeenCalledTimes(1);
  expect(db.createBooking).toHaveBeenCalledWith(expect.objectContaining({MaKH:1,NgayNhan:input.NgayNhan,NgayTra:input.NgayTra,DiaDiemNhan:'Đà Nẵng',DiaDiemTra:'Đà Nẵng'}));
});
test('UT02 - Nhận và trả cùng ngày', async()=>{input.NgayTra=input.NgayNhan; expect(await createBooking(input,db)).toMatchObject({TongTien:300000,chiTiet:[{SoNgay:1}]});});
test('UT03 - Ngày trả trước ngày nhận', async()=>{input.NgayTra='2026-11-30'; await reject('Ngày trả phải lớn hơn hoặc bằng ngày nhận.'); expect(db.findCustomer).not.toHaveBeenCalled();});
test('UT04 - Ngày sai định dạng', async()=>{input.NgayNhan='abc'; await reject('Ngày không hợp lệ.');});
test('UT05 - Ngày không tồn tại', async()=>{input.NgayNhan='2026-02-30'; await reject('Ngày không hợp lệ.');});
test('UT06 - Thiếu địa điểm', async()=>{input.DiaDiemTra=' '; await reject('Thiếu địa điểm');});
test('UT07 - Khách hàng không tồn tại', async()=>{db.findCustomer.mockResolvedValue(null); await reject('Không tìm thấy khách hàng.');});
test('UT08 - Xe không tồn tại', async()=>{db.findVehicle.mockResolvedValue(null); await reject('Không tìm thấy xe.');});
test('UT09 - Xe bảo trì', async()=>{db.findVehicle.mockResolvedValue({TrangThai:'Bảo trì'}); await reject('Xe đang bảo trì.');});
const existing = TrangThai => ({TrangThai,NgayNhan:'2026-12-02',NgayTra:'2026-12-04'});
test.each([['UT10','Chờ duyệt'],['UT11','Đã duyệt'],['UT12','Đang thuê']])('%s - Trùng lịch %s',async(id,status)=>{db.findBookings.mockResolvedValue([existing(status)]); await reject('Xe 43A-12345 đã được đặt'); expect(db.findBookings).toHaveBeenCalledWith(1);});
test.each([['UT13','Đã hủy'],['UT14','Hoàn thành']])('%s - Bỏ qua phiếu %s',async(id,status)=>{db.findBookings.mockResolvedValue([existing(status)]); expect(await createBooking(input,db)).toMatchObject({TrangThai:'Chờ duyệt'});});
test('UT15 - Lịch không giao nhau',async()=>{db.findBookings.mockResolvedValue([{TrangThai:'Đã duyệt',NgayNhan:'2026-11-28',NgayTra:'2026-11-30'}]); expect(await createBooking(input,db)).toMatchObject({TrangThai:'Chờ duyệt'});});
test('UT16 - Trùng ngày biên',async()=>{db.findBookings.mockResolvedValue([{TrangThai:'Đã duyệt',NgayNhan:'2026-12-03',NgayTra:'2026-12-05'}]); await reject('Xe 43A-12345 đã được đặt');});
test('UT17 - Lỗi khi lưu phiếu',async()=>{db.createBooking.mockRejectedValue(new Error('Lỗi lưu dữ liệu')); await expect(createBooking(input,db)).rejects.toThrow('Lỗi lưu dữ liệu'); expect(db.createBooking).toHaveBeenCalledTimes(1);});

// Các ca bổ sung: Mock mô phỏng mã do repository cấp, không cố định 100.
test.each([
  ['UT18', 37, 2, 5, '2027-01-10', '2027-01-13', 125000, 3, 375000, 'Huế', 'Đà Nẵng'],
  ['UT19', 101, 8, 9, '2027-02-01', '2027-02-01', 480000, 1, 480000, 'Hội An', 'Tam Kỳ'],
  ['UT20', 1000, 42, 17, '2027-03-01', '2027-03-06', 210000, 5, 1050000, 'Hà Nội', 'Hải Phòng']
])('%s - Dữ liệu linh hoạt, mã phiếu %i', async (name, id, MaKH, MaXe, NgayNhan, NgayTra, GiaThueNgay, SoNgay, TongTien, DiaDiemNhan, DiaDiemTra) => {
  const custom = {MaKH, MaXe, NgayNhan, NgayTra, DiaDiemNhan, DiaDiemTra};
  db.findCustomer.mockResolvedValue({MaKH});
  db.findVehicle.mockResolvedValue({MaXe, BienSo:'DEMO', TrangThai:'Sẵn sàng', GiaThueNgay});
  db.createBooking.mockImplementation(async data => ({...data, MaPDX:id}));
  expect(await createBooking(custom, db)).toMatchObject({MaPDX:id, MaKH, NgayNhan, NgayTra, DiaDiemNhan, DiaDiemTra, TongTien, chiTiet:[{MaXe,DonGia:GiaThueNgay,SoNgay,ThanhTien:TongTien}]});
  expect(db.findCustomer).toHaveBeenCalledWith(MaKH);
  expect(db.findVehicle).toHaveBeenCalledWith(MaXe);
  expect(db.createBooking).toHaveBeenCalledTimes(1);
});
