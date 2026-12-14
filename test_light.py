"""Reader light in a real WebView-sized browser with simulated native channels."""
import mimetypes, pathlib, sys
from playwright.sync_api import sync_playwright
out=pathlib.Path(sys.argv[1])
out.mkdir(exist_ok=True,parents=True)
def route(r):
    name=r.request.url.split('.net/')[1]
    if name=='selected.pdfn':
        r.fulfill(path='docs/reader/FieldNotes.pdfn',content_type='application/octet-stream')
    else:
        r.fulfill(path='assets/'+name,content_type=mimetypes.guess_type(name)[0])
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport=dict(width=840,height=1200),device_scale_factor=2,has_touch=True)
    p.set_default_timeout(9000)
    p.route('https://appassets.androidplatform.net/**',route)
    p.add_init_script("""window.state={device:true,combined:true,max0:100,level0:42,max1:32,level1:20}
    window.writes=[]
    window.Ink={request(k,op,data){
      if(op==='pick')data='FieldNotes.pdfn'
      if(op==='light'){
        const v=JSON.parse(data)
        if('value' in v){writes.push(v);data='ok'}
        else data=JSON.stringify(state)
      }
      reply(k,true,data)
    }}""")
    p.goto('https://appassets.androidplatform.net/index.html')
    def click(name):p.get_by_role('button',name=name,exact=True).first.click()
    click('Library');click('Import file')
    p.wait_for_selector('#viewport[aria-busy=false]')
    assert p.locator('footer').is_hidden()
    p.mouse.click(300,65)
    click('Reading light')
    assert not p.evaluate('writes.length')
    p.screenshot(path=out/'Light.png')
    click('Increase warmth');click('Decrease brightness')
    click('Restore previous levels')
    assert p.evaluate('writes.map(v=>[v.channel,v.value])')==[[1,21],[0,41],[0,42],[1,20]]
    click('Done')
    p.evaluate('state.combined=false')
    click('Reading light')
    click('Increase cool light');click('Decrease warm light')
    assert p.evaluate('writes.slice(-2).map(v=>v.value)')==[43,19]
    p.screenshot(path=out/'Dual.png')
    click('Done')
    p.evaluate('state={device:false,level0:50,max0:100,system:true}')
    click('Reading light')
    assert p.locator('#followLight').is_checked()
    p.locator('#light0').press('ArrowRight')
    assert not p.locator('#followLight').is_checked()
    p.locator('#followLight').check()
    assert p.evaluate('writes.slice(-2).map(v=>v.value)')==[51,-1]
    click('Done')
    p.set_viewport_size(dict(width=420,height=820))
    p.wait_for_timeout(400)
    assert p.locator('footer').evaluate('f=>f.scrollWidth<=f.clientWidth')
    print('Frontlight, separate warm and cool channels, system mode and narrow footer passed')
    browser.close()
