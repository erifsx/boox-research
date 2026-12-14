"""Pass a folder containing sample.{doc,docx,html,epub,mobi,rtf} and a screenshot directory."""
import pathlib, mimetypes, sys
from playwright.sync_api import sync_playwright
src,out=map(pathlib.Path,sys.argv[1:])
out.mkdir(exist_ok=True)
errors=[]
selected='sample.html'
def route(r):
    path=r.request.url.split('.net/')[1]
    if path=='selected.pdfn':r.fulfill(path=src/selected,content_type='application/octet-stream')
    elif path.startswith('transfer/'):r.fulfill(path=src/'sample.html',content_type='application/octet-stream')
    else:r.fulfill(path='assets/'+path,content_type=mimetypes.guess_type(path)[0])
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport=dict(width=800,height=1200),device_scale_factor=2,has_touch=True)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('https://appassets.androidplatform.net/**',route)
    p.add_init_script("""window.cfg={};window.rev=1;window.Ink={request(k,op,data){
      if(op==='pick')data=window.file
      if(op==='config')data=JSON.stringify(cfg)
      if(op==='configure'){window.cfg=JSON.parse(data);data='saved'}
      if(op==='planStatus')data='{"active":"","accounts":[]}'
      if(op==='status')data=JSON.stringify({api:true,active:'claude',accounts:[{id:'claude',label:'Claude'}]})
      if(op==='models')data='[{"name":"Claude test","slug":"test"}]'
      if(op==='generate'){window.sent=JSON.parse(data);data='Sample response'}
      if(op==='remoteList')data=JSON.stringify([{name:'Research.html',size:68,revision:rev}])
      if(op==='remoteGet'||op==='article')data='test'
      if(op==='webSearch')data=JSON.stringify([{title:'A web article',url:'https://example.org',snippet:'Search result'}])
      reply(k,true,data)
    }}""")
    p.goto('https://appassets.androidplatform.net/index.html')
    def click(title):
        if title in ['Back','Paper chat','Reading preferences','Notebook','Highlight','Next','Prev','Bookmark page','Remove bookmark'] and p.locator('#readerNav[hidden]').count():
            p.wait_for_selector('#viewport[aria-busy=false]')
            p.locator('#viewport').click(position={'x':150,'y':45})
        p.get_by_role('button',name=title,exact=True).first.click()
    def shot(title):p.screenshot(path=out/(title+'.png'))
    click('Settings')
    p.locator('#noteAuthor').fill('Sam Lee')
    assert not p.locator('#textOnlyNotes').is_checked()
    shot('Profile')
    p.locator('#textOnlyNotes').check()
    click('AI')
    p.locator('#provider').select_option('claude')
    p.locator('#claudeModel').fill('test')
    p.locator('#claudeKey').fill('fixture')
    p.locator("#preferences [data-v=Sync]").click()
    p.get_by_text('S3-compatible storage',exact=True).click()
    p.locator('#s3Host').fill('https://nyc3.digitaloceanspaces.com')
    p.locator('#s3Bucket').fill('reading-room')
    p.locator('#s3Region').fill('nyc3')
    p.locator('#s3Style').select_option('virtual')
    p.locator('#s3Path').fill('research')
    p.locator('#s3User').fill('test')
    p.locator('#s3User').blur()
    shot('S3')

    click('Save settings')
    assert p.evaluate("cfg.s3Style==='virtual' && cfg.s3Region==='nyc3'")
    click('Search sources')
    p.locator('[name=querySources][value=arxiv]').uncheck()
    p.locator('[name=querySources][value=web]').check()
    p.locator('#webQuery').fill('attention')
    click('Search')
    click('Save and read')
    p.wait_for_selector('#viewport[aria-busy=false]')
    click('Paper chat')
    p.wait_for_selector('#model')
    p.locator('#question').fill('Explain this article')
    click('Send')
    p.wait_for_selector('text=Sample response')
    assert p.evaluate("sent.client==='claude' && JSON.stringify(sent.input).includes('Read this paper')")
    click('Close')
    click('Back')
    for rev,expected in [(1,'1 imported'),(1,'1 unchanged'),(2,'1 imported')]:
        p.evaluate('n=>window.rev=n',rev)
        click('Sync')
        click('S3-compatible storage')
        p.wait_for_selector('#syncResult:text("'+expected+'")')
        click('Close')
    assert p.locator('main article').count()==3
    for fmt in ('html','rtf','doc','docx','mobi','epub'):
        selected='sample.'+fmt
        p.evaluate('s=>window.file=s',selected)
        click('Import file')
        p.wait_for_selector('#viewport[aria-busy=false]',timeout=60000)
        if fmt!='html':
            click('Notebook');click('Note preferences')
            p.locator('#textOnlyNotes').check();click('Save preferences')
        click('Highlight')
        p.locator('#marks').tap(position={'x':240,'y':450})
        click('Add note')
        assert not p.locator('.writing .writingPad').count()
        p.locator('#transcript').fill('Typed note')
        click('Finish in margin')
        p.wait_for_selector('.noteColumn .noteText')
        click('Notebook');click('Note preferences')
        p.locator('#textOnlyNotes').uncheck();click('Save preferences')
        click('Highlight')
        p.locator('.fragment').first.tap(position={'x':120,'y':180})
        click('Add note')
        pad=p.locator('.writing .writingPad')
        pad.wait_for()
        p.wait_for_timeout(300)
        bb=pad.bounding_box()
        p.mouse.move(bb['x']+30,bb['y']+20)
        p.mouse.down()
        p.mouse.move(bb['x']+110,bb['y']+66,steps=8)
        p.mouse.up()
        click('Done')
        p.wait_for_selector('.noteBody .writingPad path')
        assert p.locator('.noteColumn .noteText').inner_text()=='Typed note'
        click('Notebook');click('Export')
        assert p.get_by_text('Original '+fmt.upper(),exact=True).is_visible()
        click('Close')
        click('Back')
        print(fmt,'reader, margin text and inline ink passed')
    click('Settings')
    p.locator("#preferences [data-v=Sync]").click()
    p.get_by_text('S3-compatible storage',exact=True).click()
    assert p.locator('#s3Style').input_value()=='virtual'
    p.locator('#s3Style').select_option('path')
    click('AI')
    p.locator('#provider').select_option('plan')
    click('Save settings')
    p.wait_for_selector('#preferences',state='hidden')
    assert p.evaluate("!('s3Style' in cfg)")
    print('S3 subdomain persistence and legacy path settings passed')
    assert not errors,errors
    browser.close()
