"""Exercise actual PDFN WebView code. Mock Android file transport and plan inference."""
import base64, mimetypes, pathlib, sys
from playwright.sync_api import sync_playwright
source=pathlib.Path(sys.argv[1])
out=pathlib.Path(sys.argv[2])
out.mkdir(exist_ok=True,parents=True)
def route(r):
    path=r.request.url.split('.net/')[1]
    if path.startswith('papers/'): r.fulfill(path=source,content_type='application/pdf')
    elif path=='selected.pdfn':r.fulfill(path=out/'1706.03762.pdfn',content_type='application/octet-stream')
    else:r.fulfill(path='assets/'+path,content_type=mimetypes.guess_type(path)[0])
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport=dict(width=930,height=1240),has_touch=True,device_scale_factor=2)
    p.set_default_timeout(18000)
    p.on('pageerror',lambda e:print('Error:',e))
    p.on('dialog',lambda d:(print(d.message),d.dismiss()))
    p.route('https://appassets.androidplatform.net/**',route)
    p.add_init_script("""window.Ink={request(k,op,data){
      if(op==='status')data='{"active":"test"}'
      if(op==='models')data='[{"slug":"test"}]'
      if(op==='generate'){
         if(!JSON.parse(data).input[0].content[1].image_url.startsWith('data:image/png'))throw Error('Missing ink')
         data='Why attention? Why not RNN?'
      }
      if(op==='export'){window.filename=data;window.chunks=[];window.finished=false}
      if(op==='chunk'){if(data)chunks.push(data);else window.finished=true}
      reply(k,true,data)
    }}""")
    p.goto('https://appassets.androidplatform.net/index.html')
    def click(title):
        if title in ['Back','Paper chat','Reading preferences','Notebook','Highlight','Next','Prev','Bookmark page','Remove bookmark'] and p.locator('#readerNav[hidden]').count():
            p.wait_for_selector('#viewport[aria-busy=false]')
            p.locator('#viewport').click(position={'x':150,'y':45})
        if title in ['Export','Note preferences','Find notes','Alongside','Split page']:
            click('Notebook')
        if title in ['Expand','Show in margin','Reply','Edit text','Show inline']:
            p.locator('.inkNote').filter(has=p.get_by_text(title,exact=True)).first.locator('.noteActions').click()
        p.get_by_role('button',name=title,exact=True).first.click()
    def shot(name):p.wait_for_timeout(300);p.screenshot(path=out/(name+'.png'))
    def draw(points):
        box=p.locator('.writingPad').first.bounding_box()
        for i,(x,y) in enumerate(points):
            p.mouse.move(box['x']+x*box['width']/1000,box['y']+y*box['width']/1000,steps=3 if i else 1)
            if i==0:p.mouse.down()
        p.mouse.up()
    click('Read paper')
    p.wait_for_selector('#paper[width]')
    p.wait_for_selector('#viewport[aria-busy=false]')
    columns='--columns' in sys.argv # arXiv 2612.19037v1
    if not columns:click('Highlight')
    box=p.locator('#marks').bounding_box()
    if columns:
        p.mouse.move(box['x']+box['width']*.10,box['y']+box['height']*.394)
        p.mouse.down()
        p.mouse.move(box['x']+box['width']*.42,box['y']+box['height']*.44,steps=6)
        p.mouse.up()
    else:p.mouse.click(380,box['y']+box['height']*.47)
    click('Add note')
    p.locator('#author').fill('Alex Chen')
    assert not p.locator('#localInk').is_checked()
    assert p.get_by_role('radio',name='Plain').is_checked()
    if '--guides' in sys.argv:
        p.get_by_role('radio',name='Dotted').check()
        shot('Guides')
    click('Save preferences')
    p.wait_for_selector('.writingPad')
    p.wait_for_timeout(250)
    if '--guides' in sys.argv:
        pad=p.locator('.writingPad')
        viewport=p.locator('#viewport')
        def top():return viewport.evaluate('e=>e.scrollTop')
        def surface():return pad.evaluate('e=>getComputedStyle(e).backgroundImage')
        assert 'radial-gradient' in surface()
        # A deliberate pen-down pause must not select the nearby field label.
        session=p.context.new_cdp_session(p)
        box=pad.bounding_box()
        for action,x,y in [('touchStart',50,20),('touchMove',50,88),('touchMove',105,88),('touchEnd',0,0)]:
            points=[] if not x else [dict(x=box['x']+x,y=box['y']+y)]
            session.send('Input.dispatchTouchEvent',dict(type=action,touchPoints=points))
            if action=='touchStart':p.wait_for_timeout(650)
        assert not p.evaluate('window.getSelection().toString()')
        assert pad.locator('path').first.evaluate('path=>path.getTotalLength()>90')
        assert p.locator('#transcript').evaluate('e=>getComputedStyle(e).userSelect')=='text'
        shot('Dotted')
        click('Done')
        assert surface()=='none'
        click('Note preferences')
        assert p.get_by_role('radio',name='Dotted').is_checked()
        p.get_by_role('radio',name='Solid').check()
        click('Save preferences')
        click('Expand')
        p.wait_for_timeout(400)
        assert 'linear-gradient' in surface()
        shot('Solid')
        start=top()
        box=pad.bounding_box()
        view=viewport.bounding_box()
        x=box['x']+160
        bottom=view['y']+view['height']-32
        p.mouse.move(x,box['y']+90)
        p.mouse.down()
        p.mouse.move(x+20,bottom,steps=35)
        grown=pad.bounding_box()
        assert grown['height']>box['height']+150 and abs(grown['y']-box['y'])<1
        assert top()==start
        p.mouse.up()
        p.wait_for_timeout(900)
        p.mouse.move(x+50,bottom)
        p.mouse.down()
        p.wait_for_timeout(1350)
        assert top()==start
        p.mouse.up()
        p.wait_for_timeout(1450)
        assert top()==start
        p.wait_for_timeout(850)
        assert 100<=top()-start<=127,(top(),start)
        print('Pad grew under pen, stayed still during stroke and advanced after pause',top()-start)
        p.mouse.click(x,bottom)
        viewport.evaluate('v=>v.scrollBy(0,-40)')
        adjusted=top()
        p.wait_for_timeout(2300)
        assert top()==adjusted
        p.mouse.click(x,bottom)
        click('Done')
        p.wait_for_timeout(300)
        closed=top()
        p.wait_for_timeout(2100)
        assert top()==closed
        click('Note preferences')
        p.get_by_role('radio',name='Plain').check()
        click('Save preferences')
        click('Expand')
        assert surface()=='none'
        print('Guide styles, manual scroll and closing editor passed')
        browser.close()
        sys.exit(0)
    if '--timing' in sys.argv:
        p.evaluate('''()=>{
          window.calls=[]
          const base=Ink.request
          document.addEventListener('pointerup',e=>{if(e.target.closest('.writingPad'))window.up=performance.now()},true)
          Ink.request=(k,op,data)=>{
            if(op==='status'&&window.signedOut)return reply(k,true,'{}')
            if(op==='generate'||op==='offlineInk'){
              calls.push({op,delay:performance.now()-up})
              if(window.hold){window.resume=()=>reply(k,true,'stale');return}
              if(op==='generate'&&window.failed)return reply(k,false,'Unavailable')
              return reply(k,true,op==='generate'?'new':'local')
            }
            base(k,op,data)
          }
        }''')
        field=p.locator('#transcript')
        draw([(32,20),(38,42)])
        p.wait_for_timeout(600)
        draw([(50,32),(72,35)])
        p.wait_for_timeout(600)
        assert p.evaluate('calls.length')==0
        p.wait_for_function("()=>calls.length===1")
        assert field.input_value()=='new'
        field.fill('Corrected.')
        draw([(118,27),(135,55)])
        click('Done')
        p.wait_for_function("()=>document.querySelector('.noteText')?.textContent==='Corrected. new'")
        click('Expand')
        p.wait_for_timeout(400)
        p.evaluate('window.hold=true')
        draw([(155,30),(161,49)])
        p.wait_for_function('()=>window.resume!==undefined')
        field.fill('Correction while waiting.')
        p.evaluate('resume();window.hold=false;window.signedOut=true')
        assert field.input_value()=='Correction while waiting.'
        draw([(192,36),(199,46)])
        p.wait_for_function("()=>calls.length===4")
        assert field.input_value()=='Correction while waiting. local'
        p.evaluate('window.signedOut=false;window.failed=true')
        draw([(213,35),(221,49)])
        p.wait_for_function('()=>calls.length===6')
        assert field.input_value()=='Correction while waiting. local local'
        calls=p.evaluate('calls')
        assert [x['op'] for x in calls]==['generate']*3+['offlineInk','generate','offlineInk'],calls
        assert all(999 <= x['delay'] < 1800 for x in calls),calls
        print('Timer reset, Done, incremental recognition, late correction, signed-out and failed-provider fallback passed',calls)
        browser.close()
        sys.exit(0)
    def write(text):
        paths={'W':[[[0,0],[6,47],[19,13],[25,47],[43,0]]],
        'R':[[[0,48],[2,1],[16,0],[22,6],[21,16],[16,21],[1,22],[10,23],[23,47]]],
        'N':[[[1,47],[1,1],[22,47],[23,0]]],
        'h':[[[2,0],[0,47],[7,25],[13,22],[17,25],[17,45],[22,47]]],
        'y':[[[2,22],[4,41],[8,45],[18,27],[21,21],[15,56],[5,67],[1,61],[9,54],[24,42]]],
        'a':[[[17,26],[10,21],[3,28],[1,40],[5,46],[12,41],[18,25],[16,43],[22,47]]],
        't':[[[13,6],[7,43],[10,47],[18,41]],[[0,23],[22,20]]],
        'e':[[[0,35],[13,32],[17,26],[13,21],[5,25],[1,37],[4,45],[13,47],[22,40]]],
        'n':[[[4,22],[1,46],[10,25],[15,22],[18,26],[17,42],[23,46]]],
        'i':[[[8,23],[5,44],[8,46],[13,40]],[[10,10],[10,13]]],
        'o':[[[12,21],[5,24],[1,34],[3,44],[9,46],[17,41],[19,28],[12,21],[11,27],[23,29]]],
        '?':[[[2,9],[9,2],[18,1],[24,7],[23,14],[10,26],[10,33]],[[10,44],[10,47]]]}
        x=35
        for i,char in enumerate(text):
            for line in paths.get(char,[]):draw([(x+a+b*-.12,25+b+i%3) for a,b in line])
            x+=49 if char=='W' else 27
    def export(which):
        p.evaluate('window.finished=false')
        click('Export')
        click(which)
        p.wait_for_timeout(100)
        for _ in range(300):
            if p.evaluate('window.finished'): break
            if 'Preparing' not in p.locator('#status').inner_text(): print(p.locator('#status').inner_text())
            p.wait_for_timeout(100)
        assert p.evaluate('window.finished')
        f=out/p.evaluate('filename')
        f.write_bytes(b''.join(base64.b64decode(c) for c in p.evaluate('chunks')))
        print(f, f.stat().st_size)
        return f
    if columns:
        print(p.locator('.fragment').evaluate_all('els=>els.map(e=>[e.width,e.height,e.dataset.left])'))
        assert .44<p.locator('.writingPad').bounding_box()['width']/box['width']<.56
        pad=p.locator('.writingPad').bounding_box()
        p.mouse.move(pad['x']+30,pad['y']+24)
        p.mouse.down()
        p.mouse.move(pad['x']+100,pad['y']+60,steps=30)
        assert not p.locator('.writingPad path').count()
        assert p.eval_on_selector('.liveInk canvas', '''c=>c.getContext('2d')
            .getImageData(0,0,c.width,c.height).data.some(x=>x!==0)''')
        p.mouse.up()
        assert p.locator('.writingPad path').count()==1
        p.locator('[data-a=inkUndo]').click()
        write('Why?')
        p.locator('#transcript').fill('Why?')
        click('Done')
        p.wait_for_selector('.noteText')
        p.eval_on_selector('#viewport','v=>v.scrollTop=115')
        if p.locator('#readerNav').is_visible():p.mouse.click(660,310)
        p.wait_for_selector('#readerNav[hidden]',state='attached')
        shot('Columns')
        assert p.locator('.fragment[data-left="0"]').count()>=2
        assert p.locator('.inkNote').bounding_box()['width']<box['width']*.56
        export('Export PDFN')
        export('Rendered PDF')
        other=p.locator('.fragment:not([data-left="0"])').bounding_box()
        p.mouse.move(other['x']+other['width']*.34,other['y']+70)
        p.mouse.down()
        p.mouse.move(other['x']+other['width']*.65,other['y']+88,steps=5)
        p.mouse.up()
        click('Add note')
        p.wait_for_selector('.writing')
        assert p.locator('.writing').bounding_box()['x']>=box['width']*.45
        assert p.locator('.inkNote').first.bounding_box()['x']<box['width']*.1
        print('Live trail, vector commit, left note and right-column coordinates passed')
        browser.close()
        sys.exit(0)
    write('Why attention? Why not RNN?')
    before=p.locator('.writingPad').bounding_box()['height']
    draw([(35,221),(78,235),(119,212)])
    assert p.locator('.writingPad').bounding_box()['height']>before+80
    shot('Writing')
    click('Done')
    p.wait_for_selector('.noteText')
    p.wait_for_function("""()=>document.querySelector('.noteText')?.textContent==='Why attention? Why not RNN?'""")
    click('Expand')
    assert p.locator('.writingPad').bounding_box()['height']>before
    p.locator('#transcript').fill('Why attention? Compare parallel training with recurrence.')
    click('Done')
    p.wait_for_selector('.noteText')
    p.wait_for_timeout(4300)
    click('Show in margin')
    assert p.locator('.noteColumn .inkNote').count()==1
    click('Expand')
    assert p.locator('.writing .writingPad path').count()>10
    click('Finish inline')
    p.wait_for_selector('.noteBody .noteText')
    click('Alongside')
    p.locator('#viewport').evaluate('v=>v.scrollTop=0')
    shot('Alongside')
    click('Split page')
    p.locator('#viewport').evaluate('v=>v.scrollTop=200')
    shot('Inline')
    click('Find notes')
    p.locator('#findNote').fill('recurrence')
    assert p.locator('#noteHits button').count()==1
    p.locator('#noteHits button').click()
    p.wait_for_selector('.noteText')
    assert export('Original PDF').read_bytes()==source.read_bytes()
    export('Export PDFN')
    export('Rendered PDF')
    click('Back')
    click('Library')
    click('Import file')
    p.wait_for_selector('.noteText',timeout=30000)
    assert 'recurrence' in p.locator('.noteText').inner_text()
    assert p.locator('.writingPad path').count()>10
    p.reload()
    click('Library')
    click('Continue reading')
    p.wait_for_selector('.noteText')
    assert 'Alex Chen' in p.locator('.inkNote').inner_text()
    click('Note preferences')
    p.locator('#author').fill('Sam Lee')
    click('Save preferences')
    click('Reply')
    p.locator('#transcript').fill('Alternative explanation from the second author.')
    click('Done')
    p.wait_for_selector('.inkNote:nth-of-type(2) .noteText')
    assert 'Alex Chen' in p.locator('.inkNote').first.inner_text()
    assert 'Sam Lee' in p.locator('.inkNote').last.inner_text()
    shot('Authors')
    p.locator('.noteActions').first.click()
    p.locator('.inkNote').first.get_by_text('Show in margin',exact=True).click()
    assert 'Alex Chen' in p.locator('.noteColumn').inner_text()
    assert 'Sam Lee' in p.locator('.noteBody').inner_text()
    p.locator('#viewport').evaluate('v=>v.scrollTop=35')
    shot('Mixed')
    select=p.locator('.marginSize select')
    measure=lambda:p.locator('.noteColumn .writingPad').evaluate('el=>el.viewBox.baseVal.height')
    medium=measure()
    p.locator('.noteColumn .noteActions').click()
    select.select_option('original')
    assert measure()<medium
    p.locator('.noteColumn .noteActions').click()
    select.select_option('small')
    assert measure()<medium
    p.locator('.noteColumn .noteActions').click()
    select.select_option('large')
    assert measure()>medium
    p.locator('#viewport').evaluate('v=>v.scrollTop=35')
    shot('Reflow')
    export('Export PDFN')
    p.reload()
    click('Library')
    click('Continue reading')
    p.wait_for_selector('.noteColumn .writingPad')
    assert 'Alex Chen' in p.locator('.noteColumn').inner_text()
    assert 'Sam Lee' in p.locator('.noteBody').inner_text()
    assert select.input_value()=='large'
    click('Show inline')
    assert p.locator('.noteBody .inkNote').count()==2
    p.locator('.noteActions').last.click()
    p.locator('.inkNote').last.get_by_text('Expand',exact=True).click()
    click('Finish in margin')
    p.wait_for_selector('.noteColumn .noteText')
    assert 'Sam Lee' in p.locator('.noteColumn').inner_text()
    print('PDFN round trip and multiple authors passed')
    # Type at an arbitrary anchor, then round trip between Android and Node.
    import subprocess, json
    click('Note preferences')
    assert not p.locator('#textOnlyNotes').is_checked()
    p.locator('#textOnlyNotes').check()
    click('Save preferences')
    click('Highlight')
    p.locator('.fragment').first.click(position={'x':100,'y':80})
    click('Add note')
    p.wait_for_selector('.writing #transcript')
    assert p.locator('.writing .writingPad').count()==0
    p.locator('#transcript').fill('Check sequence length in Table 1.')
    click('Done')
    p.wait_for_selector('.noteBody .noteText')
    click('Edit text')
    assert p.locator('#transcript').input_value().startswith('Check sequence')
    p.locator('#transcript').fill('Compare memory use across sequence lengths.')
    click('Finish in margin')
    p.wait_for_selector('.noteColumn .noteText:text("Compare memory")')
    book=export('Export PDFN')
    def cli(*args,stdin=None):
        return subprocess.run(['node','cli/pdfn.mjs',*args],input=stdin,text=True,capture_output=True,check=True).stdout
    notes=json.loads(cli('notes',book))['notes']
    typed=next(n for n in notes if n.get('kind')=='text')
    assert not typed['strokes'] and typed['text'].startswith('Compare memory')
    updated=out/'updated.pdfn'
    cli('edit',book,updated,typed['id'],'-',stdin='Memory use rises with sequence length.\nCheck the crossover point.')
    assert 'crossover' in cli('search',updated,'crossover')
    original=out/'original.pdf'
    cli('original',updated,original)
    assert original.read_bytes()==source.read_bytes()
    assert json.loads(cli('notes',updated))['notes'][0]['strokes']==notes[0]['strokes']
    # Use a clean document for the desktop example.
    clean=out/'clean.pdfn'
    example=out/'Attention Is All You Need.pdf'
    example.write_bytes(source.read_bytes())
    cli('import',example,clean)
    first=out/'typed.pdfn'
    cli('add',clean,first,'1','0.42','side','Sam Lee','Why does self-attention train faster? Each token can attend to the others in parallel.')
    selected=out/'1706.03762.pdfn'
    selected.unlink()
    cli('add',first,selected,'1','0.51','inline','Sam Lee','Compare the cost of attention with recurrence in Table 1.')
    click('Back')
    click('Library')
    click('Import file')
    p.wait_for_selector('.noteBody .noteText')
    assert 'parallel' in p.locator('.noteColumn .noteText').inner_text()
    p.locator('#viewport').evaluate('v=>v.scrollTop=0')
    shot('TextNotes')
    assert p.locator('.bar').is_hidden()
    assert p.locator('.noteActions:visible').count()==2
    shot('HiddenNavNotes')
    click('Edit text')
    assert 'Table 1' in p.locator('#transcript').input_value()
    assert p.locator('.writing .writingPad').count()==0
    print('Text-only reader and desktop interchange passed')
    browser.close()
