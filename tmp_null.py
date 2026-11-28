import re,zlib,sys
p=sys.argv[1]; d=open(p,'rb').read()
idn=b'5c102985-6fc6-42b4-bd86-0763fbb9bf48'
# search decompressed chunks for lastOpened:null near id
pos=[]; i=0
while True:
 j=d.find(idn,i)
 if j==-1: break
 pos.append(j); i=j+1
checked=set()
for j in pos:
 for off in range(j,max(-1,j-65536),-1):
  if d[off]==0x1f and d[off+1]==0x8b:
   if off in checked: break
   checked.add(off)
   try:
    out=zlib.decompressobj(zlib.MAX_WBITS|16).decompress(d[off:off+2*1024*1024])
   except: break
   txt=out.decode('utf-8','ignore')
   if idn.decode() in txt:
    for m in re.finditer(r'"lastOpened"\s*:\s*(null|"[^"]*")',txt):
     ctx=txt[max(0,m.start()-300):m.end()+300]
     if 'krrrrrar' in ctx or idn.decode() in ctx:
      print(m.group(1))
      print(ctx[:400])
      print('---')
   break
