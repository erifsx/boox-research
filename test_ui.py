"""Run with Python Playwright, Chromium, and a local copy of arXiv 1706.03762."""
import sys, pathlib, mimetypes
from playwright.sync_api import sync_playwright
out=pathlib.Path(sys.argv[2])
def handle(route):
    path=route.request.url.split('.net/')[1]
    if path.startswith('papers/'):
        route.fulfill(path=sys.argv[6] if len(sys.argv)>6 and '2209.15001' in path else sys.argv[1],content_type='application/pdf')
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
    def click(title):
        if title in ['Back','Paper chat','Reading preferences','Notebook','Highlight','Next','Prev','Bookmark page','Remove bookmark'] and p.locator('#readerNav[hidden]').count():
            p.wait_for_selector('#viewport[aria-busy=false]')
            p.locator('#viewport').click(position={'x':150,'y':45})
        if title in ['Note','View note','Note preferences','Find notes','Alongside','Split page']:
            click('Notebook')
        p.get_by_role('button',name=title,exact=True).first.click()
    def shot(name):p.wait_for_timeout(210);p.screenshot(path=out/(name+'.png'))
    p.wait_for_selector('article')
    shot('Briefing')
    click('Read paper')
    p.wait_for_selector('canvas[width]:visible')
    p.wait_for_timeout(750)
    shot('Reader')
    assert p.locator('[data-v="-1"]').is_disabled()
    old=p.locator('#viewport').bounding_box()['height']
    assert p.locator('#readerNav').is_hidden()
    p.mouse.click(465,500)
    assert p.locator('#viewport').bounding_box()['height']<old-90
    shot('Tools')
    click('Notebook')
    shot('Notebook')
    click('Close')
    for zoom in ['1.5','1']:
        p.locator('#zoom').select_option(zoom)
        p.wait_for_function("z=>Math.abs(document.querySelector('#sheet').clientWidth-document.querySelector('#viewport').clientWidth*z)<2",arg=float(zoom))
    p.locator('#viewport').evaluate('v=>v.scrollTo(0,0)')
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
    click('Pan')
    p.mouse.click(box['x']+box['width']*.35,box['y']+box['height']*.527)
    click('Add note')
    p.locator('#author').fill('Sam Lee')
    p.locator('#textOnlyNotes').check()
    click('Save preferences')
    p.locator('#transcript').fill('Compare self-attention with recurrence.')
    click('Done')
    shot('Annotated')
    mock="""() => {
      const orig=Ink.request
      window.sent=[]
      Ink.request=(k,op,data)=>{
        if(op==='loginBrowsers')return reply(k,true,JSON.stringify(window.browserList||{}))
        if(op==='cancelLogin'){
            reply(window.waiting,false,'Sign-in stopped. Choose a browser to try again.')
            return reply(k,true,'')
        }
        if(op==='login'){
            window.chosen=JSON.parse(data)
            if(chosen.browser==='test.old'){window.waiting=k;return}
            localStorage.setItem('demoLogin','demo')
        }
        const active=localStorage.getItem('demoLogin')||''
        if(['status','login'].includes(op))return reply(k,true,JSON.stringify({active,accounts:active?[{id:active,label:'Test account'}]:[],welcome:op==='login'}))
        if(op==='models')return reply(k,true,JSON.stringify([{name:'Demo model · simulated',slug:'test'}]))
        if(op==='generate'){
          const {input}=JSON.parse(data)
          window.sent.push(input)
          if(input[0].content.startsWith('Select up to')){
            const critical=JSON.parse(input[1].content).critical
            return reply(k,true,JSON.stringify({picks:critical?
              [{index:2,reason:'Revisits how transformers handle stereo matching. A test in a different setting, rather than a direct refutation.'}]:
              [{index:1,reason:'Uses dilated neighborhoods to expand the receptive field without dense attention over the whole image.'},{index:3,reason:'Explores attention masks for 3D scenes.'}]}))
          }
          if(input.at(-1).content.includes('Find papers'))return reply(k,true,JSON.stringify({search:'attention transformer',critical:input.at(-1).content.includes('challenge')}))
          if(input[1].content.includes('2209.15001v3'))return reply(k,true,'The original Transformer connects positions using self-attention [p. 1]. Dilated Neighborhood Attention Transformer applies attention to selected image neighborhoods at different spacings [2209.15001v3 p. 1]. This is an extension for vision, not a direct test of the translation results.')
          return reply(k,true,input.length===3?'The Transformer uses attention instead of recurrence or convolution to connect tokens. This lets it process a sequence in parallel during training. [p. 1]':'During training, a recurrent network must finish one step before starting the next. Self-attention computes the connections between all positions in one operation. That removes the sequential bottleneck within each layer. [p. 2]')
        }
        orig(k,op,data)
      }
    }"""
    p.evaluate(mock)
    click('Paper chat')
    p.wait_for_selector('text=Continue with ChatGPT')
    shot('Ask')
    click('Continue with ChatGPT')
    p.wait_for_selector('text=No browser found')
    click('Back to accounts')
    p.evaluate('''window.browserList={'test.old':{name:'Old browser',version:'89'},'org.mozilla.firefox':{name:'Firefox',version:'140'}}''')
    click('Continue with ChatGPT')
    p.locator('.loginBrowsers button').first.click()
    click('Cancel sign-in')
    click('Choose browser')
    p.locator('.loginBrowsers button').last.click()
    click('Got it')
    assert p.evaluate('chosen')=={'client':'','browser':'org.mozilla.firefox'}
    print('Missing browser, cancellation, retry, and selected browser dispatch passed')
    p.locator('#question').fill('What is the main idea of this paper?')
    click('Send')
    p.wait_for_selector('text=The Transformer uses attention')
    first=p.evaluate("sent[0]")
    assert 'Attention Is All You Need' in first[1]['content'] and '"page":2' in first[1]['content']
    click('Close')
    click('Next')
    p.wait_for_timeout(600)
    click('Back')
    p.reload()
    p.wait_for_selector('article')
    p.evaluate(mock)
    click('Library')
    shot('Library')
    p.locator('#librarySearch').fill('nonexistent')
    assert p.locator('article').count()==0
    p.locator('#librarySearch').fill('1706.03762')
    assert p.locator('article').count()==1
    click('Continue reading')
    p.wait_for_selector('canvas[width]:visible')
    assert p.locator('[data-a=jump]').inner_text().startswith('2 /')
    click('Paper chat')
    p.wait_for_selector('text=The Transformer uses attention')
    p.locator('#question').fill('Why does that make training faster?')
    click('Send')
    p.wait_for_selector('text=During training, a recurrent')
    sent=p.evaluate('sent[0]')
    assert sent[2]==first[-1] and sent[3]['role']=='assistant' and 'Transformer uses' in sent[3]['content']
    assert 'page 2' in sent[-1]['content']
    shot('Chat')
    if len(sys.argv)>6:
        import json
        p.evaluate("""([related,critical])=>{
            const orig=Ink.request
            Ink.request=(k,op,data)=>{
                if(op!=='related')return orig(k,op,data)
                window.lastQuery=data
                reply(k,true,data.includes('critique')?critical:related)
            }
        }""",[pathlib.Path(a).read_text() for a in sys.argv[4:6]])
        click('Find related papers')
        p.wait_for_selector('#results article')
        assert p.evaluate('lastQuery')=='all:attention AND all:transformer'
        shot('Related')
        click('Critiques & replications')
        p.wait_for_selector('text=Possible critiques')
        assert 'replication' in p.evaluate('lastQuery')
        shot('Critiques')
        click('Related works')
        click('Add')
        p.wait_for_selector('text=Added ✓')
        click('Done')
        click('× Dilated Neighborhood Attention Transformer')
        p.locator('#question').fill('How does this compare to @Dilated')
        shot('Mention')
        click('Dilated Neighborhood Attention Transformer')
        p.wait_for_selector('#sources .chip')
        assert '@[Dilated' in p.locator('#question').input_value()
        shot('Attached')
        click('Send')
        p.wait_for_selector('#log .reply:nth-of-type(6) .citation',timeout=30000)
        refs=json.loads(p.evaluate('sent[1][1].content').split(': ',1)[1])['additional']
        assert refs[0]['id']=='2209.15001v3' and 'Dilated' in refs[0]['pages'][0]['excerpt']
        shot('Compare')
        click('[2209.15001v3 p. 1]')
        p.wait_for_selector('#preview canvas')
        click('Done')
        click('Close')
        click('Paper chat')
        assert p.locator('#sources .chip').count()==1
        click('× Dilated Neighborhood Attention Transformer')
        p.locator('#question').fill('Return to the main paper.')
        click('Send')
        p.wait_for_selector('#log .reply:nth-of-type(8) .citation')
        assert json.loads(p.evaluate('sent[2][1].content').split(': ',1)[1])['additional']==[]
        click('New chat')
        assert p.locator('#log .question').count()==0
        p.locator('#question').fill('Find papers that challenge the efficiency of attention.')
        click('Send')
        p.wait_for_selector('.recommendations article')
        assert 'critique' in p.evaluate('lastQuery')
        shot('Dissent')
        click('History')
        assert p.locator('.thread').count()==2
        shot('History')
        p.locator('.thread').last.click()
        assert p.locator('#log .question').count()==4
        click('Close')
        click('Paper chat')
        assert p.locator('#log .question').count()==4
    click('[p. 1]')
    p.wait_for_timeout(650)
    assert p.locator('[data-a=jump]').inner_text().startswith('1 /')
    assert p.locator('#marks').evaluate("c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x)")
    assert 'recurrence' in p.locator('.noteText').inner_text()
    click('Back')
    click('Briefing')
    p.get_by_role('button',name='Read paper',exact=True).nth(1).click()
    p.wait_for_selector('canvas[width]:visible')
    click('Paper chat')
    assert p.locator('#log .reply').count()==0
    click('Close')
    click('Back')
    if len(sys.argv)>6:
        click('Find papers')
        p.wait_for_selector('#model')
        assert p.locator('#log .question').count()==0
        p.locator('#question').fill('Find papers about efficient attention in vision transformers.')
        click('Send')
        p.wait_for_selector('.recommendations article')
        assert p.locator('#panel').bounding_box()['x']>100
        shot('Discovery')
        click('+ Add to chat')
        p.wait_for_selector('#sources .chip')
        p.locator('#question').fill('What does the first one do differently?')
        click('Send')
        p.wait_for_selector('#log .reply:nth-of-type(4) .citation')
        assert 'Dilated Neighborhood' in p.evaluate('sent.at(-1)[3].content')
        assert '2209.15001v3' in p.evaluate('sent.at(-1)[1].content')
        click('New chat')
        assert p.locator('#sources .chip').count()==0
        click('Close')
        p.reload()
        p.wait_for_selector('article')
        p.evaluate(mock)
        click('Find papers')
        assert p.locator('#log .question').count()==0
        click('History')
        p.locator('.thread').last.click()
        assert p.locator('#sources .chip').count()==1
        # Inactive thread deletion, cancellation and active-thread retention.
        click('History')
        p.locator('.threadRow .danger').first.click()
        click('Cancel')
        assert p.locator('.threadRow').count()==2
        p.locator('.threadRow .danger').first.click()
        click('Delete conversation')
        assert p.locator('.threadRow').count()==1
        click('Done')
        assert p.locator('#sources .chip').count()==1
        click('New chat')
        p.locator('#question').fill('Unsaved draft')
        click('History')
        assert p.locator('[data-a=removeDevice]').count()==0
        click('Delete all main-page chats')
        shot('DeleteMain')
        click('Delete all')
        assert p.evaluate("!Object.keys(localStorage).some(k=>k.startsWith('discovery'))")
        assert p.evaluate("Object.keys(localStorage).some(k=>k.startsWith('chat:'))")
        p.locator('#question').fill('Keep my main chat draft')
        p.evaluate("localStorage.setItem('chat:2209.15001v3:draft',JSON.stringify('Keep other paper'))")
        click('Close')
        click('Library')
        p.locator('article').filter(has_text='Attention Is All You Need').get_by_role('button',name='Continue reading').click()
        p.wait_for_selector('canvas[width]:visible')
        click('Paper chat')
        assert p.locator('#log .question').count()==4
        click('Delete chat')
        click('Delete conversation')
        assert p.locator('#log .question').count()==1
        click('History')
        click('Delete all chats for this paper')
        click('Cancel')
        assert p.locator('[data-a=removeDevice]').count()==0
        click('Delete all chats for this paper')
        shot('DeletePaper')
        click('Delete all')
        assert p.locator('#log .question').count()==0
        assert p.evaluate("!Object.keys(localStorage).some(k=>k.startsWith('chat:1706.03762'))")
        assert p.evaluate("JSON.parse(localStorage.getItem('chat:2209.15001v3:draft'))")=='Keep other paper'
        assert p.evaluate("JSON.parse(localStorage.getItem('discovery:draft'))")=='Keep my main chat draft'
        click('Close')
        assert 'recurrence' in p.locator('.noteText').inner_text()
        click('Back')
        assert p.locator('article').count()>=2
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
