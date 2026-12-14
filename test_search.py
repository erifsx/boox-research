"""Pass a folder with sample.html and an output directory. Optionally provide captured hn, arxiv and patents responses."""
import pathlib, mimetypes, sys
from playwright.sync_api import sync_playwright
src,out=map(pathlib.Path,sys.argv[1:3])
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
    p.add_init_script("""window.cfg=JSON.parse(sessionStorage.mockConfig||"{}");window.rev=1;window.Ink={request(k,op,data){
      if(op==='pick')data=window.file
      if(op==='config')data=JSON.stringify(cfg)
      if(op==='configure'){sessionStorage.mockConfig=data;window.cfg=JSON.parse(data);data='saved'}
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
    click('Search')
    def select(name,key,on=True):
        p.locator('[name='+name+'][value='+key+']').set_checked(on)
    for key in ['hn','patents','web']:select('defaultSources',key)
    p.locator('#searxHost').fill('https://search.example.org')
    p.locator('#searxHost').blur()
    shot('Providers')
    click('Save settings')
    p.reload()
    click('Settings');click('Search')
    for key in ['arxiv','hn','patents','web']:
        select('enabledSources',key,False)
    assert p.locator('[name=defaultSources]:disabled:checked').count()==4
    assert p.locator('#webSetup').is_hidden()
    click('Save settings')
    p.reload()
    assert not p.locator('[data-a=refresh]').count()
    click('Search sources')
    assert p.locator('[name=querySources]').count()==0
    click('Done')
    click('Find papers')
    p.wait_for_selector('#model')
    assert not p.locator('[data-a=browse]').count()
    p.evaluate('''()=>{
       const base=Ink.request
       window.queries=[]
       Ink.request=(k,op,data)=>{
         if(op==='generate')return reply(k,true,JSON.stringify({search:'solar',sources:['hn','web']}))
         if(op.endsWith('Search')||op==='related'||op==='search')queries.push(op)
         base(k,op,data)
       }
    }''')
    p.locator('#question').fill('Find solar cells')
    click('Send')
    p.wait_for_selector('text=No matching search source')
    assert p.evaluate('queries.length')==0
    click('Close')
    click('Settings');click('Search')
    for key in ['arxiv','patents']:select('enabledSources',key)
    shot('Paused')
    click('Save settings')
    p.reload()
    click('Search sources')
    assert p.locator('[name=querySources]').count()==2
    assert not p.locator('[name=querySources][value=hn]').count()
    click('Done')
    click('Settings');click('Search')
    for key in ['hn','web']:select('enabledSources',key)
    assert p.locator('#searxHost').input_value()=='https://search.example.org'
    click('Save settings')
    p.reload()
    print('Provider switches, disabled chat and arXiv refresh, default restoration and endpoint retention passed')
    click('Search sources')
    assert p.locator('[name=querySources]:checked').count()==4
    p.evaluate('''()=>{
      window.calls=[]
      const base=Ink.request
      Ink.request=(k,op,data)=>{
        calls.push(op)
        if(op==='hnSearch')return reply(k,true,JSON.stringify({hits:[{objectID:'12345',author:'alex',points:24,num_comments:6,title:'Solar cells from recycled materials',url:'https://example.org/story'}]}))
        if(op==='patentSearch')return reply(k,!window.fail,window.fail?'Unavailable':JSON.stringify({results:{cluster:[{result:[{id:'patent/US123A/en',patent:{title:'Solar &amp; thermal collector',publication_number:'US123A',pdf:'12/34/US123A.pdf'}}]}]}}))
        if(op==='related')return reply(k,true,'<feed><entry><title>Solar power forecasting</title><id>https://arxiv.org/abs/2401.00001</id><author><name>A. Lee</name></author><published>2024-01-01</published><summary>Forecasting output using weather data.</summary></entry></feed>')
        if(op==='generate')return reply(k,true,JSON.stringify({search:'solar cell',sources:['hn','patents']}))
        base(k,op,data)
      }
    }''')
    p.locator('#webQuery').fill('solar cell')
    click('Search')
    p.wait_for_selector('#webResults article:nth-child(2)')
    assert p.locator('#webResults article').count()==4
    assert 'Solar & thermal' in p.locator('#webResults').inner_text()
    shot('Search')
    select('querySources','arxiv',False)
    select('querySources','web',False)
    p.evaluate('window.fail=true;window.calls=[]')
    click('Search')
    p.wait_for_selector('text=Google Patents · Unavailable')
    assert p.evaluate("calls.join(',')==='hnSearch,patentSearch'")
    assert p.locator('#webResults article').count()==1
    click('Done')
    p.evaluate('window.fail=false')
    click('Find papers')
    p.wait_for_selector('#model')
    p.locator('#question').fill('Find discussions on Hacker News and patents on solar cells.')
    click('Send')
    p.wait_for_selector('[data-a=chatRead]')
    assert p.locator('[data-a=chatRead]').count()==4
    shot('SearchChat')
    click('Add discussion')
    p.wait_for_selector('#sources .chip')
    click('Close')
    if len(sys.argv)>3:
        captured=pathlib.Path(sys.argv[3])
        p.evaluate('''responses=>{
          const base=Ink.request
          Ink.request=(k,op,data)=>op in responses?reply(k,true,responses[op]):base(k,op,data)
        }''',{op:(captured/name).read_text() for op,name in [('related','arxiv'),('hnSearch','hn'),('patentSearch','patents')]})
        click('Search sources')
        select('querySources','web',False)
        p.locator('#webQuery').fill('solar cell')
        click('Search')
        p.wait_for_selector('#webResults article')
        assert len(p.locator('#webResults>details').all())==3
        assert all(n.locator('article').count()>0 for n in p.locator('#webResults>details').all())
        assert p.get_by_text('Read PDF',exact=True).count()
        shot('RealResults')
        print('Captured arXiv, Hacker News and Google Patents responses passed')
    print('Four-source defaults, overrides, partial failure, conversation search and discussion attachment passed')
    browser.close()
