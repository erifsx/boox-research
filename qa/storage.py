from qa.tablet import *
def storage():
    launch()
    find('All topics',25)
    for index in range(2):
        tap('Settings')
        tap('Sync')
        tap('S3-compatible storage.*')
        time.sleep(1)
        shot('storage'+str(index))
        if index==0:
            tap('Path .*host/bucket')
            tap('Subdomain .*bucket.host')
        find('Subdomain .*bucket.host')
        tap('Save settings')
        find('All topics')
run('storage',storage)
