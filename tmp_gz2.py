import sys,re,zlib
p=sys.argv[1]
d=open(p,'rb').read()
needle=b'krrrrrar'
idn=b'5c102985-6fc6-42b4-bd86-0763fbb9bf48'
# collect needle positions
pos=[]
for n in [needle,idn]:
    i=0
    while True:
        j=d.find(n,i)
        if j==-1: break
        pos.append(j); i=j+1
pos=sorted(set(pos))
print('pos',len(pos))
# for each pos, look back for gzip headers within 256KB
checked=set()
hits=[]
for j in pos:
    start=max(0,j-262144)
    window=d[start:j+4096]
    k=0
    while k < len(window)-2:
        if window[k]==0x1f and window[k+1]==0x8b:
            abspos=start+k
            if abspos in checked: k+=1; continue
            checked.add(abspos)
            for w in [zlib.MAX_WBITS|16,-zlib.MAX_WBITS,zlib.MAX_WBITS|32]:
                try:
                    dec=zlib.decompressobj(w)
                    out=dec.decompress(d[abspos:abspos+4*1024*1024])
                    # might be partial; enough
                    if needle in out or idn in out:
                        txt=out.decode('utf-8','ignore')
                        for m in re.finditer(r'"lastOpened"\s*:\s*"([^"]+)"', txt):
                            ctx=txt[max(0,m.start()-500):m.end()+500]
                            if 'krrrrrar' in ctx or idn.decode() in ctx:
                                hits.append((abspos,m.group(1),ctx))
                    break
                except Exception:
                    pass
        k+=1
print('checked',len(checked),'hits',len(hits))
for h in hits[:40]:
    print('---',h[0],h[1])
    print(h[2][:800])
