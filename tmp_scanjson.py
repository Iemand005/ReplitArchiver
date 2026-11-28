import sys,re,json
p=sys.argv[1]
d=open(p,'rb').read().decode('latin1','ignore')
# Find any JSON-ish object containing krrrrrar and lastOpened/timeUpdated
# crude: locate krrrrrar, then expand to nearest braces
needle='krrrrrar'
for m in re.finditer(re.escape(needle), d):
    j=m.start()
    # look back for '{' and forward for '}'
    start=d.rfind('{', max(0,j-4000), j)
    end=d.find('}', j, j+4000)
    if start==-1 or end==-1: continue
    chunk=d[start:end+1]
    if 'lastOpened' in chunk and '5c102985' not in chunk and 'krrrrrar' in chunk:
        # avoid huge
        if len(chunk)<5000:
            # print if has old year
            yrs=re.findall(r'20(?:1[7-9]|2[0-5])-\d{2}-\d{2}',chunk)
            if yrs:
                print('CHUNK',yrs)
                print(chunk[:1200])
                print('====')
