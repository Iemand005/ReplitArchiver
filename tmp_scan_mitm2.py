import sys,re
p=sys.argv[1]
data=open(p,'rb').read()
idn=b'5c102985-6fc6-42b4-bd86-0763fbb9bf48'
# find contexts containing id and any ISO timestamp
pat=re.compile(br'\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}')
i=0; hits=[]
while True:
    j=data.find(idn,i)
    if j==-1: break
    s=data[max(0,j-800):j+1200]
    # look for lastOpened nearby
    lo=s.find(b'lastOpened')
    if lo!=-1:
        chunk=s[max(0,lo-80):lo+220].decode('latin1','ignore').replace('\x00',' ')
        hits.append(('lastOpened',j,chunk))
    # collect all timestamps
    ts=pat.findall(s)
    if ts:
        # show unique timestamps near id
        decoded=s.decode('latin1','ignore').replace('\x00',' ')
        for m in re.finditer(r'lastOpened[^\n\r\"]{0,10}\"?([0-9T:\.\-Z]{10,40})', decoded):
            hits.append(('re',j,decoded[max(0,m.start()-120):m.end()+120]))
    i=j+1
print('hits',len(hits))
for h in hits[:40]:
    print('---',h[0],h[1])
    print(h[2][:500])
