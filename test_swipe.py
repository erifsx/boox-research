"""Exercise Chromium's native touch dispatch. Pass the 15-page sample PDF as argv[1]."""
import mimetypes, sys, time
from playwright.sync_api import sync_playwright

def route(r):
    name=r.request.url.split('.net/')[1]
    if name.startswith('papers/'):
        r.fulfill(path=sys.argv[1],content_type='application/pdf')
    else:
        r.fulfill(path='assets/'+name,content_type=mimetypes.guess_type(name)[0])

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport=dict(width=930,height=1240),has_touch=True)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(12000)
    p.route('https://appassets.androidplatform.net/**',route)
    p.add_init_script('window.Ink={request(k,op,data){reply(k,true,data)}}')
    p.goto('https://appassets.androidplatform.net/index.html')
    session=p.context.new_cdp_session(p)
    def click(name):
        p.get_by_role('button',name=name,exact=True).first.click()
    def swipe(dx,dy=0,two=False):
        # Chromium uses event timestamps to distinguish flicks from selection.
        # Fix the duration instead of including test-host scheduling delays.
        begin=time.time()-.16
        def send(kind,t):
            points=[dict(x=465+t*dx,y=560+t*dy+i*120,id=i+1) for i in range(2 if two else 1)]
            session.send('Input.dispatchTouchEvent',dict(type=kind,timestamp=begin+.16*t,touchPoints=[] if kind=='touchEnd' else points))
        send('touchStart',0)
        for i in range(1,9):
            send('touchMove',i/8)
        send('touchEnd',1)
    def check(page):
        p.wait_for_function("""n=>document.querySelector('[data-a=jump]')?.textContent===n+' / 15'
            &&document.querySelector('#viewport').getAttribute('aria-busy')==='false'&&document.querySelector('#marks').width>300&&document.querySelector('#marks').style.visibility!=='hidden'""",arg=page)
        assert not errors,errors
    def edge(x,expected):
        p.touchscreen.tap(x,560)
        check(expected)
    click('Read paper')
    check(1)
    nav=p.locator('#readerNav')
    assert nav.is_hidden() and not p.get_by_text('Read only').count()
    def controls(visible):
        for selector in ['#readerNav','#tools','footer','#ribbon','#zoom','[data-a=light]']:
            assert p.locator(selector).is_visible()==visible,selector
        if not visible:
            assert p.locator('#viewport').bounding_box()['height']==p.viewport_size['height']
    controls(False)
    def pinch(start,end,cancel=False):
        def send(kind,radius):
            points=[dict(x=360+sign*radius,y=520+sign*radius*.5,id=i+1) for i,sign in enumerate([-1,1])]
            session.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=points if radius else []))
        send('touchStart',start)
        for i in range(1,9):send('touchMove',start+(end-start)*i/8)
        send('touchCancel' if cancel else 'touchEnd',0)
        p.wait_for_timeout(100)
    def zoomed(scale,num=1,hidden=True):
        check(num)
        value=p.locator('#zoom').input_value()
        assert abs(float(value)-scale)<.011,(value,scale)
        assert abs(p.locator('#sheet').bounding_box()['width']-930*scale)<11
        controls(not hidden)
        assert nav.is_hidden()==hidden and not p.locator('#passage').count()
        assert p.evaluate('visualViewport.scale')==1
    def center():
        r=p.locator('#sheet').bounding_box()
        return ((360-r['x'])/r['width'],(520-r['y'])/r['height'])
    initial=center()
    pinch(100,175,True)
    zoomed(1)
    pinch(100,175)
    zoomed(1.75)
    assert max(abs(a-b) for a,b in zip(center(),initial))<.005,(center(),initial)
    pinch(100,220)
    zoomed(3)
    pinch(240,60)
    zoomed(1)
    print('Pinch anchor, arbitrary zoom, limits and cancellation passed')
    # Start directly on words with no toolbar action, in both directions.
    x,y,end=p.locator('#marks').evaluate("""el=>{
        const r=el.getBoundingClientRect()
        for(const w of el.words){
            const last=el.words.find(v=>Math.abs(v.top-w.top)<.002&&v.left-w.left>.18)
            if(last&&w.left>.12&&w.top>.1&&w.top<.72)
                return [r.left+(w.left+w.right)*r.width/2,r.top+(w.top+w.bottom)*r.height/2,
                        r.left+(last.left+last.right)*r.width/2]
        }
    }""")
    def drag_text(cancel=False):
        def send(kind,pos):
            session.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[] if pos is None else [dict(x=pos,y=y)]))
        send('touchStart',x)
        for i in range(1,13):
            p.wait_for_timeout(30)
            send('touchMove',x+(end-x)*i/12)
        send('touchCancel' if cancel else 'touchEnd',None)
    drag_text(True)
    assert not p.locator('#passage').count()
    drag_text()
    p.wait_for_selector('#passage')
    assert nav.is_hidden()
    check(1)
    click('Sky')
    click('Remove')
    for kind in ['mouse','pen']:
        for action,pos in [('mousePressed',end),('mouseMoved',x),('mouseReleased',x)]:
            session.send('Input.dispatchMouseEvent',dict(type=action,x=pos,y=y,pointerType=kind,
                button='left',buttons=0 if action=='mouseReleased' else 1))
        p.wait_for_selector('#passage')
        assert nav.is_hidden()
        click('Remove')
    # The same word should allow a quick flick to advance without leaving a mark.
    for kind,offset in [('touchStart',0),('touchMove',-65),('touchMove',-130),('touchEnd',0)]:
        session.send('Input.dispatchTouchEvent',dict(type=kind,
            touchPoints=[] if kind=='touchEnd' else [dict(x=x+offset,y=y)]))
    check(2)
    edge(40,1)
    assert not p.locator('#passage').count()
    print('Direct touch, cancellation, reverse mouse and stylus drags and flick from text passed')
    edge(40,1)
    assert nav.is_hidden()
    edge(465,1)
    controls(True)
    edge(465,1)
    controls(False)
    edge(465,1)
    assert nav.is_visible()
    edge(890,2)
    controls(False)
    edge(40,1)
    for move,delay in [(0,450),(-32,20)]:
        for action,x in [('touchStart',890),('touchMove',890+move),('touchMove',890),('touchEnd',890)]:
            session.send('Input.dispatchTouchEvent',dict(type=action,touchPoints=[] if action=='touchEnd' else [dict(x=x,y=560)]))
            if action=='touchStart':p.wait_for_timeout(delay)
        check(1)
    # With no footer, the entire page now fits on the tall tablet.
    p.set_viewport_size(dict(width=930,height=1030))
    p.wait_for_function("()=>document.querySelector('#viewport').clientHeight===1030")
    controls(False)
    for dx,dy,two in [(220,0,False),(-25,0,False),(-200,150,False),(-230,0,True),(0,-220,False)]:
        swipe(dx,dy,two)
        check(1)
    assert p.locator('#viewport').evaluate('v=>v.scrollTop')>0
    swipe(-260)
    check(2)
    assert nav.is_hidden()
    edge(40,1)
    edge(890,2)
    swipe(270)
    check(1)
    edge(465,1)
    p.locator('#zoom').select_option('1.5')
    p.wait_for_function("()=>document.querySelector('#sheet').clientWidth>1200")
    check(1)
    edge(890,1)
    swipe(-200)
    check(1)
    assert p.locator('#viewport').evaluate('v=>v.scrollLeft')>0
    p.locator('#viewport').evaluate('v=>v.scrollTo(170,260)')
    edge(465,1)
    controls(False)
    p.set_viewport_size(dict(width=930,height=1240))
    p.wait_for_function("()=>document.querySelector('#viewport').clientHeight===1240")
    assert p.locator('#viewport').evaluate('v=>[v.scrollLeft,v.scrollTop]')==[170,260]
    edge(465,1)
    controls(True)
    print('Toolbar toggle and system bar height changes preserve zoomed scroll position')
    p.locator('#zoom').select_option('1')
    p.wait_for_function("()=>document.querySelector('#sheet').clientWidth===930")
    check(1)
    for tool in ['Pen','Highlight']:
        click(tool)
        edge(890,1)
        click('Undo')
        click(tool)
        swipe(-220)
        check(1)
        click('Undo')
    click('Pan')
    click('1 / 15')
    p.locator('#num').fill('15')
    click('Go')
    check(15)
    edge(890,15)
    swipe(-260)
    check(15)
    swipe(260)
    check(14)
    assert nav.is_hidden()
    edge(465,14)
    click('Highlight')
    p.locator('#marks').tap(position={'x':340,'y':810})
    click('Add note')
    p.locator('#author').fill('Sam Lee')
    p.locator('#textOnlyNotes').check()
    click('Save preferences')
    p.locator('#transcript').fill('Keep this note')
    p.wait_for_timeout(400)
    p.locator("#viewport").evaluate("v=>v.scrollTop=0")
    edge(890,14)
    swipe(-240)
    pinch(100,160)
    assert p.locator('#zoom').input_value()=='1'
    assert p.locator('#transcript').input_value()=='Keep this note'
    click('Done')
    p.wait_for_selector('.noteText')
    p.locator('#viewport').evaluate('v=>v.scrollTop=0')
    hidden=nav.is_hidden()
    pinch(100,150)
    zoomed(1.5,14,hidden)
    assert p.locator('.noteText').inner_text()=='Keep this note'
    pinch(180,90)
    zoomed(1,14,hidden)
    swipe(-240)
    check(15)
    swipe(240)
    check(14)
    assert p.locator('.noteText').inner_text()=='Keep this note'
    p.wait_for_timeout(500)
    assert nav.is_hidden()
    p.locator('.noteText').tap(position={'x':10,'y':9})
    p.wait_for_selector('#transcript')
    check(14)
    click('Done')
    p.wait_for_selector('.noteText')
    p.locator('#viewport').evaluate('v=>v.scrollTop=0')
    edge(890,15)
    edge(40,14)
    print('Edge taps, center, drag, long press and note exclusions passed')
    print('Editor and split-page navigation passed')
    print('Touch navigation, boundaries, vertical scroll, zoom, multiple fingers and annotation guards passed')
    browser.close()
