import sys,re
p=sys.argv[1]
d=open(p,'rb').read()
# Look for "7y" or "7 years" near krrrrrar in any form, including in JS bundles / text
needle=b'krrrrrar'
for pat in [b'7y', b'7 year', b'7 jaar', b'7j']:
    idx=0
    while True:
        j=d.find(pat,idx)
        if j==-1: break
        # is krrrrrar nearby?
        window=d[max(0,j-5000):j+5000]
        if needle in window:
            txt=d[max(0,j-200):j+200].decode('latin1','ignore').replace('\x00',' ')
            print('PAT',pat,'POS',j)
            print(txt)
            print('---')
        idx=j+1
