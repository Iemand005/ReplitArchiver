import sys, json
p=sys.argv[1]
needle=b'krrrrrar'
idn=b'5c102985-6fc6-42b4-bd86-0763fbb9bf48'
with open(p,'rb') as f: data=f.read()
def ctx(i,n=300):
    s=data[max(0,i-n):i+n]
    return s.replace(b'\x00',b' ').decode('latin1',errors='ignore')
for n in [needle,idn]:
    i=0; found=[]
    while True:
        j=data.find(n,i)
        if j==-1: break
        found.append(j); i=j+1
    print('---',n.decode(),len(found))
    for j in found[:20]:
        c=ctx(j,400)
        if 'lastOpened' in c or 'timeUpdated' in c or 'LastOpened' in c:
            print('MATCH',j)
            # print snippet around lastOpened
            for key in ['lastOpened','timeUpdated','timeCreated']:
                k=c.find(key)
                if k!=-1:
                    print(c[max(0,k-120):k+200])
            print('====')
