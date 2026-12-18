"""The 40 checks of the selection bar in README.md (1-40) those added after the review (41 to 50) and the conversation memory (51 and up), in real Chrome with native mouse, menu and keyboard.
Needs Linux, Xvfb, Chrome for Testing or Chromium, and: pip install playwright python-xlib pillow
Run: xvfb-run -a -s "-screen 0 1280x900x24" python3 tests/nilai/bilah.py <folder of the unpacked extension> [screenshot folder]
"""
import http.server, json, os, re, shutil, sys, tempfile, threading, time
from Xlib import X, XK, display
from Xlib.ext import xtest
from playwright.sync_api import sync_playwright

EXT, SHOTS = os.path.abspath(sys.argv[1]), (sys.argv[2] if len(sys.argv) > 2 else None)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
TEXT = 'Dosen pembimbing: Dr. Rina Wijaya, WA 081234567890, plat B 1234 XYZ'
SAFE = 'Dosen pembimbing: Dr. [NAMA_1], WA [HP_1], plat [PLAT_1]'
HEAD = '<!doctype html><meta charset=utf-8><title>Uji</title><body style="font:18px sans-serif;margin:40px">'
PAGES = {
 '/': HEAD + f'<p id=a>{TEXT}</p><p id=none>Besok kita belajar bersama di perpustakaan.</p><p id=otp>Kode OTP: 482913</p><p id=lines>Nama: Sari Contoh<br>HP: 0812-3456-7890</p>'
      '<p id=miss>Kemarin aku melihat Sinta Kirana menangis, HP 0812-3456-7890</p><textarea id=t rows=4 cols=60></textarea><input id=i size=60><input id=pw type=password value="rahasia123"><div id=e contenteditable style="border:1px solid;padding:8px"></div>',
 '/react': HEAD + '<textarea id=t rows=4 cols=60></textarea><output id=o></output><script>t.addEventListener("input",e=>{o.textContent=t.value;window.kinds=(window.kinds||[]).concat(e.inputType)})</script>',
 '/csp': HEAD + f'<p id=a>{TEXT}</p>',
 '/galak': '<!doctype html><meta charset=utf-8><style>*{display:none!important}html,head~body,body,p{display:block!important}*,:root *{color:red!important;background:yellow!important;font:40px cursive!important;opacity:.2!important;transform:rotate(4deg)!important;pointer-events:none!important}</style><body><p id=a>' + TEXT + '</p>',
 '/bawah': HEAD + f'<div style="height:calc(100vh - 110px)"></div><p id=a>{TEXT}</p>',
 '/kanan': HEAD + f'<p id=a style="position:absolute;right:0;width:150px;margin:0">{TEXT}</p>',
 '/iframe': HEAD + '<iframe id=f src="/" width=800 height=400></iframe><iframe src="http://lain.test:PORT/" width=200 height=80></iframe>',
 '/kaya': HEAD + '<div id=e contenteditable><p>Halo <b>Pak Budi Santoso</b>, ini <a href="/x">tautan</a>.</p><ul><li>HP: 0812-3456-7890</li></ul></div>',
 '/dialog': HEAD + f'<dialog id=d><p id=a>{TEXT}</p></dialog><script>d.showModal()</script>',
}
class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        body = PAGES.get(self.path.split('?')[0])
        self.send_response(200 if body else 404); self.send_header('content-type', 'text/html; charset=utf-8')
        if self.path == '/csp': self.send_header('content-security-policy', "default-src 'none'; style-src 'none'; script-src 'none'; require-trusted-types-for 'script'")
        self.end_headers(); self.wfile.write((body or '').replace('PORT', str(PORT)).encode())
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler); PORT = server.server_address[1]
threading.Thread(target=server.serve_forever, daemon=True).start()
SITE, PLAIN = f'http://localhost:{PORT}', f'http://biasa.test:{PORT}'

dpy = display.Display(os.environ['DISPLAY']); root = dpy.screen().root
NAMES = dict(alt='Alt_L', shift='Shift_L', ctrl='Control_L', esc='Escape', enter='Return', tab='Tab', up='Up', down='Down', left='Left', right='Right', space='space')
def key(combo):
    codes = [dpy.keysym_to_keycode(XK.string_to_keysym(NAMES.get(k, k))) for k in combo.split('+')]
    for c in codes: xtest.fake_input(dpy, X.KeyPress, c); dpy.sync(); time.sleep(.015)
    for c in reversed(codes): xtest.fake_input(dpy, X.KeyRelease, c); dpy.sync(); time.sleep(.015)
def mouse(x, y, button=1):
    xtest.fake_input(dpy, X.MotionNotify, x=int(x), y=int(y)); dpy.sync(); time.sleep(.06)
    xtest.fake_input(dpy, X.ButtonPress, button); dpy.sync(); time.sleep(.04); xtest.fake_input(dpy, X.ButtonRelease, button); dpy.sync(); time.sleep(.15)
def focus_window():
    for w in root.query_tree().children:
        try:
            if w.get_attributes().map_state == X.IsViewable and w.get_geometry().width > 200 and not w.get_attributes().override_redirect: w.set_input_focus(X.RevertToParent, X.CurrentTime)
        except Exception: pass
    dpy.sync()

class Bar:
    """Reads the closed shadow root through the debugger, which a page cannot do."""
    def __init__(self, page): self.page, self.cdp = page, page.context.new_cdp_session(page)
    def root(self):
        def walk(n):
            if n.get('localName') == 'redaksi-id-bar': return n['shadowRoots'][0]['nodeId']
            for k in n.get('children', []) + n.get('shadowRoots', []) + ([n['contentDocument']] if 'contentDocument' in n else []):
                if (r := walk(k)): return r
        return walk(self.cdp.send('DOM.getDocument', {'depth': -1, 'pierce': True})['root'])
    def js(self, body, *args):
        node = self.root()
        if not node: return None
        oid = self.cdp.send('DOM.resolveNode', {'nodeId': node})['object']['objectId']
        r = self.cdp.send('Runtime.callFunctionOn', {'objectId': oid, 'functionDeclaration': 'function(...a){const q=s=>this.querySelector(s);' + body + '}', 'arguments': [{'value': a} for a in args], 'returnByValue': True, 'awaitPromise': True})
        assert 'exceptionDetails' not in r, r['exceptionDetails']['exception'].get('description')
        return r['result'].get('value')
    def wait(self, body='return true', limit=4):
        end = time.time() + limit
        while time.time() < end:
            if self.js(body): return True
            time.sleep(.04)
        raise AssertionError('bilah tidak muncul: ' + body)
    def text(self, s): return self.js('return q(a[0])?.textContent', s)
    def shown(self, label): return self.js('return [...this.querySelectorAll("button")].some(b=>b.textContent===a[0]&&b.checkVisibility())', label)
    def click(self, find):
        self.js('(' + find + ').scrollIntoView({block:"nearest"})'); r = self.js('const r=(' + find + ').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]')
        mouse(*at(self.page, *r))
    def press(self, label): self.click('[...this.querySelectorAll("button")].find(b=>b.textContent===' + json.dumps(label) + ')')
def at(page, x, y): return page.evaluate('([x,y])=>[screenX+x,screenY+outerHeight-innerHeight+y]', [x, y])
# Every scenario starts as a new conversation, so tokens from an earlier scenario in the same tab do not carry over.
WORKER = []
def go(page, url):
    page.goto(url); page.bring_to_front(); focus_window(); time.sleep(.15)
    if WORKER: WORKER[0].evaluate('chrome.storage.session.clear()')
    return Bar(page)
def select(page, s): page.evaluate('s=>{document.activeElement.blur();getSelection().selectAllChildren(document.querySelector(s))}', s); time.sleep(.08)
def fill(page, s, value, a=0, b=None): page.evaluate('([s,v,a,b])=>{const e=document.querySelector(s);e.value=v;e.focus();e.setSelectionRange(a,b??v.length)}', [s, value, a, b]); time.sleep(.08)
def call(bar, until='return true'): key('alt+shift+s'); bar.wait(until); time.sleep(.1)
def ready(page, path='/', s='#a', base=None): bar = go(page, (base or SITE) + path); select(page, s); call(bar); return bar
def clip(page): page.bring_to_front(); return page.evaluate('navigator.clipboard.readText()')
def inside(page, bar):
    r = bar.js('const r=q(".bar").getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]'); w, h = page.evaluate('[innerWidth,innerHeight]')
    assert r[0] >= 0 and r[1] >= 0 and r[2] <= w and r[3] <= h, (r, w, h)
def picture(page, name):
    if SHOTS: os.makedirs(SHOTS, exist_ok=True); page.screenshot(path=f'{SHOTS}/{name}.png')

checks = {}
def check(n, title):
    def add(fn): checks[n] = (title, fn); return fn
    return add

@check(1, 'Klik kanan asli memunculkan bilah')
def _(p, sw, c):
    bar = go(p, SITE); select(p, '#a'); box = p.locator('#a').bounding_box(); mouse(*at(p, box['x'] + 60, box['y'] + 10), button=3); time.sleep(.7)
    key('up'); key('up'); key('enter'); bar.wait(); assert bar.text('.text') == SAFE; picture(p, '01-bilah')
@check(2, 'Pintasan keyboard')
def _(p, sw, c): assert ready(p).text('.text') == SAFE
@check(3, 'Tanpa peringatan izin')
def _(p, sw, c): assert sw.evaluate('chrome.management.getPermissionWarningsByManifest(JSON.stringify(chrome.runtime.getManifest()))') == []
@check(4, 'Izin minimal')
def _(p, sw, c):
    # alarms and storage were added in 0.10.0 for the conversation memory; check 3 confirms they show no warning.
    m = sw.evaluate('chrome.runtime.getManifest()'); assert sorted(m['permissions']) == ['activeTab', 'alarms', 'contextMenus', 'scripting', 'storage'] and not any(k in m for k in ('host_permissions', 'optional_host_permissions', 'content_scripts'))
@check(5, 'Tanpa permintaan jaringan')
def _(p, sw, c):
    seen = []; c.on('request', lambda r: seen.append(r.url)); bar = ready(p); bar.press('Salin versi samaran'); time.sleep(.4)
    assert all(u.startswith((SITE, 'chrome-extension://')) for u in seen), seen
    assert sw.evaluate(f'fetch("{SITE}/").then(()=>"terkirim",()=>"ditolak")') == 'ditolak'
@check(6, 'Halaman tidak disentuh sebelum diminta')
def _(p, sw, c):
    go(p, SITE); time.sleep(.5); assert p.evaluate('document.documentElement.childElementCount') == 2 and p.locator('redaksi-id-bar').count() == 0 and sw.evaluate('chrome.scripting.getRegisteredContentScripts()') == []
@check(7, 'Teks halaman: hasil benar, tanpa Ganti')
def _(p, sw, c): bar = ready(p); assert bar.text('.text') == SAFE and bar.text('h2') == '3 data disamarkan' and bar.shown('Salin versi samaran') and not bar.shown('Ganti di sini')
@check(8, 'Textarea diganti')
def _(p, sw, c): bar = go(p, SITE); fill(p, '#t', TEXT); call(bar); picture(p, '08-kolom'); bar.press('Ganti di sini'); assert p.input_value('#t') == SAFE; assert bar.text('h2') == 'Teks sudah diganti'
@check(9, 'Ctrl+Z mengembalikan')
def _(p, sw, c): bar = go(p, SITE); fill(p, '#t', TEXT); call(bar); bar.press('Ganti di sini'); assert p.input_value('#t') == SAFE; key('esc'); time.sleep(.1); key('ctrl+z'); time.sleep(.2); assert p.input_value('#t') == TEXT, p.input_value('#t')
@check(10, 'Input satu baris')
def _(p, sw, c): bar = go(p, SITE); fill(p, '#i', TEXT); call(bar); bar.press('Ganti di sini'); assert p.input_value('#i') == SAFE
@check(11, 'Contenteditable, termasuk teks berformat')
def _(p, sw, c):
    bar = go(p, SITE); p.evaluate('t=>{e.innerHTML="<div>Awal</div><div id=m></div><div>Akhir</div>";m.textContent=t;e.focus();getSelection().selectAllChildren(m)}', TEXT); time.sleep(.1); call(bar); bar.press('Ganti di sini'); assert p.evaluate('e.innerText').split('\n') == ['Awal', SAFE, 'Akhir'], p.evaluate('e.innerText')
    bar = go(p, SITE + '/kaya'); p.evaluate('()=>{e.focus();getSelection().selectAllChildren(e)}'); time.sleep(.1); call(bar); bar.press('Ganti di sini'); html = p.evaluate('e.innerHTML')
    assert re.search(r'<b>Pak \[NAMA_1\]</b>', html) and '<a href="/x">tautan</a>' in html and '<li>HP: [HP_1]</li>' in html, html
    # Two paragraphs stay two paragraphs; replacing the whole selection used to add empty lines.
    bar = go(p, SITE); p.evaluate('()=>{e.innerHTML="<p>Halo, saya Budi Santoso.</p><p>HP saya 0812-3456-7890, tolong balas.</p>";e.focus();getSelection().selectAllChildren(e)}'); time.sleep(.1); call(bar); bar.press('Ganti di sini'); time.sleep(.2)
    assert p.evaluate('e.innerHTML') == '<p>Halo, saya [NAMA_1].</p><p>HP saya [HP_1], tolong balas.</p>', p.evaluate('e.innerHTML')
@check(12, 'Hanya bagian yang diblok')
def _(p, sw, c): v = 'HP 0811-1111-2222 dan HP 0812-3456-7890 ya'; bar = go(p, SITE); fill(p, '#t', v, v.index(' dan'), len(v) - 3); call(bar); bar.press('Ganti di sini'); assert p.input_value('#t') == 'HP 0811-1111-2222 dan HP [HP_1] ya', p.input_value('#t')
@check(13, 'Halaman menerima kejadian input')
def _(p, sw, c): bar = go(p, SITE + '/react'); fill(p, '#t', TEXT); call(bar); bar.press('Ganti di sini'); assert p.text_content('#o') == SAFE and p.evaluate('kinds') == ['insertText']
@check(14, 'Salin ke papan klip')
def _(p, sw, c): bar = ready(p); bar.press('Salin versi samaran'); bar.wait('return [...this.querySelectorAll("button")].some(b=>b.textContent==="Tersalin")'); v = clip(p); assert v == SAFE and '0812' not in v
@check(15, 'Salin di halaman http')
def _(p, sw, c):
    go(p, SITE); p.evaluate('navigator.clipboard.writeText("kosong")'); bar = ready(p, base=PLAIN); assert p.evaluate('isSecureContext') is False; bar.press('Salin versi samaran'); time.sleep(.3); assert bar.shown('Tersalin'); go(p, SITE); assert clip(p) == SAFE
@check(16, 'CSP ketat')
def _(p, sw, c): bar = ready(p, '/csp'); s = bar.js('const c=getComputedStyle(q(".bar"));return [c.borderRadius,c.paddingLeft]'); assert s == ['14px', '16px'] and bar.text('.text') == SAFE
CONTRAST = '''const lum=c=>{const v=c.match(/[\\d.]+/g).slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};let low=99,what='';
 for(const el of this.querySelectorAll("*")){if(![...el.childNodes].some(n=>n.nodeType===3&&n.data.trim())||el.closest("style")||!el.checkVisibility())continue;let b=el;while(b&&/rgba\\(0, 0, 0, 0\\)/.test(getComputedStyle(b).backgroundColor))b=b.parentElement;const x=lum(getComputedStyle(el).color),y=lum(getComputedStyle(b).backgroundColor),r=(Math.max(x,y)+.05)/(Math.min(x,y)+.05);if(r<low){low=r;what=el.className||el.tagName}}return [low,what]'''
@check(17, 'Kontras terang dan gelap')
def _(p, sw, c):
    for scheme in ('light', 'dark'):
        p.emulate_media(color_scheme=scheme)
        for s in ('#a', '#miss', '#none', '#otp'):
            bar = ready(p, s=s)
            if s == '#a': picture(p, '17-' + scheme); bar.click('q(".hidden")'); bar.press('Salin versi samaran')
            low, what = bar.js(CONTRAST); assert low >= 4.5, (scheme, s, low, what)
    p.emulate_media(color_scheme=None)
@check(18, 'Lebar 320 px')
def _(p, sw, c):
    cdp = c.new_cdp_session(p); go(p, SITE); cdp.send('Emulation.setDeviceMetricsOverride', {'width': 320, 'height': 640, 'deviceScaleFactor': 1, 'mobile': False}); bar = ready(p); inside(p, bar); assert bar.js('const b=q(".bar");return b.scrollWidth<=b.clientWidth'); picture(p, '18-sempit'); cdp.send('Emulation.clearDeviceMetricsOverride')
@check(19, 'Teks di dasar layar')
def _(p, sw, c): inside(p, ready(p, '/bawah'))
@check(20, 'Teks di tepi kanan')
def _(p, sw, c): inside(p, ready(p, '/kanan'))
@check(21, 'CSS halaman yang agresif')
def _(p, sw, c): bar = ready(p, '/galak'); s = bar.js('const c=getComputedStyle(q(".bar")),h=getComputedStyle(this.host);return [c.fontSize,h.display,h.opacity,h.transform,h.pointerEvents,q(".bar").checkVisibility()]'); assert s == ['15px', 'block', '1', 'none', 'auto', True], s; picture(p, '21-galak'); bar.press('Salin versi samaran'); time.sleep(.2); assert bar.shown('Tersalin')
@check(22, 'Esc menutup dan fokus kembali')
def _(p, sw, c): bar = go(p, SITE); fill(p, '#t', TEXT, 3, 20); call(bar); key('esc'); time.sleep(.15); assert bar.root() is None and p.evaluate('[document.activeElement.id,t.selectionStart,t.selectionEnd]') == ['t', 3, 20]
@check(23, 'Tombol tutup')
def _(p, sw, c): bar = ready(p); bar.click('q(".x")'); assert bar.root() is None
@check(24, 'Hanya dengan keyboard')
def _(p, sw, c):
    bar = go(p, SITE); fill(p, '#t', TEXT); call(bar); assert bar.js('return this.activeElement.textContent') == 'Salin versi samaran'
    key('enter'); time.sleep(.3); assert bar.shown('Tersalin'); names = []
    for _ in range(2): names.append(bar.js('return this.activeElement.textContent')); key('tab'); time.sleep(.06)
    assert names == ['Tersalin', 'Ganti di sini'], names
    key('esc'); bar = go(p, SITE); fill(p, '#t', TEXT); call(bar)
    key('shift+tab'); time.sleep(.06); assert bar.js('return this.activeElement.textContent') == '[NAMA_1]'
    key('left'); time.sleep(.06); assert bar.js('return this.activeElement.textContent') == 'Dr'
    key('enter'); time.sleep(.1); assert bar.js('return this.activeElement.textContent') == '[DATA_1]'
    key('shift+tab'); time.sleep(.06); assert bar.js('return this.activeElement.getAttribute("aria-label")') == 'Tutup'
    for _ in range(3): key('tab'); time.sleep(.06)
    assert bar.js('return this.activeElement.textContent') == 'Ganti di sini'; key('space'); time.sleep(.2); assert '[DATA_1]' in p.input_value('#t')
@check(25, 'Pembaca layar')
def _(p, sw, c):
    bar = ready(p); assert bar.js('const b=q(".bar"),l=b.getAttribute("aria-labelledby");return b.getAttribute("role")==="dialog"&&this.getElementById(l).textContent==="3 data disamarkan"&&b.lang==="id"&&!!q(".text").getAttribute("aria-label")&&q(".x").getAttribute("aria-label")==="Tutup"&&q("[role=status]")!==null&&[...this.querySelectorAll(".hidden")].every(x=>x.getAttribute("aria-pressed")==="true")')
@check(26, 'Tanpa temuan dikatakan apa adanya')
def _(p, sw, c): bar = ready(p, s='#none'); t = bar.js('return q(".bar").innerText'); assert 'Tidak ada data yang dikenali' in t and 'bisa luput' in t and 'aman' not in re.sub('samar', '', t.lower()) and not bar.shown('Salin versi samaran'); picture(p, '26-kosong')
@check(27, 'OTP ditahan')
def _(p, sw, c): bar = ready(p, s='#otp'); t = bar.js('return q(".bar").innerText'); assert 'Teks ini ditahan' in t and 'OTP' in t and '482913' not in t and not bar.shown('Salin versi samaran') and not bar.shown('Ganti di sini'); picture(p, '27-ditahan')
@check(28, 'Teks terlalu panjang')
def _(p, sw, c): bar = go(p, SITE); fill(p, '#t', 'kata ' * 2000); call(bar); assert '8.192 karakter' in bar.js('return q(".bar").innerText')
@check(29, 'Tanpa teks yang diblok')
def _(p, sw, c): bar = go(p, SITE); p.evaluate('getSelection().removeAllRanges()'); call(bar); t = bar.js('return q(".bar").innerText'); assert 'Belum ada teks yang diblok' in t and 'Blok teks' in t
@check(30, 'Klik kata yang terlewat')
def _(p, sw, c):
    bar = ready(p, s='#miss'); assert 'Sinta Kirana' in bar.text('.text'), bar.text('.text')
    for w in ('Sinta', 'Kirana'): bar.click('[...this.querySelectorAll(".text button")].find(b=>b.textContent===' + json.dumps(w) + ')')
    assert bar.text('.text') == 'Kemarin aku melihat [DATA_1] menangis, HP [HP_1]' and bar.text('h2') == '2 data disamarkan', bar.text('.text'); picture(p, '30-tambah'); bar.press('Salin versi samaran'); time.sleep(.2); assert 'Sinta' not in clip(p)
@check(31, 'Klik kode untuk menampilkan aslinya')
def _(p, sw, c): bar = ready(p); bar.click('q(".hidden")'); assert bar.text('.text').startswith('Dosen pembimbing: Dr. Rina Wijaya, WA [HP_1]') and bar.text('h2') == '2 data disamarkan'; bar.click('q(".shown")'); assert bar.text('.text') == SAFE
@check(32, 'Baris baru tetap ada')
def _(p, sw, c): bar = ready(p, s='#lines'); assert bar.text('.text') == 'Nama: [NAMA_1]\nHP: [HP_1]', bar.text('.text'); v = 'HP: 0812-3456-7890\n\nsalam'; bar = go(p, SITE); fill(p, '#t', v); call(bar); bar.press('Ganti di sini'); assert p.input_value('#t') == 'HP: [HP_1]\n\nsalam'
@check(33, 'Di dalam iframe satu situs')
def _(p, sw, c): bar = go(p, SITE + '/iframe'); p.frames[1].evaluate('()=>{window.focus();getSelection().selectAllChildren(document.querySelector("#a"))}'); time.sleep(.15); call(bar); assert bar.text('.text') == SAFE
@check(34, 'Halaman yang dikunci Chrome')
def _(p, sw, c):
    p.goto('chrome://version'); p.bring_to_front(); focus_window(); time.sleep(.2); key('alt+shift+s'); time.sleep(1.2)
    views = [v for v in sw.evaluate('chrome.runtime.getContexts({contextTypes:["POPUP"]}).then(v=>v.map(x=>x.documentUrl))')]; badge = sw.evaluate('chrome.tabs.query({active:true,lastFocusedWindow:true}).then(([t])=>chrome.action.getBadgeText({tabId:t.id}))'); assert views or badge == '!', (views, badge); key('esc'); time.sleep(.3)
@check(35, 'Hanya satu bilah')
def _(p, sw, c): bar = ready(p); select(p, '#lines'); call(bar, 'return q(".text")?.textContent.startsWith("Nama")'); call(bar); assert p.locator('redaksi-id-bar').count() == 1
@check(36, 'Teks berubah sebelum Ganti')
def _(p, sw, c): bar = go(p, SITE); fill(p, '#t', TEXT); call(bar); p.evaluate('t.value="tulisan lain yang tidak boleh hilang karena ditimpa oleh bilah ini"'); bar.press('Ganti di sini'); assert p.input_value('#t').startswith('tulisan lain') and '[' not in p.input_value('#t') and 'sudah berubah' in bar.js('return q(".bar").innerText')
@check(37, 'Kolom kata sandi tidak dibaca')
def _(p, sw, c): bar = go(p, SITE); p.evaluate('()=>{pw.focus();pw.select()}'); time.sleep(.1); call(bar); t = bar.js('return this.textContent'); assert 'Kolom kata sandi tidak dibaca' in t and 'rahasia123' not in t
@check(38, 'Skrip halaman tidak bisa mengendalikan bilah')
def _(p, sw, c):
    bar = ready(p); before = bar.text('.text'); r = p.evaluate('''()=>{const h=document.querySelector('redaksi-id-bar');for(const t of ['click','keydown','pointerdown'])h.dispatchEvent(new (t==='keydown'?KeyboardEvent:MouseEvent)(t,{bubbles:true,composed:true,key:'Enter'}));h.click();return [h.shadowRoot,typeof redaksiBar]}'''); time.sleep(.2); assert r == [None, 'undefined'] and bar.text('.text') == before and not bar.shown('Tersalin')
@check(39, 'Semua tulisan berbahasa Indonesia')
def _(p, sw, c):
    source = open(EXT + '/page.js').read(); m = json.load(open(EXT + '/manifest.json')); popup = re.sub(r'<[^>]+>', ' ', open(EXT + '/popup.html').read())
    words = ' '.join(re.findall(r"'([A-Z][^'\n]{3,})'", source)) + ' ' + m['name'] + m['description'] + m['commands']['samarkan']['description'] + ' ' + popup + ' ' + ' '.join(re.findall(r"'([A-Z][^'\n]{6,})'", open(EXT + '/background.mjs').read()))
    words = re.sub(r'No readable frame|SHOW_TEXT', '', words); assert 'Salin versi samaran' in words; bad = re.findall(r'\b(the|and|copy|copied|replace|close|select|text|click|hide|show|error|please|your|selected|saved|open|undo)\b', words, re.I); assert not bad, bad
@check(40, 'Muncul kurang dari 500 ms')
def _(p, sw, c):
    bar = go(p, SITE); fill(p, '#t', ('Saya Budi Santoso. HP saya 0812-3456-7890, plat B 1234 XYZ. ' * 140)[:8000]); times = []
    for _ in range(3):
        p.evaluate('()=>{window.seen=0;new MutationObserver((l,o)=>{if(document.querySelector("redaksi-id-bar")){requestAnimationFrame(()=>{seen=Date.now()});o.disconnect()}}).observe(document.documentElement,{childList:true})}'); start = time.time() * 1000; key('alt+shift+s'); bar.wait(); time.sleep(.3); times.append(p.evaluate('seen') - start); key('esc'); time.sleep(.2)
    print('   waktu muncul (ms):', [round(t) for t in times]); assert 0 < max(times) < 500, times

# Added after the code review. They are not part of the 40 scored checks.
def rich(p, html, s='#e'): p.evaluate('([h,s])=>{e.innerHTML=h;e.focus();getSelection().selectAllChildren(document.querySelector(s))}', [html, s]); time.sleep(.1)
def note(bar): return bar.js('return [...this.querySelectorAll("p")].at(-1).textContent')
@check(41, 'Tambahan: kata kembar, yang dipilih yang diganti')
def _(p, sw, c):
    bar = go(p, SITE); rich(p, '<b>alpha alpha</b> beta <i>alpha</i>'); call(bar); bar.click('[...this.querySelectorAll(".text button")].filter(b=>b.textContent==="alpha")[1]'); bar.press('Ganti di sini'); time.sleep(.4)
    assert p.evaluate('e.innerHTML') == '<b>alpha [DATA_1]</b> beta <i>alpha</i>', p.evaluate('e.innerHTML')
@check(42, 'Tambahan: fokus pindah di tengah penggantian')
def _(p, sw, c):
    bar = go(p, SITE); rich(p, '<p>Halo, saya Budi Santoso.</p><p>HP saya 0812-3456-7890, tolong balas.</p>'); call(bar)
    p.evaluate('()=>{t.value="catatan";document.addEventListener("selectionchange",()=>{if(String(getSelection())==="Budi Santoso")t.focus()})}'); bar.press('Ganti di sini'); time.sleep(.5)
    assert p.input_value('#t') == 'catatan', p.input_value('#t'); assert bar.text('h2') != 'Teks sudah diganti' and 'tidak tuntas' in note(bar), (bar.text('h2'), note(bar))
@check(43, 'Tambahan: editor yang mengembalikan isi lama')
def _(p, sw, c):
    for html in ('Saya Budi Santoso, mau tanya', '<p>Saya <b>Budi Santoso</b>.</p><p>HP 0812-3456-7890, tolong balas.</p>'):
        bar = go(p, SITE); rich(p, html); call(bar); p.evaluate('h=>e.addEventListener("input",()=>{setTimeout(()=>{e.innerHTML=h})})', html); bar.press('Ganti di sini'); time.sleep(.6); assert bar.text('h2') != 'Teks sudah diganti', html
    bar = go(p, SITE); fill(p, '#t', TEXT); call(bar); p.evaluate('v=>t.addEventListener("input",()=>{t.value=v})', TEXT); bar.press('Ganti di sini'); time.sleep(.6); assert bar.text('h2') != 'Teks sudah diganti'
@check(44, 'Tambahan: hasil terpotong batas panjang kolom')
def _(p, sw, c): bar = go(p, SITE); p.evaluate('i.maxLength=12'); fill(p, '#i', 'pak Ani 1234'); call(bar); bar.click('[...this.querySelectorAll(".text button")].find(b=>b.textContent==="1234")'); bar.press('Ganti di sini'); time.sleep(.6); assert bar.text('h2') != 'Teks sudah diganti' and 'tidak tuntas' in note(bar), (p.input_value('#i'), note(bar))
@check(45, 'Tambahan: pintasan memakai bingkai yang sedang dipakai')
def _(p, sw, c):
    bar = go(p, SITE + '/iframe'); p.evaluate('()=>{document.body.append("pilihan lama di halaman utama");getSelection().selectAllChildren(document.body)}'); p.frames[1].evaluate('()=>{window.focus();getSelection().selectAllChildren(document.querySelector("#a"))}'); time.sleep(.15); call(bar); assert bar.text('.text') == SAFE, bar.text('.text')
@check(46, 'Tambahan: pilihan pindah ke teks kembar')
def _(p, sw, c):
    bar = go(p, SITE); rich(p, '<div id=m1>Saya Budi Santoso.</div><div id=m2>Saya Budi Santoso.</div>', '#m1'); call(bar); key('esc'); time.sleep(.2); rich(p, '<div id=m1>Saya Budi Santoso.</div><div id=m2>Saya Budi Santoso.</div>', '#m1')
    run = 'async f=>{const [t]=await chrome.tabs.query({active:true,lastFocusedWindow:true});return (await chrome.scripting.executeScript({target:{tabId:t.id},func:f==="read"?()=>redaksiBar.read().text:()=>redaksiBar.show("Saya Budi Santoso.",{status:"masked",reason:"",parts:[{text:"Saya "},{text:"Budi Santoso",token:"[NAMA_1]"},{text:"."}]})}))[0].result}'
    assert sw.evaluate(run, 'read') == 'Saya Budi Santoso.'; p.evaluate('getSelection().selectAllChildren(m2)'); sw.evaluate(run, 'show'); bar.wait(); bar.press('Ganti di sini'); time.sleep(.5)
    assert p.evaluate('m1.textContent+"|"+m2.textContent') == 'Saya [NAMA_1].|Saya Budi Santoso.', p.evaluate('m1.textContent+"|"+m2.textContent')
@check(47, 'Tambahan: pintasan ditekan dua kali di kolom isian')
def _(p, sw, c): bar = go(p, SITE); fill(p, '#t', TEXT); call(bar); key('alt+shift+s'); time.sleep(.6); assert bar.text('.text') == SAFE and p.locator('redaksi-id-bar').count() == 1; bar.press('Ganti di sini'); time.sleep(.3); assert p.input_value('#t') == SAFE
@check(48, 'Tambahan: kolom berubah jenis, bilah tidak macet')
def _(p, sw, c):
    bar = go(p, SITE); fill(p, '#i', '081234567890'); call(bar); p.evaluate('i.type="number"'); bar.press('Ganti di sini'); time.sleep(.6); assert bar.text('h2') != 'Teks sudah diganti' and note(bar); key('esc'); time.sleep(.3); assert p.locator('redaksi-id-bar').count() == 0
@check(49, 'Tambahan: editor dibangun ulang dari isi lama')
def _(p, sw, c):
    html = '<p>Saya <b>Budi Santoso</b>.</p><p>Tolong balas.</p>'; bar = go(p, SITE); rich(p, html); call(bar)
    p.evaluate('h=>e.addEventListener("input",()=>{setTimeout(()=>{const n=e.cloneNode();n.innerHTML=h;e.replaceWith(n)},80)})', html); bar.press('Ganti di sini'); time.sleep(.7); assert bar.text('h2') != 'Teks sudah diganti' and 'Budi Santoso' in p.locator('#e').inner_text()
@check(50, 'Tambahan: halaman mengubah teks tepat sebelum diganti')
def _(p, sw, c):
    bar = go(p, SITE); rich(p, '<p>Halo, saya <b>Budi Santoso</b>.</p><p>Tolong balas.</p>'); call(bar)
    p.evaluate('()=>document.addEventListener("selectionchange",()=>{const n=e.querySelector("b").firstChild;if(String(getSelection())==="Budi Santoso")n.replaceData(0,4,"Tuti")})'); bar.press('Ganti di sini'); time.sleep(.6)
    assert 'Tuti Santoso' in p.evaluate('e.textContent') and bar.text('h2') != 'Teks sudah diganti', p.evaluate('e.innerHTML')
    # An invisible character shifts every position after it.
    bar = go(p, SITE); rich(p, '<b>alpha beta gamma</b>'); call(bar)
    for w in ('alpha', 'gamma'): bar.click('[...this.querySelectorAll(".text button")].find(b=>b.textContent===' + json.dumps(w) + ')')
    p.evaluate('()=>e.addEventListener("input",()=>e.querySelector("b").prepend("\\u200B"),{once:true})'); bar.press('Ganti di sini'); time.sleep(.7)
    assert 'alpha beta [DATA_2]' in p.evaluate('e.textContent') and bar.text('h2') != 'Teks sudah diganti', p.evaluate('e.innerHTML')

# Conversation memory (51 and up). Not part of the 40 scored checks.
M1, M1_SAFE = 'Saya Budi Santoso, tolong buatkan surat izin untuk Siti Rahma.', 'Saya [NAMA_1], tolong buatkan surat izin untuk [NAMA_2].'
REPLY, REPLY_READ = 'Dengan hormat, [NAMA_1] memohon izin untuk [NAMA_2].', 'Dengan hormat, Budi Santoso memohon izin untuk Siti Rahma.'
def stored(sw): return sw.evaluate('chrome.storage.session.get(null)')
def says(bar, words): return 'return q(".text")?.textContent.includes(' + json.dumps(words) + ')'
def converse(p):
    bar = go(p, SITE); fill(p, '#t', M1); call(bar); bar.press('Ganti di sini'); time.sleep(.4)
    assert p.input_value('#t') == M1_SAFE, p.input_value('#t'); return bar
def reply(p, bar, until):
    key('esc'); time.sleep(.2)
    p.evaluate('r=>{let e=document.getElementById("reply");if(!e){e=document.createElement("p");e.id="reply";document.body.append(e)}e.textContent=r}', REPLY)
    select(p, '#reply'); call(bar, until)
@check(51, 'Memori: pesan berikutnya memakai penanda yang sama')
def _(p, sw, c):
    bar = converse(p); fill(p, '#t', 'Siti Rahma sudah sembuh, HP 0812-3456-7890.'); call(bar, says(bar, 'HP_1'))
    assert bar.text('.text') == '[NAMA_2] sudah sembuh, HP [HP_1].', bar.text('.text')
@check(52, 'Memori: balasan terbaca dengan data asli, halaman tidak menerimanya')
def _(p, sw, c):
    bar = converse(p); reply(p, bar, 'return q("h2")?.textContent==="Versi asli untuk dibaca"')
    assert bar.text('.text') == REPLY_READ, bar.text('.text')
    assert bar.js('return getComputedStyle(q(".text")).userSelect') == 'none' and not bar.shown('Ganti di sini')
    seen = p.evaluate('document.documentElement.innerText+"|"+document.documentElement.textContent+"|"+[...document.querySelectorAll("textarea,input")].map(e=>e.value).join("|")')
    assert 'Budi' not in seen and 'Siti' not in seen, seen[-300:]
    picture(p, '52-baca'); bar.press('Salin versi asli'); time.sleep(.3); assert clip(p) == REPLY_READ
@check(53, 'Memori: Lupakan menghapus data obrolan')
def _(p, sw, c):
    bar = converse(p); reply(p, bar, 'return q("h2")?.textContent==="Versi asli untuk dibaca"')
    bar.press('Lupakan data obrolan ini'); time.sleep(.3); assert 'dilupakan' in note(bar), note(bar)
    assert stored(sw) == {}
    reply(p, bar, 'return q("h2")?.textContent==="Tidak ada data yang dikenali"'); assert 'Budi' not in bar.text('.text')
@check(54, 'Memori: tab ditutup, data obrolan hilang')
def _(p, sw, c):
    converse(p); assert stored(sw) != {}; p.close(); time.sleep(.6); assert stored(sw) == {}
@check(55, 'Memori: hanya di memori sesi, dengan pengingat lupa 30 menit, tidak terbaca skrip halaman')
def _(p, sw, c):
    converse(p); assert sw.evaluate('chrome.storage.local.get(null)') == {}
    left = sw.evaluate('chrome.alarms.getAll().then(a=>a.map(x=>x.scheduledTime-Date.now()))'); assert any(29 * 60e3 < x <= 30 * 60e3 + 1e3 for x in left), left
    r = sw.evaluate('chrome.tabs.query({active:true,lastFocusedWindow:true}).then(([t])=>chrome.scripting.executeScript({target:{tabId:t.id},func:async()=>{try{await chrome.storage.session.get(null);return "bisa"}catch{return "ditolak"}}})).then(r=>r[0].result)')
    assert r == 'ditolak', r
@check(56, 'Memori: petunjuk umur dan kota terlihat dan bisa dihapus')
def _(p, sw, c):
    import datetime
    t, b = datetime.date.today(), datetime.date(2007, 5, 12); age = t.year - b.year - ((t.month, t.day) < (b.month, b.day))
    bar = go(p, SITE); fill(p, '#t', 'Tanggal lahir: 12 Mei 2007. Alamat: Jl. Melati No. 5, Kota Bandung.'); call(bar)
    assert bar.text('.text') == f'Tanggal lahir: [LAHIR_1] (umur {age} tahun). Alamat: [ALAMAT_1] (di Bandung).', bar.text('.text')
    picture(p, '56-petunjuk'); bar.click('[...this.querySelectorAll(".note")].find(b=>b.textContent.includes("Bandung"))')
    want = f'Tanggal lahir: [LAHIR_1] (umur {age} tahun). Alamat: [ALAMAT_1].'
    assert bar.text('.text') == want, bar.text('.text'); bar.press('Ganti di sini'); time.sleep(.4); assert p.input_value('#t') == want, p.input_value('#t')
@check(57, 'Memori: hasil yang disalin juga diingat, dengan petunjuk untuk bahasa Inggris')
def _(p, sw, c):
    bar = go(p, SITE); fill(p, '#t', 'Murid saya bernama Siti Rahma.'); call(bar); bar.press('Salin versi samaran'); time.sleep(.4)
    assert clip(p) == 'Murid saya bernama [NAMA_1].'
    fill(p, '#t', 'Write a reference letter in English for Siti Rahma.'); call(bar, says(bar, 'female'))
    assert bar.text('.text') == 'Write a reference letter in English for [NAMA_1] (female).', bar.text('.text')
@check(58, 'Memori: kata yang disamarkan dengan klik diingat')
def _(p, sw, c):
    bar = go(p, SITE); fill(p, '#t', 'Klub Melati Indah butuh proposal.'); call(bar)
    for w in ('Melati', 'Indah'): bar.click('[...this.querySelectorAll(".text button")].find(b=>b.textContent===' + json.dumps(w) + ')')
    assert bar.text('.text') == 'Klub [DATA_1] butuh proposal.', bar.text('.text'); bar.press('Ganti di sini'); time.sleep(.4)
    fill(p, '#t', 'Proposal untuk Melati Indah dikirim besok.'); call(bar, says(bar, 'DATA_1'))
    assert bar.text('.text') == 'Proposal untuk [DATA_1] dikirim besok.', bar.text('.text')

only = [int(x) for x in os.environ.get('ONLY', '').split(',') if x]; passed, failed = [], []
profile = tempfile.mkdtemp()
with sync_playwright() as pw:
    c = pw.chromium.launch_persistent_context(profile, executable_path=CHROME, headless=False, no_viewport=True, permissions=['clipboard-read', 'clipboard-write'], ignore_default_args=['--disable-extensions'],
        args=['--no-sandbox', f'--disable-extensions-except={EXT}', f'--load-extension={EXT}', '--window-size=1200,860', '--window-position=0,0', '--no-first-run', '--host-resolver-rules=MAP *.test 127.0.0.1'])
    errors, sw = [], None
    for _ in range(60):
        sw = next((w for w in c.service_workers if w.url.endswith('/background.mjs')), None)
        if sw: break
        c.pages[0].wait_for_timeout(250)
    time.sleep(1); WORKER.append(sw)
    for n, (title, fn) in sorted(checks.items()):
        if only and n not in only: continue
        page = c.new_page(); page.on('pageerror', lambda e: errors.append(str(e)))
        try: fn(page, sw, c); passed.append(n); print(f'lulus {n:2} {title}')
        except Exception as e: failed.append(n); print(f'GAGAL {n:2} {title}: {str(e)[:400] or type(e).__name__}')
        finally: page.close()
    print(json.dumps({'lulus': len(passed), 'dari': len(passed) + len(failed), 'gagal': failed, 'galat_halaman': errors}))
    c.close()
shutil.rmtree(profile, ignore_errors=True); sys.exit(bool(failed))
