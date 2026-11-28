import sys
p=sys.argv[1]
data=open(p,'rb').read()
needle=b'krrrrrar'
i=0; n=0
while True:
    j=data.find(needle,i)
    if j==-1: break
    s=data[max(0,j-120):j+280].decode('latin1','ignore').replace('\x00',' ')
    if n<15:
        print('===',j)
        print(s)
    n+=1; i=j+1
print('total',n)
