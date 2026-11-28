import sys,re,zlib,gzip,io
p=sys.argv[1]
d=open(p,'rb').read()
needle=b'krrrrrar'
idn=b'5c102985-6fc6-42b4-bd86-0763fbb9bf48'
# scan for gzip streams
hits=[]
i=0
while i < len(d)-2:
    if d[i]==0x1f and d[i+1]==0x8b:
        # try decompress
        for w in [zlib.MAX_WBITS|16, zlib.MAX_WBITS|32, -zlib.MAX_WBITS]:
            try:
                dec=zlib.decompressobj(w)
                out=dec.decompress(d[i:i+2*1024*1024])
                # consume rest if small? just try limited
                if needle in out or idn in out:
                    txt=out.decode('utf-8','ignore')
                    for m in re.finditer(r'"lastOpened"\s*:\s*"([^"]+)"', txt):
                        if 'krrrrrar' in txt[max(0,m.start()-2000):m.end()+2000] or idn.decode() in txt[max(0,m.start()-2000):m.end()+2000]:
                            hits.append((i,m.group(1),txt[max(0,m.start()-300):m.end()+200]))
                    # also print if krrrrrar present
                    if needle in out:
                        idx=txt.find('krrrrrar')
                        # find nearest lastOpened
                        lo=txt.rfind('"lastOpened"',0,idx)
                        lo2=txt.find('"lastOpened"',idx)
                        for loidx,label in [(lo,'before'),(lo2,'after')]:
                            if loidx!=-1 and abs(loidx-idx)<3000:
                                m2=re.search(r'"lastOpened"\s*:\s*"([^"]+)"', txt[loidx:loidx+100])
                                if m2: hits.append((i,m2.group(1)+' '+label,txt[max(0,loidx-200):loidx+250]))
                break
            except Exception:
                pass
        i+=1
    else:
        i+=1
print('hits',len(hits))
for h in hits[:30]:
    print('---',h[0],h[1])
    print(h[2][:500])
