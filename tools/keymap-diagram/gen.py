import re,json,sys
import os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..')+'/'
def layers_of(path):
    s=open(R+path).read()
    out=[]
    for m in re.finditer(r'\n        (?:layer_)?(\w+) \{\n(?:[ \t]*//[^\n]*\n|[ \t]*\n)*\s*bindings = <\n(.*?)>;',s,re.S):
        t=[x.strip() for x in re.findall(r'&[^&]+',m.group(2))]
        out.append((m.group(1),t))
    return out
def simplify(tok,names):
    p=tok.split()
    b=p[0][1:]; a=p[1:]
    def L(x):
        x=x.replace('LAYER_','')
        return names[int(x)] if x.isdigit() else x
    if b in('LeftPinky','LeftRingy','LeftMiddy','LeftIndex','RightIndex','RightMiddy','RightRingy','RightPinky'):
        key=' '.join(a).split(',')[0].strip('( ')
        return {'k':key,'h':'home row mod','v':1}
    if b=='trans': return {'k':'','t':'trans'}
    if b=='none': return {'k':'','t':'none'}
    if b=='kp': return {'k':' '.join(a)}
    if b in('thumb','space','stumb','crumb'):
        r={'k':a[1] if len(a)>1 else '','h':L(a[0]),'v':1}
        return r
    if b in('c_thumb','plane','space_hold','layerchangehold','c_plane','c_space_hold','c_layerchangehold'): return {'k':a[1] if len(a)>1 else '','h':L(a[0])}
    if b.lower().endswith(('homerowmodleft','homerowmodright','home_row_mod_left_shift','home_row_mod_right_shift')) or b in('HomeRowModLeft','homeRowModRight','home_row_mod_left_shift','home_row_mod_right_shift','c_HomeRowModLeft','c_homeRowModRight','c_home_row_mod_left_shift','c_home_row_mod_right_shift'): return {'k':a[1],'h':a[0]}
    if b in('mo','to','tog','sl'): return {'k':'','h':{'mo':'hold ','to':'go ','tog':'toggle ','sl':'sticky '}[b]+L(a[0]),'x':1}
    if b=='mkp': return {'k':a[0],'h':'mouse'}
    if b=='bt': return {'k':'BT '+' '.join(a[0:2]).replace('BT_','').replace('SEL ','')}
    if b=='klog': return {'k':'klog '+a[0],'h':'logger'}
    if b=='rgb_ug': return {'k':a[0].replace('RGB_','RGB ')}
    if b=='out': return {'k':a[0].replace('OUT_','')}
    if b.startswith('parang') or b.endswith('parang_left') or b.endswith('parang_right'): return {'k':'( <' if 'left' in b else ') >'}
    if b in('bootloader','sys_reset'): return {'k':b}
    if b.startswith('c_'): b=b[2:]
    if b.startswith('emoji_'): return {'k':b[6:].replace('_',' '),'h':'emoji'}
    if b.startswith('world_'): return {'k':b[6:].replace('_',' '),'h':'world'}
    if b in('sk','sks'): return {'k':'sticky '+' '.join(a)}
    return {'k':b+(' '+' '.join(a) if a else '')}
# --- corne
cl=layers_of('config/corne.keymap')
cn=[n for n,_ in cl]
nice={'Querty':'Base (QWERTY)'}
corne=[]
for n,t in cl:
    assert len(t)==42
    corne.append({'name':nice.get(n,n),'keys':[simplify(x,cn) for x in t]})
def mp_go(i): return (i//12+1)*12+i%12 if i<36 else 54+i-36
def mp_gl(i):
    if i<36:
        r,col=i//12,i%12
        if r<2: return 22+12*r+col
        return 46+col if col<6 else 58+col-6
    return 69+i-36
SHOW=['QWERTY','Typing','Cursor','Number','Symbol','Function','Lower','Gaming','AoE','AoE2','Mouse','TrackpadClick','Emoji','World','System','Magic','Factory']
NICE={'QWERTY':'Base','Cursor':'Movement','Number':'Numbers','Symbol':'Symbols','TrackpadClick':'Trackpad click','Mouse':'Mouse keys','AoE2':'AoE second layer'}
def board(path,N,core):
    ls=layers_of(path); names=[n for n,_ in ls]
    out=[]
    for n,t in ls:
        if n not in SHOW: continue
        assert len(t)==N,(n,len(t))
        out.append({'name':NICE.get(n,n),'raw':n,'keys':[simplify(x,names) for x in t]})
    out.sort(key=lambda L:SHOW.index(L['raw']))
    for L in out:
        for k in L['keys']:
            if 'h' in k:
                for a,bn in NICE.items():
                    k['h']=re.sub(r'\b%s\b'%a,bn,k['h'])
    out.sort(key=lambda L:SHOW.index(L['raw']))
    return out
go=board('go60/config/go60.keymap',60,mp_go)
gl=board('glove80/glove80.keymap',80,mp_gl)
core_go=sorted(mp_go(i) for i in range(42)); core_gl=sorted(mp_gl(i) for i in range(42))
# geometry
def stag(c): return [0.22,0.22,0.07,0,0.07,0.14][c]
def corne_geo():
    g=[None]*42
    for i in range(36):
        r,c=i//12,i%12
        if c<6: x=c;y=r+stag(c)
        else: x=7+(c-6);y=r+stag(11-c)  # mirror
        g[i]=(x,y)
    th=[(3.2,3.35),(4.2,3.5),(5.2,3.7)]
    for j in range(3): g[36+j]=th[j]
    for j in range(3): g[39+j]=(7+(0.8+j)-0.0+0.0+0, [3.7,3.5,3.35][j]) if False else (7.0+ j*1.0+ -0.2, [3.7,3.5,3.35][j])
    return g
def go_geo():
    g=[None]*60
    for r in range(4):
        for c in range(12):
            i=r*12+c
            if c<6: g[i]=(c,r+stag(c))
            else: g[i]=(8+(c-6),r+stag(11-c))
    for j in range(3): g[48+j]=(3+j,4+0.1*j+0.1)
    for j in range(3): g[51+j]=(8+j,4+0.1*(2-j)+0.1)
    for j in range(3): g[54+j]=(3.2+j,5.2+0.15*j)
    for j in range(3): g[57+j]=(8+j-0.2+0.2,5.2+0.15*(2-j))
    return g
def gl_geo():
    g=[None]*80
    xr=13
    # row0: 10 keys cols1..5 / mirrored
    for j in range(5): g[j]=(1+j,0.0+stag(1+j)*0+0)
    for j in range(5): g[5+j]=(xr+j,0)
    for r in (1,2,3):
        for c in range(12):
            i=10+(r-1)*12+c
            y=r+ [0.25,0.25,0.12,0,0.12,0.25][c if c<6 else 11-c]*0
            g[i]=((c) if c<6 else xr+(c-6),y)
    for c in range(6): g[46+c]=(c,4)
    for c in range(6): g[58+c]=(xr+c,4)
    for c in range(5): g[64+c]=(c,5)
    for c in range(5): g[75+c]=(xr+1+c,5)
    for j in range(3): g[52+j]=(5.9+j*0.95,4.3+j*0.25)
    for j in range(3): g[55+j]=(xr-3.9+(j)*0.95,4.3+(2-j)*0.25+0.0)
    for j in range(3): g[69+j]=(5.4+j*0.95,5.4+j*0.25)
    for j in range(3): g[72+j]=(xr-3.35+(j)*0.95,5.4+(2-j)*0.25)
    return g
data={'boards':[
 {'id':'corne','name':'Corne (42 keys)','layers':corne,'geo':corne_geo(),'core':list(range(42)),'main':[40,38]},
 {'id':'go60','name':'Go60 (60 keys)','layers':go,'geo':json.load(open('geo_go60.json')),'core':core_go,'main':[58,55,51,50]},
 {'id':'glove80','name':'Glove80 (80 keys)','layers':gl,'geo':json.load(open('geo_glove80.json')),'core':core_gl,'main':[74,69]},
]}
json.dump(data,open('data.json','w'))
print([ (b['id'],len(b['layers']),[l['name'] for l in b['layers']]) for b in data['boards']])
