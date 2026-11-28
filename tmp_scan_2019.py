import sys,re
p=sys.argv[1]
d=open(p,'rb').read()
idn=b'5c102985-6fc6-42b4-bd86-0763fbb9bf48'
i=0
while True:
    j=d.find(idn,i)
    if j==-1: break
    s=d[max(0,j-1500):j+1500]
    txt=s.decode('latin1','ignore').replace('\x00',' ')
    # find any 2017-2025 year timestamp
    for m in re.finditer(r'(20(?:1[7-9]|2[0-5])-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?)', txt):
        val=m.group(1)
        k=m.start()
        print('POS',j,'TS',val)
        print(txt[max(0,k-180):k+120])
        print('===')
    i=j+1
