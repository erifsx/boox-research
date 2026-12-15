from qa.tablet import *
def sign_in():
    assert adb('shell','settings','get','secure','navigation_mode')=='0'
    launch()
    find('All topics',25)
    tap('Settings')
    tap('AI')
    find('Continue with ChatGPT',10)
    tap('Continue with ChatGPT')
    find('Choose a browser',10)
    shot('browsers')
    names=labels(tree())
    if 'No browser found. Install Chrome or Firefox from Google Play, then try again.' in names:
        print('No browser on emulator')
    else:
        assert any(' · ' in n for n in names),names
        tap('.* · .*')
        time.sleep(3)
        print('External activity',d.app_current()['package'])
        assert d.app_current()['package']!=pkg
        adb('shell','am','start','-n',pkg+'/io.erifsx.folioink.Main','-f','0x20000000')
        time.sleep(2)
        tap('Cancel sign-in')
        tap('Choose browser')
        find('Choose a browser')
    tap('Back to accounts')
    find('Continue with ChatGPT')
run('browser-selection',sign_in)
