# Chạy riêng bằng Python + Playwright. Không kết nối tới cơ sở dữ liệu của người dùng.
import subprocess,os
from pathlib import Path
root=Path(__file__).resolve().parents[1]
cmd="const db=require('./src/service').openDb();const srv=require('./server').buildServer(db);srv.listen(0,'127.0.0.1',()=>console.log(srv.address().port));"
server=subprocess.Popen(['node','-e',cmd],cwd=root,stdout=subprocess.PIPE,text=True)
errors=[]
try:
 base='http://127.0.0.1:'+str(int(server.stdout.readline()))+'/'
 from playwright.sync_api import sync_playwright
 pw=sync_playwright().start()
 b=pw.chromium.launch(executable_path=os.getenv('VR3_CHROMIUM') or None,headless=True)
 ctx=b.new_context(has_touch=True,viewport={'width':1440,'height':940})
 ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 def page():
  p=ctx.new_page()
  p.set_default_timeout(11000)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(base,wait_until='domcontentloaded')
  p.wait_for_timeout(350)
  return p
 def click(p,s):
  p.get_by_text(s,exact=True).first.click();p.wait_for_timeout(330)
 p=page()
 print('Chromium',b.version)
 def login(p,name):
  click(p,'Đăng nhập')
  p.get_by_placeholder('Nhập tên đăng nhập').fill(name)
  p.get_by_placeholder('Nhập mật khẩu').fill('demo123')
  p.get_by_placeholder('Nhập mật khẩu').press('Enter')
  p.wait_for_timeout(320)
 login(p,'an')
 click(p,'Đặt xe')
 for i,d in enumerate(['2027-03-10','2027-03-13']):p.locator('input[type=date]').nth(i).fill(d)
 click(p,'Tìm xe')
 print('Available',p.locator('.vcard').count())
 assert p.locator('.vcard').count()==118
 p.locator('.chip').filter(has_text='Siêu xe').first.click()
 assert p.locator('.vcard').count()==25
 click(p,'Chọn nhanh 25 xe')
 assert p.locator('.ticket-items li').count()==25
 click(p,'Bỏ chọn tất cả')
 p.locator('.chip').filter(has_text='Chỉ ô tô').first.click()
 assert p.locator('.vcard').count()==107
 p.get_by_label('Sắp xếp',exact=True).select_option('price-desc')
 p.wait_for_timeout(500)
 click(p,'Chọn nhanh 100 xe')
 assert p.locator('.ticket-items li').count()==100
 click(p,'Chọn xe')
 assert p.locator('.ticket-items li').count()==100
 p.set_viewport_size({'width':390,'height':844})
 p.locator('.bulk-select').scroll_into_view_if_needed()
 p.wait_for_timeout(350)
 assert p.evaluate('() => document.documentElement.scrollWidth<=innerWidth')
 p.set_viewport_size({'width':1440,'height':940})
 print('OK 25 supercars, 107 cars, 100 selected')
 p.locator('#p-nhan').fill("Sân bay Đà Nẵng")
 p.locator('#p-tra').fill("Ga Đà Nẵng")
 p.locator('#p-code').fill("GIAM10")
 p.locator('#ticket select').select_option('momo')
 click(p,'Xem tạm tính')
 assert p.locator('.quote-lines .row').count()==100
 click(p,'Xác nhận đặt xe')
 click(p,'Quét QR đặt cọc')
 
 from pathlib import Path
 
 img=p.locator('img[src="/momo-qr.png"]').first
 img.wait_for(state='visible')
 assert img.evaluate('(e)=>e.complete && e.naturalWidth>0')
 assert 'LÊ CÔNG HUY' in p.locator('body').inner_text()
 for label,file in [('Mở ảnh QR MoMo gốc','momo-qr.webp'),('Mở mã QR kích thước lớn','momo-qr.png')]:
  with ctx.expect_page() as tab:
   click(p,label)
  tab.value.wait_for_load_state('load')
  assert tab.value.url.endswith('/'+file)
  assert tab.value.locator('img').first.evaluate('e=>e.naturalWidth>0')
  assert ctx.request.get(tab.value.url).body()==(root/'public'/file).read_bytes()
  tab.value.close()
 with p.expect_download() as qr:
  click(p,'Tải mã QR về điện thoại')
 assert Path(qr.value.path()).read_bytes()==(root/'public/momo-qr.png').read_bytes()
 print('OK: QR MoMo Lê Công Huy, PNG và WebP khớp bản gốc. Đã kiểm tra hiển thị, mở ảnh và tải PNG. Không chuyển tiền.')
 click(p,'Tôi đã thanh toán')
 p.locator('textarea').fill('DEMO-1')
 click(p,'Gửi xác nhận')
 assert 'Đã báo chuyển khoản thành công' in p.locator("body").inner_text()
 staff=page();login(staff,'staff')
 print('Đối soát thử với DEMO-1 trên SQLite tạm.')
 def check(page,label):
  page.wait_for_timeout(200)
  values=page.evaluate("""()=>[innerWidth,document.documentElement.scrollWidth,...Array.from(document.querySelectorAll('dialog[open]')).map(m=>[m.clientWidth,m.scrollWidth])]""")
  print(label,values)
  assert values[0]>=values[1] and all(w+1>=v for w,v in values[2:])
 def sign(page,mobile):
  click(page,'Hợp đồng & biên bản')
  check(page,'Hợp đồng')
  canvas=page.locator('canvas[aria-label="Ô chữ ký tay"]')
  canvas.scroll_into_view_if_needed()
  page.wait_for_timeout(400)
  d=canvas.bounding_box()
  pts=[(.11,.59),(.25,.23),(.19,.70),(.39,.42),(.32,.69),(.62,.42),(.42,.70),(.86,.62)]
  if not mobile:pts=[(.1,.55),(.31,.38),(.18,.68),(.39,.25),(.32,.66),(.68,.48),(.48,.71),(.76,.60)]
  if mobile:c=ctx.new_cdp_session(page)
  for i,(x,y) in enumerate(pts):
   a=d['x']+x*d['width'];b=d['y']+y*d['height']
   if mobile:c.send('Input.dispatchTouchEvent',{'type':'touchMove' if i else 'touchStart','touchPoints':[{'x':a,'y':b}]})
   else:
    page.mouse.move(a,b,steps=5)
    if not i:page.mouse.down()
  if mobile:c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  else:page.mouse.up()
  click(page,'Xác nhận ký')
  assert page.locator('dialog .rec-error').first.inner_text()==''
  assert page.locator('canvas[aria-label="Ô chữ ký tay"]').count()==0
  print('OK ký', 'cảm ứng' if mobile else 'chuột')
 def close(page):
  page.locator('dialog button').filter(has_text='Đóng').first.click()
 def download(page,button,f):
  with page.expect_download(timeout=25000) as dl:click(page,button)
  assert Path(dl.value.path()).read_bytes().startswith(b'%PDF-');print('PDF OK',f)
 click(staff,'Xác nhận đã nhận cọc')
 click(staff,'Xác nhận')
 p.get_by_text('Hợp đồng & biên bản',exact=True).first.wait_for()
 p.set_viewport_size({'width':390,'height':844})
 check(p,'Phiếu khách')
 sign(p,True)
 close(p)
 sign(staff,False)
 assert 'Đã ký hai bên' in staff.locator('dialog').inner_text()
 download(staff,'Tải hợp đồng PDF','plus-contract.pdf')
 close(staff)
 click(staff,'Giao xe')
 check(staff,'Giao xe')
 staff.locator('dialog textarea').fill('Ngoại thất sạch, đủ phụ kiện, hai chìa khóa mỗi xe.')
 click(staff,'Ghi riêng')
 staff.locator('dialog input[placeholder*="xước"]').fill('Xước nhẹ ở cản trước khi giao.')
 click(staff,'Lưu và giao xe')
 staff.set_viewport_size({'width':360,'height':800})
 click(staff,'Xác nhận đã trả xe')
 staff.locator('dialog input[type=date]').fill('2027-03-15')
 staff.locator('dialog textarea').fill('Đã kiểm tra toàn bộ xe, chỉ ghi nhận phát sinh trên xe đầu tiên.')
 click(staff,'Ghi riêng')
 staff.locator('dialog input[placeholder*="xước"]').fill('Vết lõm mới ở cửa sau, không tính vết xước cũ.')
 staff.locator('dialog input[type=number]').fill('350000')
 check(staff,'Trả xe')
 staff.locator('dialog button[type=submit]').scroll_into_view_if_needed()
 print(staff.locator('dialog').inner_text()[-203:])
 click(staff,'Lưu và trả xe')
 p.get_by_text('Đã trả xe thành công',exact=True).first.wait_for()
 click(p,'Hợp đồng & biên bản')
 check(p,'Hồ sơ sau khi trả')
 assert 'Phí trễ 2 ngày' in p.locator('dialog').inner_text() and '350.000' in p.locator('dialog').inner_text()
 download(p,'Tải biên bản PDF','plus-report.pdf')
 close(p)
 assert not errors,errors
 print('OK Hoàn thành hai bên, 100 ô tô, trễ 2 ngày + 350.000 đ hư hỏng')
 b.close();pw.stop()
finally:
 server.terminate()
 server.wait(timeout=10)
