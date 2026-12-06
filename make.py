"""Build the site.   python make.py            -> index.html (online, fetches bank.json)
                     python make.py offline    -> dist/offline.html (one file, data embedded)"""
import os, sys
d = os.path.dirname(os.path.abspath(__file__))
css = open(d + '/src/style.css', encoding='utf8').read()
js = open(d + '/src/app.js', encoding='utf8').read()
FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;700&display=swap">'
HEAD = ('<!doctype html><html lang="en"{attr}><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
        '<title>Year 2 QBank</title><meta name="theme-color" content="#1b4fcf">{extra}</head><body>\n')
def build(offline):
    if offline:
        data = open(d + '/bank.json', encoding='utf8').read().replace('</', '<\\/')
        head = HEAD.format(attr='', extra='')
        data_tag = '<script id="bankdata" type="application/json">' + data + '</script>\n'
    else:
        head = HEAD.format(attr=' data-site', extra=FONTS + '<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon.svg">')
        data_tag = ''
    conf_tag = '' if offline else '<script src="supabase-config.js"></script>\n'  # optional cloud sync settings
    body = '<style>\n' + css + '</style>\n<div class="wrap" id="app"></div>\n<div class="sr" id="live" aria-live="polite"></div>\n' + data_tag + conf_tag + '<script>\n' + js + '\n</script>\n'
    if not offline:
        body += "<script>if('serviceWorker' in navigator&&location.protocol.indexOf('http')===0)navigator.serviceWorker.register('sw.js').catch(function(){});</script>\n"
    return head + body + '</body></html>\n'
if len(sys.argv) > 1 and sys.argv[1] == 'offline':
    os.makedirs(d + '/dist', exist_ok=True)
    open(d + '/dist/offline.html', 'w', encoding='utf8').write(build(True)); print('dist/offline.html')
else:
    open(d + '/index.html', 'w', encoding='utf8').write(build(False)); print('index.html')
