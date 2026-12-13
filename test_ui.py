"""Run with Python Playwright, Chromium, and a local copy of arXiv 1706.03762."""
import sys, pathlib, mimetypes
from playwright.sync_api import sync_playwright
out=pathlib.Path(sys.argv[2])
def handle(route):
    path=route.request.url.split('.net/')[1]
    if path.startswith('papers/'):
        route.fulfill(path=sys.argv[1],content_type='application/pdf')
    else:
        route.fulfill(path='assets/'+path,content_type=mimetypes.guess_type(path)[0])
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport=dict(width=930,height=1240),device_scale_factor=2)
    p.on('pageerror',lambda e:print(e))
    p.set_default_timeout(10000)
    p.route('https://appassets.androidplatform.net/**',handle)
    p.add_init_script("""window.Ink={request(k,op,data){reply(k,true,op==='search'?'<feed xmlns="http://www.w3.org/2005/Atom"><entry><id>https://arxiv.org/abs/1706.03762v1</id><title>Test paper</title><category term="cs.CL"/><author><name>Tester</name></author><summary>Test abstract</summary><published>2017-06-12</published></entry></feed>':data)}}""")
    p.goto('https://appassets.androidplatform.net/index.html')
    def click(title):p.get_by_role('button',name=title,exact=True).first.click()
    def shot(name):p.screenshot(path=out/(name+'.png'))
    p.wait_for_selector('article')
    shot('Briefing')
    click('Read paper')
    p.wait_for_selector('canvas[width]')
    p.wait_for_timeout(750)
    shot('Reader')
    click('Highlight')
    box=p.locator('#marks').bounding_box()
    def draw(points):
        for i,(x,y) in enumerate(points):
            p.mouse.move(box['x']+box['width']*x,box['y']+box['height']*y,steps=5 if i else 1)
            if not i:p.mouse.down()
        p.mouse.up()
    draw([(.245,.527),(.755,.527)])
    click('Pen')
    draw([(.78,.526),(.79,.534),(.81,.515)])
    click('Note')
    p.locator('#note').fill('Compare self-attention with recurrence.')
    click('Save note')
    shot('Annotated')
    click('Ask AI')
    click('Review prompt')
    assert 'Attention Is All You Need' in p.locator('#prompt').input_value()
    p.evaluate('''() => {
      const orig=Ink.request
      let active=''
      Ink.request=(k,op,data)=>{
        if(op==='login')active='demo'
        if(['status','login'].includes(op))return reply(k,true,JSON.stringify({active,accounts:active?[{id:active,label:'Test account'}]:[],welcome:op==='login'}))
        if(op==='models')return reply(k,true,JSON.stringify([{name:'Test model',slug:'test'}]))
        if(op==='generate' && JSON.parse(data).model==='test')return reply(k,true,'Test answer for page one')
        orig(k,op,data)
      }
    }''')
    click('Close')
    click('Ask AI')
    click('Review prompt')
    p.wait_for_selector('text=Continue with ChatGPT')
    shot('Ask')
    click('Continue with ChatGPT')
    click('Got it')
    click('Generate answer')
    assert p.locator('#response').input_value()=='Test answer for page one'
    p.locator('summary').click()
    click('Copy & open Codex')
    p.locator('#response').fill('Test answer for page one')
    click('Save to page')
    click('Next')
    p.wait_for_timeout(600)
    click('Back')
    p.reload()
    click('Library')
    shot('Library')
    click('Continue reading')
    p.wait_for_selector('canvas[width]')
    assert p.locator('[data-a=jump]').inner_text().startswith('2 /')
    click('Prev')
    p.wait_for_timeout(600)
    assert p.locator('#marks').evaluate("c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x)")
    click('Ask AI')
    p.wait_for_selector('text=Test answer for page one')
    click('Close')
    click('View note')
    assert 'recurrence' in p.locator('#note').input_value()
    click('Close')
    click('Back')
    click('Briefing')
    if len(sys.argv)>3:
        import json
        p.add_init_script("window.Ink={request(k,op,data){reply(k,true,"+json.dumps(pathlib.Path(sys.argv[3]).read_text())+")}}")
        p.reload()
    click('Refresh')
    if len(sys.argv)>3:
        p.wait_for_selector('text=40 papers')
        shot('Latest')
    else:
        p.wait_for_selector('text=Test paper')
    click('Summarize with AI')
    assert 'arXiv excerpts' in p.locator('#prompt').input_value()
    p.locator('summary').click()
    click('Copy & open ChatGPT')
    p.locator('#response').fill('Test summary')
    click('Save to briefing')
    p.reload()
    p.wait_for_selector('text=Test summary')
    print('Passed')
    browser.close()
