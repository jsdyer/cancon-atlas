"""Exercise the built starter at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.route("**/charttimemachine/data/charts.json", lambda r: r.fulfill(json=[
                    ['1985-07-13','Never Surrender','Corey Hart'],['1985-07-20','Never Surrender','Corey Hart']]))
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.wait_for_selector('#rows tr')
                page.get_by_role('button',name='Corey Hart’s Never Surrender').click()
                page.wait_for_selector('#detail a[href*="charttimemachine/#date"]')
                assert page.locator('#detail a[href*="charttimemachine/#date"]').count()==2
                assert page.locator('#detail a[href*="setlistatlas"]').first.get_attribute('href').endswith('artist=Corey+Hart&store=CA')
                page.click('#clear')
                assert not page.locator('#detail a[href*="charttimemachine/#date"]').count()
                rows=json.loads((ROOT/'dist/data/recordings.json').read_text())
                nineties=sum(r[5].startswith('199') for r in rows)
                key=page.locator('#periods button[value="1990s"]')
                assert key.locator('small').inner_text()==f'{nineties:,}'
                key.click()
                assert page.input_value('#decade')=='1990s'
                assert key.get_attribute('aria-pressed')=='true'
                assert page.inner_text('#count')==f'{nineties:,} matching rows'
                key.click()
                assert page.input_value('#decade')==''
                page.locator('#rows button').nth(29).click()
                page.click('#forward-track')
                assert page.inner_text('#track-number').startswith('31 of ')
                assert page.inner_text('#range').startswith('Rows 31')
                assert '#record' in page.url and page.get_attribute('#permalink','href')==page.url
                page.reload()
                page.wait_for_selector('#detail dl')
                assert page.inner_text('#track-number').startswith('31 of ')
                page.click('#back-track')
                assert page.inner_text('#range').startswith('Rows 1–')
                page.click('#return')
                assert page.locator('#rows tr.chosen button:focus').count()==1
                page.click('#clear')
                page.click('#open-times')
                assert page.locator('#playing-time').evaluate('e=>e.open')
                page.set_viewport_size({'width':320,'height':800})
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                page.locator('.time-row',has_text='1990s').click()
                assert page.input_value('#decade')=='1990s'
                assert page.locator('.time-row[aria-pressed=true]').count()==1
                page.select_option('#duration','zero')
                assert page.locator('.midpoint').count()==0
                page.click('#clear')
                page.set_viewport_size({'width':1280,'height':1000})
                page.get_by_role('button',name='Different flags',exact=False).click()
                assert page.input_value('#group') == 'mixed'
                page.click('#random')
                assert 'CSV row' in page.inner_text('#detail')
                page.click('#clear')
                page.locator('a[href="./mixed-decisions/"]').click()
                page.locator('summary').first.click()
                page.locator('tbody a').first.click()
                page.wait_for_selector('#detail dl')
                assert 'CSV row' in page.inner_text('#detail')
                page.click('#clear')
                page.fill('#q','COAX ME Sloan')
                assert page.locator('#rows tr').count() >= 3
                page.locator('#rows button').first.click()
                assert 'Sloan' in page.locator('#detail').inner_text()
                page.select_option('#lang','French')
                assert page.locator('#rows tr').count() == 0
                page.select_option('#lang','')
                page.fill('#q','CAV170500004')
                assert page.locator('#rows tr').count() >= 1
                with page.expect_download() as download:
                    page.click('#export')
                assert download.value.suggested_filename.endswith('.json')
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                page.locator('#detail .buttons button:enabled').first.click()
                assert page.inner_text('#track-number')=='Outside these filters'
                permalink=page.get_attribute('#permalink','href')
                page.reload()
                page.wait_for_selector('#detail dl')
                assert page.url==permalink
                assert page.inner_text('#track-number')=='Outside these filters'
                assert page.input_value('#q')=='CAV170500004'
                base=f'http://127.0.0.1:{server.server_port}/example-tool/'
                zeros=sum(r[6]=='00:00' for r in rows)
                page.goto(base+'?duration=zero#index')
                page.wait_for_selector('#rows tr')
                assert page.input_value('#duration')=='zero'
                assert f'{zeros:,} matching rows' == page.inner_text('#count')
                page.locator('#rows button').first.click()
                assert 'Unknown (00:00)' in page.inner_text('#detail')
                with page.expect_download() as saved:
                    page.click('#export')
                doc=json.loads(saved.value.path().read_text())
                assert doc['filters']['duration']=='zero'
                assert all(row['Duration']=='00:00' for row in doc['rows'])
                assert 'unknown' in doc['durationNote']
                page.select_option('#duration','timed')
                assert 'Unknown (00:00)' not in page.inner_text('#detail')
                assert 'duration=timed' in page.url
                page.goto(base+'?group=same#index')
                page.wait_for_selector('#same-note')
                status=json.loads((ROOT/'dist/data/status.json').read_text())
                if status['edition']=='2026-10-22' and len(status['atlas']['matchingDetails'])==12:
                    assert '109 matching rows' == page.inner_text('#count')
                    page.fill('#q','One Week Barenaked Ladies')
                    assert '77 matching rows' == page.inner_text('#count')
                    page.select_option('#cancon','No')
                    assert page.inner_text('#count')=='1 matching row'
                    assert 'CAN110501991' in page.inner_text('#rows')
                    assert not page.locator('#detail .correction').count()
                page.goto(base+'?q=CABS11200121#index')
                page.wait_for_function("document.querySelector('#count').textContent.length > 0")
                if page.locator('#rows tr').count():
                    assert 'CRTC clarified' in page.inner_text('#rows')
                    page.locator('#rows button').first.click()
                    assert 'Canadian · CRTC clarification' in page.inner_text('#detail')
                    with page.expect_download() as saved:
                        page.click('#export')
                    doc=json.loads(saved.value.path().read_text())
                    assert doc['clarifications'][0]['canadian']=='Yes'
                    assert doc['rows'][0]['Canadian content']==rows[doc['rows'][0]['sourceRow']-2][2]
                static=browser.new_page(java_script_enabled=False,viewport={'width':320,'height':760})
                static.goto(base+'mixed-decisions/#duration')
                assert f'{zeros:,} of {len(rows):,}' in static.inner_text('#duration')
                static.locator('summary').first.click()
                assert static.evaluate('document.documentElement.scrollWidth<=innerWidth')
                assert static.locator('.scroll').first.evaluate('e=>e.scrollWidth<=e.clientWidth')
                assert 'system error' in static.inner_text('#classified')
                assert static.locator('.flag-list li').count()==len(status['atlas']['matchingDetails'])
                static.close()
                assert not errors, errors
                browser.close()
            print("Browser checks passed: published data interaction and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
