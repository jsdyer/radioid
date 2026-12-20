"""Check the built site at a project path, with external requests intercepted."""
import json, threading, tempfile, shutil, os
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
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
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
            # The same printed model is present in two dated sources.
            page.locator('#examples button',has_text="NX-5700K").click()
            assert page.input_value('#query') == 'NX-5700K'
            assert page.locator('#examples [aria-pressed=true]').inner_text() == 'NX-5700K'
            assert page.inner_text('#position') == '1 of 2'
            assert page.is_disabled('#previous')
            original=page.get_attribute('#share','href')
            page.press('#query','Enter')
            assert page.locator('#detail').evaluate('e=>e===document.activeElement')
            page.click('#next')
            assert page.inner_text('#position') == '2 of 2' and page.is_disabled('#next')
            assert '2026-12-01' in page.inner_text('#record')
            assert 'Terrestrial' in page.locator('#matches [aria-pressed=true]').inner_text()
            assert page.get_attribute('#share','href') != original
            page.click('#previous')
            assert page.get_attribute('#share','href') == original
            page.goto(base+original)
            page.wait_for_function("document.querySelector('#query').value==='282F-471100'")
            page.click('#next')
            assert page.url == base + page.get_attribute('#share','href') and page.url != base+original
            page.reload()
            page.wait_for_selector('#record h2')
            assert '2026-12-01' in page.inner_text('#record')
            page.click('#edit')
            assert page.locator('#query').evaluate('e=>e===document.activeElement')
            page.click('#clear')
            assert page.input_value('#query') == ''
            page.click('#view')
            assert page.locator('#detail').evaluate('e=>e===document.activeElement')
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
            assert page.locator('#matches button').filter(has_text='Feb 2023').count() == 2
            assert page.locator('#matches button').filter(has_text='Terrestrial sites').count() == 1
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
            page.get_by_role('button',name='6 GHz · E7').click()
            assert '6 GHz RLAN' in page.inner_text('#record')
            assert '2026-12-17' in page.inner_text('#record')
            assert 'mhz=5955#lookup' in page.locator('#bands a').first.get_attribute('href')
            page.locator('#facts a[href="#bands"]').click()
            assert page.url.endswith('#bands')
            assert '6545A-E7' in page.inner_text('#record')
            page.goto(page.locator('#share').evaluate('a=>a.href'))
            page.reload()
            page.wait_for_selector('#bands svg')
            assert '6545A-E7' in page.inner_text('#record')
            page.select_option('#source','sites-2026-12-01')
            assert page.is_visible('#more')
            # Moving past the loaded list fetches the next local page.
            page.locator('#matches button').last.click()
            old_count=page.locator('#matches button').count()
            page.click('#next')
            assert page.locator('#matches button').count() > old_count
            assert page.locator('#matches button').nth(old_count).get_attribute('aria-pressed')=='true'
            page.select_option('#source','')
            page.select_option('#source','sites-2026-12-01')
            page.click('#more')
            assert page.locator('#matches button').count() > 120
            page.select_option('#company','661AF')
            assert '661AF-' in page.inner_text('#record')
            page.select_option('#source','white-2026-12-17')
            assert '6Harmonics' in page.inner_text('#record')
            assert not page.locator('#bands svg').count()
            network=[]
            page.on('request',lambda request:network.append(request.url))
            page.click('#import summary')
            uploaded = b'HVIN,Certification Number,Approval Date,Company Name,PMN\nTest Radio,123-ABC,2026-11-14,Example,<b>unsafe</b>\nTest Two,124-DEF,2025-11-14,Example,Second\n'
            page.set_input_files('#csv',dict(name='data.csv', mimeType='text/csv', buffer=uploaded))
            page.wait_for_selector('#forget')
            assert 'Test Radio' in page.inner_text('#record')
            page.click('#next')
            assert 'Test Two' in page.inner_text('#record')
            assert page.is_hidden('#share') and not page.get_attribute('#share','href')
            page.click('#previous')
            assert 'Test Radio' in page.inner_text('#record')
            assert not page.locator('#facts b').count()
            assert page.is_hidden('#share')
            assert page.url == base
            assert '2025 · 1 IC number' in page.inner_text('#year')
            page.select_option('#company','123')
            assert '2025' not in page.inner_text('#year')
            page.select_option('#company','')
            page.select_option('#year','2025')
            assert 'Test Two' in page.inner_text('#record')
            page.set_input_files('#csv',dict(name='bad.csv',mimeType='text/csv',buffer=b'INVALID'))
            page.wait_for_selector('#import-status.warn')
            assert 'Test Two' in page.inner_text('#record')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            page.click('#forget')
            page.fill('#query','IC: 123-ABC')
            assert page.is_hidden('#record')
            assert page.is_hidden('#year-filter')
            assert not errors,errors
            assert not network,network
            page.route('**/sms-2026-12.json',lambda r:r.abort())
            page.reload()
            page.wait_for_selector('#warning')
            assert 'sms-2026-12.json' in page.inner_text('#warning')
            page.fill('#query','IC: 6545A-E7')
            assert page.is_hidden('#record')
            assert 'unavailable' in page.inner_text('#lookup')
            page.unroute('**/sms-2026-12.json')
            page.route('**/ised-2023.json',lambda r:r.abort())
            page.reload()
            page.wait_for_selector('#warning')
            assert 'historical models' in page.inner_text('#warning')
            page.fill('#query','IC: 109D-AHBB01')
            assert page.is_hidden('#record')
            assert 'unavailable' in page.inner_text('#lookup')
            page.fill('#query','IC: 20953-RPI5')
            assert 'Raspberry Pi 5' in page.inner_text('#record')
            page.route('**/*.json',lambda r:r.abort())
            page.reload()
            page.wait_for_selector('#lookup a')
            assert page.is_disabled('#query')
            assert 'could not load' in page.inner_text('#status')
            page.click('#import summary')
            page.set_input_files('#csv',dict(name='data.csv',mimeType='text/csv',buffer=uploaded))
            page.wait_for_selector('#forget')
            assert 'Test Radio' in page.inner_text('#record')
            assert page.is_enabled('#query')
            assert not errors,errors
            page.close()
        browser.close()
    server.shutdown()
print('Desktop and phone checks passed')
