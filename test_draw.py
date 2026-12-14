"""Run against an EPUB-derived PDFN with the desktop --draw command."""
import tempfile, pathlib, subprocess, sys, json
from playwright.sync_api import sync_playwright
cli=['node','cli/pdfn.mjs']
dst=pathlib.Path(tempfile.mkdtemp())/'handwritten.pdfn'
proc=subprocess.Popen([*cli,'ink',sys.argv[1],dst,'1','0.3','side','Sam','--draw'],stderr=subprocess.PIPE,text=True)
try:
    proc.stderr.readline()
    url=proc.stderr.readline().strip()
    assert url.startswith('http://127.0.0.1:')
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
        p=b.new_page(viewport={'width':1024,'height':790})
        p.goto(url)
        p.locator('#text').fill('Verify chapter 1')
        for x,y,x1,y1 in [(65,155,65,230),(65,155,118,155),(65,192,106,192),(145,155,145,230)]:
            p.mouse.move(x,y);p.mouse.down();p.mouse.move(x1,y1,steps=5);p.mouse.up()
        p.screenshot(path=sys.argv[2])
        p.locator('#submit').click()
        p.wait_for_selector('text=Ink received')
        b.close()
    assert proc.wait(timeout=10)==0
    note=json.loads(subprocess.check_output([*cli,'notes',dst]))['notes'][-1]
    assert note['text']=='Verify chapter 1' and len(note['strokes'])==4
    print('Interactive CLI ink capture passed')
finally:
    if proc.poll() is None:proc.terminate()
