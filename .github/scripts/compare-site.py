import os,re,sys,collections
a,b=sys.argv[1:3]
HASH=re.compile(rb'-[A-Za-z0-9_-]{8}(\.(?:js|css)(?:\.map)?)'); DATE=re.compile(rb'<lastmod>[^<]*</lastmod>')
norm=lambda x: DATE.sub(b'<lastmod/>',HASH.sub(rb'-HASH\1',x)).replace(b'manualChunks',b'codeSplitting')
def files(r):
    out={}
    for d,_,fs in os.walk(r):
        for f in fs:
            p=os.path.join(d,f); out[HASH.sub(rb'-HASH\1',os.path.relpath(p,r).encode()).decode()]=p
    return out
A,B=files(a),files(b); print('files',len(A),len(B))
gone,new=sorted(set(A)-set(B)),sorted(set(B)-set(A)); print('gone',gone[:20]); print('new',new[:20])
bad=[]; same=collections.Counter(); expected=[]
for k in sorted(set(A)&set(B)):
    x=norm(open(A[k],'rb').read()); y=norm(open(B[k],'rb').read()); e=k.rsplit('.',1)[-1]
    if x==y: same[e]+=1
    elif e in ('js','css','map') or k=='build-id.txt': expected.append(k)
    else: bad.append(k)
print('same',dict(same)); print('code that differs',expected); print('CONTENT THAT DIFFERS',len(bad),bad[:20])
for k in bad[:3]:
    x=norm(open(A[k],'rb').read()); y=norm(open(B[k],'rb').read()); i=next((i for i,(c,d) in enumerate(zip(x,y)) if c!=d),min(len(x),len(y))); print(k,x[max(0,i-150):i+150],b'vs',y[max(0,i-150):i+150],sep='\n')
sys.exit(bool(gone or new or bad))
