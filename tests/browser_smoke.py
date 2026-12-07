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
            page.fill('#query','U6-Mesh-Pro')
            assert '6545A-U6MESHP' in page.inner_text('#record')
            page.get_by_role('button',name='Raspberry Pi 5',exact=True).first.click()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert not errors,errors
            page.screenshot(path=root/'browser-checks'/f'{width}.png',full_page=True)
            page.close()
        browser.close()
    server.shutdown()
print('Desktop and phone checks passed')
