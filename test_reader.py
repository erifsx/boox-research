"""Exercise the actual reader with a synthetic HTML book and a PDF."""
import sys,pathlib,mimetypes,base64
from playwright.sync_api import sync_playwright
pdf,out=map(pathlib.Path,sys.argv[1:])
out.mkdir(parents=True,exist_ok=True)
book="""<h1>Reading the night sky</h1><p>At first light the observatory opens its shutters. From the valley the telescope looks motionless, but its mirror is already tracking a distant star.</p>
<p>Astronomers measure the light arriving from a star over time. A small, regular dip in brightness can reveal a planet passing across its face.</p>
<p>The depth of the dip tells us how much of the star the planet covers. Its timing gives us a second clue. Each return marks another orbit.</p>
<p>To confirm a discovery, observers compare measurements from different nights. They watch for changes in the star itself and check nearby stars for the same pattern.</p>"""
book+="""<p>The most useful comparison may be a star that does nothing at all. If both stars dim together, a thin cloud or a change in the instrument could explain the signal.</p>
<p>When the sky clears, the work shifts to a plot of brightness against time. A transit leaves a shallow trough with a beginning, a flat stretch and an end. The shape of each edge records the planet crossing the limb of its star.</p>
<p>How often do we need to look? A planet with a short year may cross the star several times in one observing season. A more distant world can take years to return.</p>
<p>Between transits the star holds other clues. Gravity draws it into a small orbit of its own. We can detect the motion as a shift in the wavelengths of familiar lines in the spectrum.</p>
<p>The shift is strongest when the star is moving directly toward us or away from us. Combined with the tilt of the orbit, it helps us estimate the mass of the planet.</p>
<p>By dawn the dome is quiet. The night ends with a handful of measurements and a prediction for the next visit. On the calendar above the desk, someone has already circled the date.</p>"""
def route(r):
    name=r.request.url.split('.net/')[1]
    if name.startswith('papers/'):r.fulfill(path=pdf,content_type='application/pdf')
    elif name=='selected.pdfn':r.fulfill(body=book.encode(),content_type='application/octet-stream')
    else:r.fulfill(path='assets/'+name,content_type=mimetypes.guess_type(name)[0])
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport=dict(width=840,height=1200),device_scale_factor=2,has_touch=True)
    p.set_default_timeout(8000)
    p.on('pageerror',lambda e: print('ERROR',e))
    p.route('https://appassets.androidplatform.net/**',route)
    p.add_init_script("""localStorage.setItem('pdfnAuthor',JSON.stringify('Sam Lee'))
    window.Ink={request(k,op,data){
      if(op==='pick')data='Field Notes.html'
      if(op==='export'){window.chunks=[];window.finished=false}
      if(op==='chunk'){if(data)chunks.push(data);else document.body.insertAdjacentHTML('beforeend','<i id=exportComplete></i>')}
      reply(k,true,data)
    }}""")
    p.goto('https://appassets.androidplatform.net/index.html')
    def click(title):
        if title in ['Back','Paper chat','Reading preferences','Notebook','Highlight','Next','Prev','Bookmark page','Remove bookmark'] and p.locator('#readerNav[hidden]').count():
            p.wait_for_selector('#viewport[aria-busy=false]')
            p.locator('#viewport').click(position={'x':150,'y':45})
        p.get_by_role('button',name=title,exact=True).first.click()
    def ready():p.wait_for_selector('#viewport[aria-busy=false]')
    def shot(name):p.wait_for_timeout(230);p.screenshot(path=out/(name+'.png'))
    def mark(word,count):
        click('Highlight')
        loc=p.locator('#marks')
        a,b=loc.evaluate("""(el,args)=>{const words=el.words,i=words.findIndex(w=>w.text===args[0]);return [words[i],words[i+args[1]]]}""",[word,count])
        r=loc.bounding_box()
        for w in [a,b]:
            p.mouse.move(r['x']+r['width']*(w['left']+w['right'])/2,r['y']+r['height']*(w['top']+w['bottom'])/2,steps=6)
            if w==a:p.mouse.down()
        p.mouse.up()
    def apply():
        click('Apply')
        p.wait_for_selector('#panel',state='hidden',timeout=30000)
        ready()
    click('Library');click('Import file');ready()
    click('Reading preferences');click('Aa Serif')
    p.locator('#size').evaluate('e=>{e.value=16;e.dispatchEvent(new Event("input"))}')
    apply()
    click('Notebook');click('Note preferences')
    assert not p.locator('#textOnlyNotes').is_checked()
    shot('Preferences')
    p.locator('#textOnlyNotes').check();click('Save preferences')
    click('Bookmark page')
    mark('Astronomers',9)
    click('Sky');shot('Passage')
    click('Add note');p.locator('#transcript').fill('How does the orbital period affect the number of dips we can observe?')
    click('Done');p.locator('#viewport').evaluate('v=>v.scrollTop=0')
    shot('Notes')
    click('Reading preferences');shot('Type')
    click('Wide');click('Open')
    p.locator('#size').evaluate('e=>{e.value=21;e.dispatchEvent(new Event("input"))}')
    apply()
    p.wait_for_selector('.inkNote')
    shot('Reflow')
    click('Next');ready();click('Bookmark page');click('Notebook');click('Bookmarks');shot('Bookmarks')
    click('Page 1');ready();click('Remove bookmark')
    click('Notebook');click('Export');click('Export PDFN')
    p.wait_for_selector('#exportComplete',state='attached',timeout=20000)
    (out/'book.pdfn').write_bytes(b''.join(base64.b64decode(c) for c in p.evaluate('chunks')))
    click('Back');p.reload();click('Library');click('Continue reading');ready()
    assert p.locator('.noteText').inner_text().startswith('How does the orbital')
    assert p.locator('#readerNav').is_hidden()
    shot('Reading')
    p.touchscreen.tap(420,160)
    assert p.locator('#readerNav').is_visible()
    shot('Navigation')
    p.touchscreen.tap(420,320)
    assert p.locator('#readerNav').is_hidden()
    click('Notebook');click('Highlights')
    assert p.locator('[data-a=locate]').count()==1
    p.locator('[data-a=locate]').click()
    p.wait_for_selector('[data-a=color]')
    assert p.locator('[data-a=removeHighlight]').count()==0
    click('Rose')
    click('Close highlight actions')
    click('Notebook');click('Bookmarks')
    assert p.locator('[data-a=bookPage]').count()==1
    click('Page 2');ready();click('Remove bookmark')
    click('Reading preferences')
    assert p.locator('#size').input_value()=='21'
    click('Close')
    print('Reflow, highlight, typed note, bookmark navigation and export passed')
    click('Notebook');click('Note preferences')
    assert p.locator('#textOnlyNotes').is_checked()
    p.locator('#textOnlyNotes').uncheck();click('Save preferences')
    click('Back');click('Briefing');click('Read paper');ready()
    assert not p.locator('.typeButton').count()
    mark('Attention',3);click('Gold');click('Add note')
    pad=p.locator('.writingPad');pad.wait_for();p.wait_for_timeout(350)
    box=pad.bounding_box()
    p.mouse.move(box['x']+40,box['y']+40);p.mouse.down();p.mouse.move(box['x']+85,box['y']+70,steps=5);p.mouse.up()
    click('Finish in margin')
    p.wait_for_selector('.noteColumn path')
    shot('PDF')
    print('Fixed PDF highlight and margin ink passed')
    click('Notebook');click('Note preferences')
    p.locator('#textOnlyNotes').check();click('Save preferences')
    p.locator('.noteColumn .noteActions').click();click('Expand')
    assert p.locator('.writing .writingPad path').count()
    click('Done')
    click('Notebook');click('Note preferences')
    p.locator('#author').fill('New reader');click('Save preferences')
    p.locator('.noteColumn .noteActions').click();click('Reply')
    p.wait_for_selector('.writing #transcript')
    assert not p.locator('.writing .writingPad').count()
    print('Original ink preserved and reply follows the new author preference')
    browser.close()
