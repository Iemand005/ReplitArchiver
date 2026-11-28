import sys,re
p=sys.argv[1]
d=open(p,'rb').read()
# Find krrrrrar occurrences and look in a larger 20KB window for lastOpened with old date
needle=b'krrrrrar'
i=0; seen=set()
while True:
    j=d.find(needle,i)
    if j==-1: break
    s=d[max(0,j-10000):j+10000]
    txt=s.decode('latin1','ignore').replace('\x00',' ')
    for m in re.finditer(r'"lastOpened"\s*:\s*"((?:2017|2018|2019|2020|2021|2022|2023|2024|2025)[^"]*)"', txt):
        val=m.group(1)
        if val not in seen:
            seen.add(val)
            k=m.start()
            print('VAL',val)
            print(txt[max(0,k-200):k+200])
            print('---')
    i=j+1
print('done')
