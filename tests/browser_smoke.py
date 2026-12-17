"""Check the built site at a project path, with external requests intercepted."""
import json, threading, tempfile, shutil
from functools import partial
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
slug=json.loads((root/'tool.json').read_text())['id']
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
with tempfile.TemporaryDirectory() as tmp:
    shutil.copytree(root/'dist',Path(tmp)/slug)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=tmp))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}/{slug}/'
    (root/'browser-checks').mkdir(exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        for width in (1280,320):
            page=browser.new_page(viewport=dict(width=width,height=900))
            page.add_init_script('Object.defineProperty(navigator,"globalPrivacyControl",{get:()=>true})')
            errors=[]
            page.on('pageerror',lambda exc:errors.append(str(exc)))
            page.route('**/assets/tool-metrics.js',lambda r:r.fulfill(body='',content_type='text/javascript'))
            page.goto(base)
            page.wait_for_selector('#record h2')
            assert 'Raspberry Pi 5' in page.inner_text('#record')
            assert page.locator('#bands svg').count()>=2
            page.fill('#query','Contains IC: 21098-ESP32MINI1')
            assert 'ESP32-MINI-1' in page.inner_text('#record')
            page.goto(page.locator('#share').evaluate('a=>a.href'))
            page.reload()
            page.wait_for_selector('#record h2')
            assert 'ESP32-MINI-1' in page.inner_text('#record')
            page.fill('#query','IC: 99999-UNKNOWN')
            assert '99999' in page.inner_text('#lookup')
            assert page.is_hidden('#record')
            page.fill('#query','Contains IC: 20953-RPI')
            assert page.is_hidden('#record')
            assert 'unverified' in page.inner_text('#lookup').lower()
            assert 'searchRadioEquipments' in page.locator('#lookup a').get_attribute('href')
            page.fill('#query','U6-Mesh-Pro')
            assert '6545A-U6MESHP' in page.inner_text('#record')
            page.get_by_role('button',name='ISED history · 2023').click()
            assert page.locator('#matches button').count() == len(json.loads((root/'web/ised-2023.json').read_text()))
            assert 'february 2023' in page.inner_text('#record').lower()
            page.fill('#query','6545A-M365N')
            assert page.locator('#matches button').count() == 2
            chosen=page.locator('#matches button').last
            chosen.focus()
            page.keyboard.press('Enter')
            assert chosen.get_attribute('aria-pressed') == 'true'
            assert chosen.evaluate('b=>document.activeElement===b')
            assert 'NanoStationM365' in page.inner_text('#record')
            page.fill('#query','NX-5700K')
            assert '282F-471100' in page.inner_text('#record')
            assert 'NX-5700-K' in page.inner_text('#record')
            assert not page.locator('#bands svg').count()
            page.fill('#query','109AB-5817')
            assert '109AB' in page.inner_text('#lookup')
            page.goto(page.locator('#share').evaluate('a=>a.href'))
            page.reload()
            page.wait_for_selector('#record h2')
            assert 'T3000-8/900' in page.inner_text('#record')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            page.get_by_role('button',name='Raspberry Pi 5',exact=True).first.click()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert not errors,errors
            page.screenshot(path=root/'browser-checks'/f'{width}.png',full_page=True)
            page.route('**/ised-2023.json',lambda r:r.abort())
            page.reload()
            page.wait_for_selector('#warning')
            assert 'historical models' in page.inner_text('#warning')
            page.fill('#query','NX-5700K')
            assert page.is_hidden('#record')
            assert 'unavailable' in page.inner_text('#lookup')
            page.fill('#query','IC: 20953-RPI5')
            assert 'Raspberry Pi 5' in page.inner_text('#record')
            page.route('**/*.json',lambda r:r.abort())
            page.reload()
            page.wait_for_selector('#lookup a')
            assert page.is_disabled('#query')
            assert 'could not load' in page.inner_text('#status')
            assert not errors,errors
            page.close()
        browser.close()
    server.shutdown()
print('Desktop and phone checks passed')
