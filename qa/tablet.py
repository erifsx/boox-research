"""Exercise the unmodified APK on a disposable tablet through the Android UI."""
import re,time,traceback,subprocess
import xml.etree.ElementTree as ET
from pathlib import Path
import uiautomator2 as u2
d=u2.connect()
pkg='io.erifsx.folioink'
out=Path('results')
def adb(*args):return subprocess.check_output(['adb',*args],text=True).strip()
def tree():return ET.fromstring(d.dump_hierarchy())
def labels(root):
    return [n.get('text') or n.get('content-desc') for n in root.iter('node') if n.get('text') or n.get('content-desc')]
def shot(name):
    time.sleep(.65)
    d.screenshot(str(out/(name+'.png')))
    root=tree()
    ET.ElementTree(root).write(out/(name+'.xml'))
    print(name,labels(root)[:38])
def find(pattern,wait=7):
    until=time.time()+wait
    while True:
        root=tree()
        for n in root.iter('node'):
            if re.fullmatch(pattern,n.get('text',''),re.I) or re.fullmatch(pattern,n.get('content-desc',''),re.I):
                return n
        if time.time()>until:raise AssertionError((pattern,labels(root)[:25]))
        time.sleep(.35)
def tap(pattern,wait=7):
    n=find(pattern,wait)
    l,t,r,b=map(int,re.findall(r'\d+',n.get('bounds')))
    print('tap',pattern,l,t,r,b)
    d.click((l+r)//2,(t+b)//2)
    time.sleep(.45)
def launch():
    d.app_stop(pkg)
    adb('shell','am','start','-W','-n',pkg+'/.Main')
    time.sleep(2)
def run(name,fn):
    print('BEGIN',name)
    try:
        fn()
        print('PASS',name)
    except Exception:
        traceback.print_exc()
        shot(name+'-failed')
        print('FAIL',name)
def home():
    launch()
    shot('briefing')
    tap('cs.CL')
    find('1 paper')
    tap('All topics')
    tap('Find papers')
    shot('discovery')
    find('Continue with ChatGPT')
    tap('Close')
    tap('Library')
    shot('empty')
def load():
    launch()
    tap('Library')
    tap('Import PDFN')
    shot('picker')
    try:tap('Sample.pdfn',2)
    except AssertionError:
        tap('Show roots|Show navigation drawer|Navigate up')
        tap('Downloads')
        tap('Sample.pdfn')
    find('1 / 4',15)
    shot('reader')
def swipe(left=True,y=1050):
    x=1050 if left else 550
    d.swipe(x,y,1600-x,y,.26)
    time.sleep(.6)
def nav():
    find('1 / 4')
    swipe()
    find('2 / 4')
    tap('Reading mode')
    swipe(False)
    find('1 / 4')
    shot('focus')
    tap('Reading mode')
    tap('Next')
    find('2 / 4')
    tap('Prev')
    tap('Pen')
    swipe()
    find('1 / 4')
    tap('Highlight')
    d.swipe(140,730,890,730,.5)
    shot('ink')
    tap('Undo')
    tap('Pan')
    tap('Paper chat')
    shot('paper-chat')
    find('Continue with ChatGPT')
    tap('Close')
def typed():
    tap('Text note')
    shot('author')
    d(className='android.widget.EditText').click()
    d.send_keys('Sam',clear=True)
    tap('Save preferences')
    d.click(690,890)
    time.sleep(.8)
    shot('editor')
    d.send_keys('Compare the baseline',clear=True)
    tap('Finish in margin')
    find('Compare the baseline')
    shot('margin')
    tap('Notebook')
    tap('Find notes')
    find('.*Compare the baseline.*')
    tap('Close')
def export():
    tap('Export')
    tap('Export PDFN')
    shot('export')
    tap('SAVE')
    time.sleep(2)
    print(adb('shell','ls','-l','/sdcard/Download'))
def persist():
    launch()
    tap('Library')
    shot('library')
    tap('Continue reading')
    find('Compare the baseline')
    adb('shell','settings','put','system','user_rotation','1')
    time.sleep(2)
    shot('landscape')
    find('Compare the baseline')
    adb('shell','settings','put','system','user_rotation','0')
def live():
    launch()
    tap('Read paper')
    find('1 / 15|Server returned .*|.*[Ee]rror.*',65)
    find('1 / 15',1)
    shot('arxiv')
def feed():
    launch()
    tap('Refresh')
    find('Latest papers|Server returned .*|.*[Ee]rror.*',65)
    find('Latest papers',1)
    shot('latest')
def reopen():
    launch()
    tap('Library')
    tap('Continue reading')
    find('Paper chat')
def write_ink():
    reopen()
    tap('Next')
    find('2 / 4')
    tap('Inline note')
    d.click(600,1070)
    time.sleep(1)
    shot('writing')
    n=find('Done')
    bottom=int(re.findall(r'\d+',n.get('bounds'))[3])
    y=bottom+100
    for a,b,c,e in [(180,0,180,120),(180,0,265,0),(180,60,245,60),(305,0,305,120)]:
        d.swipe(a,y+b,c,y+e,.24)
    shot('handwriting')
    tap('Finish in margin')
    find('Show inline')
    shot('handwriting-margin')
    tap('Show inline')
    tap('Expand')
    find('More room')
    tap('More room')
    tap('Done')
    find('Show in margin')
def zoom():
    reopen()
    tap('Fit width')
    tap('150%')
    shot('zoom')
    swipe()
    find('150%')
    tap('150%')
    tap('Fit width')
    find('Fit width')
def export_files():
    reopen()
    for action in ['Original PDF','Rendered PDF','Export PDFN']:
        tap('Export')
        tap(action)
        find('SAVE',15)
        shot(action.replace(' ',''))
        tap('SAVE')
        time.sleep(2)
        find('Paper chat')
    names=adb('shell','ls','-1','/sdcard/Download').splitlines()
    print('Downloads',names)
    for name in names:
        if name.startswith('pdfn-'):
            adb('pull','/sdcard/Download/'+name,str(out/name))
    originals=list(out.glob('pdfn-*.pdf'))
    assert any(p.read_bytes()==Path('Sample.pdf').read_bytes() for p in originals)
    assert any(p.read_bytes()!=Path('Sample.pdf').read_bytes() for p in originals)
    book=next(out.glob('pdfn-*.pdfn'))
    import json
    obj=json.loads(subprocess.check_output(['node','cli/pdfn.mjs','notes',str(book)]))
    print('Exported notes',[(n['page'],len(n['strokes']),n['text']) for n in obj['notes']])
    assert any(n['text']=='Compare the baseline' for n in obj['notes'])
    assert any(n['strokes'] for n in obj['notes'])
print(d.info)
for fn in [home,load,nav,typed,persist,write_ink,zoom,export_files,live,feed]:run(fn.__name__,fn)
