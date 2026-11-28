import sys,re
p=sys.argv[1]
data=open(p,'rb').read()
# search for lastOpened values that are not 2026-11-28
for m in re.finditer(b'"lastOpened"\s*:\s*"([^"]+)"', data):
    val=m.group(1).decode('latin1','ignore')
    if not val.startswith('2026-11-28'):
        s=data[max(0,m.start()-500):m.end()+500].decode('latin1','ignore').replace('\x00',' ')
        if 'krrrrrar' in s or '5c102985-6fc6-42b4-bd86-0763fbb9bf48' in s:
            print('HIT',val)
            print(s)
            print('----')
