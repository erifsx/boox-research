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
    find('1 / 15',70)
    shot('arxiv')
def feed():
    launch()
    tap('Refresh')
    find('Latest papers',70)
    shot('latest')
print(d.info)
for fn in [home,load,nav,typed,export,persist,live,feed]:run(fn.__name__,fn)
