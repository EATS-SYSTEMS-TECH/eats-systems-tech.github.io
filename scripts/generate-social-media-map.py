"""Draws the two town maps of the social media page (/social-media/).

Usage, from the repository root:  python scripts/generate-social-media-map.py
Needs Pillow. Writes assets/img/social-media-map.svg (wide screens) and
assets/img/social-media-map-mobile.svg (up to 1199 px). Both are drawn for a
right-to-left page; css/social-media.css mirrors them for the other languages
and holds the matching stop positions, so change the two together.
"""
import math,random
from PIL import Image,ImageDraw
S=2 # mask scale
def cr(pts,n=24):
    """Catmull-Rom -> (svg path, sampled polyline)"""
    P=([pts[-2]]+list(pts)+[pts[1]]) if pts[0]==pts[-1] else [pts[0]]+list(pts)+[pts[-1]];d=f"M{pts[0][0]:g} {pts[0][1]:g}";s=[pts[0]]
    for i in range(1,len(P)-2):
        a,b,c,e=P[i-1],P[i],P[i+1],P[i+2];k=6
        c1=(b[0]+(c[0]-a[0])/k,b[1]+(c[1]-a[1])/k);c2=(c[0]-(e[0]-b[0])/k,c[1]-(e[1]-b[1])/k)
        d+=f"C{c1[0]:.0f} {c1[1]:.0f} {c2[0]:.0f} {c2[1]:.0f} {c[0]:g} {c[1]:g}"
        for t in range(1,n+1):
            t/=n;u=1-t
            s.append(tuple(u**3*b[j]+3*u*u*t*c1[j]+3*u*t*t*c2[j]+t**3*c[j] for j in(0,1)))
    return d,s
class Map:
    def __init__(m,pre,x0,w,h,seed):
        m.pre,m.x0,m.w,m.h=pre,x0,w,h;m.r=random.Random(seed)
        m.mask=Image.new('L',(w*S,(h+80)*S),0);m.d=ImageDraw.Draw(m.mask)
        m.under=[];m.streets=[];m.over=[];m.items=[]
    def T(m,p):return((p[0]-m.x0)*S,(p[1]+40)*S)
    def block(m,poly):m.d.polygon([m.T(p) for p in poly],fill=255)
    def zone(m,x,y,x2,y2):m.block([(x,y),(x2,y),(x2,y2),(x,y2)])
    def free(m,poly):
        q=[m.T(p) for p in poly];xs=[p[0] for p in q];ys=[p[1] for p in q]
        b=(int(min(xs)),int(min(ys)),int(max(xs))+1,int(max(ys))+1)
        if b[0]<0 or b[1]<0 or b[2]>m.mask.width or b[3]>m.mask.height:return False
        t=Image.new('L',(b[2]-b[0],b[3]-b[1]),0);ImageDraw.Draw(t).polygon([(x-b[0],y-b[1]) for x,y in q],fill=255)
        c=m.mask.crop(b);z=Image.new('L',t.size,0);z.paste(c,(0,0),t);return z.getbbox() is None
    def street(m,pts,w):
        d,s=cr(pts);m.streets.append((d,w,s))
        for a,b in zip(s,s[1:]):m.d.line([m.T(a),m.T(b)],fill=255,width=int((w+13)*S))
        for a in s:
            x,y=m.T(a);r=(w+13)*S/2;m.d.ellipse((x-r,y-r,x+r,y+r),fill=255)
        return s
    def bld(m,cx,cy,w,dp,ang,h,L=False):
        c,s=math.cos(ang),math.sin(ang);R=lambda x,y:(cx+x*c-y*s,cy+x*s+y*c)
        a,b=w/2,dp/2
        loc=[(-a,-b),(a,-b),(a,b),(-a,b)] if not L else [(-a,-b),(a,-b),(a,b),(a*.05,b),(a*.05,b*.1),(-a,b*.1)]
        g=lambda k:[R(x+(k if x>0 else -k),y+(k if y>0 else -k)) for x,y in [(-a,-b),(a,-b),(a,b),(-a,b)]]
        top=[(x,y-h) for x,y in g(3)]
        if not m.free(g(4)) or not m.free(top):return False
        m.block(g(5));m.block(top)
        base=[R(*p) for p in loc];roof=[(x,y-h) for x,y in base]
        f=lambda P:' '.join(f"{x:.0f},{y:.0f}" for x,y in P)
        o=[f'<polygon points="{f([(x+h*.55,y+h*.18) for x,y in base])}" fill="#8f978c" opacity=".2"/>']
        n=len(base);wl=[]
        for i in range(n):
            p,q=base[i],base[(i+1)%n];nx,ny=q[1]-p[1],-(q[0]-p[0])
            if ny>0.01:
                l=math.hypot(nx,ny);tone='#c9cbc9' if nx/l<.25 else '#b9bcbb'
                wl.append(((p[1]+q[1])/2,f'<polygon points="{f([p,q,roof[(i+1)%n],roof[i]])}" fill="{tone}"/>'))
                if l>26 and h>=14 and nx/l<.5 and ny/l>.45:
                    k=int(l//11);u=''
                    for j in range(1,k):
                        t=j/k;x=p[0]+(q[0]-p[0])*t;y=p[1]+(q[1]-p[1])*t
                        u+=f'M{x:.1f} {y-h*.35:.1f}v{-h*.33:.1f}'
                    wl.append(((p[1]+q[1])/2+.1,f'<path d="{u}" stroke="#f4f6f8" stroke-width="3.4"/>'))
        o+=[t for _,t in sorted(wl)]
        o.append(f'<polygon points="{f(roof)}" fill="#ecedeb" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>')
        U=lambda x,y:(R(x,y)[0],R(x,y)[1]-h)
        for ux,uy in ([(-a*.45,-b*.35),(a*.4,-b*.3)] if w>40 else [(a*.2,-b*.3)]):
            q=[U(ux+i,uy+j) for i,j in((-5,-4),(5,-4),(5,4),(-5,4))]
            o.append(f'<polygon points="{f(q)}" fill="#c4c7c5"/><polygon points="{f([(x,y-4) for x,y in q])}" fill="#fafaf8"/>')
        if m.r.random()<.62:
            e=m.r.uniform(7,13);m.under.append(f'<polygon points="{f(g(e))}" fill="{m.r.choice(["#dfe9d0","#e6ecd9","#e9e6dc"])}" stroke="{m.r.choice(["#d3dfc1","#dcddd0"])}" stroke-width="1.5" stroke-linejoin="round"/>')
        m.items.append((max(y for _,y in base),''.join(o)));return True
    def fill_b(m,n,lo,hi,hs):
        for _ in range(n):
            x=m.x0+m.r.random()*m.w;y=m.r.random()*(m.h+20);w=m.r.uniform(lo,hi)
            m.bld(x,y,w,m.r.uniform(lo*.85,lo*1.3),m.r.uniform(-.1,.1),m.r.choice(hs),m.r.random()<.35 and w>46)
    def tree(m,x,y,r,force=False,k=None):
        q=[(x+r*math.cos(t)*1.05,y-r*.3+r*math.sin(t)*1.05) for t in [i*math.pi/4 for i in range(8)]]
        if not force and not m.free(q):return False
        m.block([(x+(a-x)*.72,y+(b-y)*.72) for a,b in q])
        k=k or m.r.choice('aaabbc');m.items.append((y+r*.4,f'<use href="#{m.pre}{k}" transform="translate({x:.0f} {y:.0f}) scale({r/20:.2f})"/>'));return True
    def line_streets(m,skip=(),lo=34,hi=74,tries=1):
        r=m.r
        for idx,(d,w,s) in enumerate(m.streets):
            if idx in skip:continue
            for side in(1,-1):
                i=0
                while i<len(s)-1:
                    a,b=s[i],s[min(i+1,len(s)-1)];l=math.hypot(b[0]-a[0],b[1]-a[1]) or 1
                    ang=math.atan2(b[1]-a[1],b[0]-a[0]);bw=r.uniform(lo,hi);bd=r.uniform(lo*.85,lo*1.35);h=r.choice([14,18,22,28])
                    if lo<30:h=r.choice([10,13,16])
                    nx,ny=-math.sin(ang)*side,math.cos(ang)*side;o=w/2+13+bd/2+(h if ny>.3 else 0)
                    ok=m.bld(a[0]+nx*o,a[1]+ny*o,bw,bd,ang if abs(math.sin(ang))<.7 else ang-math.pi/2 if math.sin(ang)>0 else ang+math.pi/2,h,r.random()<.3 and bw>46)
                    step=1
                    i+=step
    def fill_trees(m,n,lo=8,hi=17):
        for _ in range(n):m.tree(m.x0+m.r.random()*m.w,m.r.random()*(m.h+20),m.r.uniform(lo,hi))
    def crossing(m,x,y,ang,w):
        m.over.append(f'<g transform="translate({x} {y}) rotate({ang})" stroke="#cfd2d0" stroke-width="3">'+''.join(f'<path d="M{o:.0f} -6v12"/>' for o in [-11,-5.5,0,5.5,11])+'</g>')
    def svg(m,route):
        p=m.pre
        t=lambda i,a,b,c:f'<g id="{p}{i}"><ellipse cx="8" cy="7" rx="19" ry="12" fill="#7f8c74" opacity=".22"/><path d="M0 8V-6" stroke="#a08f78" stroke-width="4"/><path d="M-19-6c-3-9 4-15 9-16C-7-30 8-31 12-23c8 0 11 9 8 15 2 8-5 14-12 12-5 5-15 5-18-1C-16 4-21 0-19-6z" fill="{a}"/><path d="M-15-9c-1-7 4-10 8-11 3-6 13-6 16 0-6-2-10 0-12 4-6-1-11 2-12 7z" fill="{b}"/><path d="M4-3c3 2 8 1 10-3M-9-2c2 3 6 3 8 1" fill="none" stroke="{c}" stroke-width="2" stroke-linecap="round"/></g>'
        o=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{m.x0} 0 {m.w} {m.h}" width="{m.w}" height="{m.h}"><defs>'+t('a','#a9c48f','#bfd5a8','#8fae74')+t('b','#93b37c','#acc696','#7a9d63')+t('c','#c3cf9b','#d6dfb6','#a9b77e')+'</defs>'
        o+=f'<path d="M{m.x0} 0h{m.w}v{m.h}h-{m.w}z" fill="#f2f2ee"/>'+''.join(m.under)
        for c,e in(('#dcddd8',5),('#fff',0)):
            o+=f'<g fill="none" stroke="{c}" stroke-linecap="round" stroke-linejoin="round">'+''.join(f'<path d="{d}" stroke-width="{w+e}"/>' for d,w,_ in m.streets)+'</g>'
        o+=''.join(m.over)+''.join(x for _,x in sorted(m.items,key=lambda q:q[0]))
        return o+route+'</svg>'
def route_svg(d,start,w=7):
    x,y=start
    return(f'<path d="{d}" fill="none" stroke="#146bff" stroke-width="{w}" stroke-dasharray="{w*1.9:.1f} {w*1.35:.1f}" stroke-linejoin="round"/>'
     f'<circle cx="{x}" cy="{y}" r="25" fill="#146bff" opacity=".18"/><circle cx="{x}" cy="{y}" r="14" fill="#fff"/><circle cx="{x}" cy="{y}" r="9.5" fill="#146bff"/>')
def gate(cx,by,k,hw=2):
    """open WIFIGATE gate standing on by, front view"""
    def hedge(sg):
        o=''
        for n,(x,rr) in enumerate([(150,17),(168,20),(188,15)] if hw>1 else [(147,16)]):
            o+=f'<circle cx="{sg*x}" cy="{-rr+4}" r="{rr}" fill="{"#93b37c" if n%2 else "#a9c48f"}"/><path d="M{sg*x-rr*.5:.0f} {-rr*1.25+4:.0f}a{rr*.6:.0f} {rr*.6:.0f} 0 0 1 {rr*.8:.0f} -{rr*.3:.0f}" fill="none" stroke="#c6dab2" stroke-width="4" stroke-linecap="round"/>'
        return o
    return(f'<g transform="translate({cx} {by}) scale({k})"><g fill="#8f978c" opacity=".22"><path d="M-132 17l54 -17h22l-40 17z"/><path d="M78 0l54 17h34l-52 -17z"/></g>'
     +hedge(-1)+hedge(1)+
     '<path d="M-60 0V-96a60 60 0 0 1 120 0V0z" fill="#fff"/>'
     '<path d="M-24 0H-62V-96a62 62 0 0 1 124 0V0H24" fill="none" stroke="#0a0a0a" stroke-width="12" stroke-linejoin="round"/>'
     '<g fill="#fff" stroke="#0a0a0a" stroke-width="10" stroke-linejoin="round"><path d="M-78 -116V0l-54 17V-137z"/><path d="M78 -116V0l54 17V-137z"/></g>'
     '<path d="M-115 -117V-3M-97 -110V-8M115 -117V-3M97 -110V-8" stroke="#0a0a0a" stroke-width="7"/>'
     '<g fill="none" stroke="#146bff" stroke-width="10" stroke-linecap="round"><path d="M-37 -88a53 53 0 0 1 74 0"/><path d="M-21 -69a30 30 0 0 1 42 0"/></g><circle cy="-46" r="10.5" fill="#146bff"/></g>')
def park(m,poly_pts,paths,pond):
    d,s=cr(poly_pts+[poly_pts[0]]);m.under.append(f'<path d="{d}z" fill="#dfe9d0" stroke="#d0ddbd" stroke-width="3"/>')
    for p in paths:
        q,ss=cr(p);m.under.append(f'<path d="{q}" fill="none" stroke="#f8f7f1" stroke-width="10" stroke-linecap="round"/>')
        for a,b in zip(ss,ss[1:]):m.d.line([m.T(a),m.T(b)],fill=255,width=20)
    if pond:
        q,ss=cr(pond+[pond[0]]);m.under.append(f'<path d="{q}z" fill="#cfe2ee" stroke="#f8f7f1" stroke-width="5"/>');m.block(ss)
    return s
# ---------- desktop ----------
D=Map('d',-600,2566,900,11)
R=[(1236,418),(1190,470),(1130,512),(1060,490),(985,448),(910,500),(835,592),(765,560),(700,478),(630,490),(560,522),(495,490),(428,440),(362,496),(328,562),(290,592),(232,590),(158,545),(136,500),(150,446),(206,398),(232,350),(232,268)]
rd,rs=cr(R)
D.zone(728,20,1300,392);D.zone(918,500,1178,752);D.zone(642,585,880,800);D.zone(367,515,604,762);D.zone(90,585,334,800)
D.zone(1080,395,1182,520);D.zone(795,488,875,600);D.zone(520,418,600,530);D.zone(250,488,330,600)
D.zone(1190,360,1290,400);D.zone(84,110,380,300);D.zone(20,225,440,318)
D.street(R,42)
D.street([(1236,418),(1340,392),(1480,430),(1966,380)],42)
D.street([(700,478),(706,380),(690,200),(712,-60)],32)
D.street([(690,200),(560,176),(430,200),(400,90),(410,-60)],28)
D.street([(1340,392),(1330,200),(1345,-60)],30)
D.street([(905,506),(903,640),(912,830),(905,960)],26)
D.street([(628,490),(622,640),(630,820),(622,960)],26)
D.street([(352,503),(350,640),(346,820),(352,960)],26)
D.street([(1206,452),(1216,600),(1206,820),(1212,960)],26)
D.street([(-600,830),(-100,850),(346,838),(630,822),(912,836),(1206,822),(1500,850),(1966,820)],28)
D.street([(138,480),(40,430),(-60,400),(-300,440),(-600,400)],30)
D.street([(40,960),(48,700),(20,560),(-60,400),(-40,180),(-70,-60)],26)
D.street([(1500,430),(1510,640),(1500,850),(1510,960)],26)
D.over.append('<ellipse cx="232" cy="292" rx="150" ry="36" fill="#fff" stroke="#dcddd8" stroke-width="3"/>')
park(D,[(455,232),(560,206),(668,232),(676,330),(664,440),(560,414),(500,440),(424,398),(414,300)],
 [[(450,240),(500,310),(590,330),(672,300)],[(590,330),(560,370),(490,428)],[(560,212),(545,265),(500,310)]],[(585,245),(625,238),(652,262),(622,288),(588,276)])
for x,y in[(700,440),(904,584),(626,560),(351,584)]:D.crossing(x,y,0,26)
for _ in range(60):D.tree(D.r.uniform(420,670),D.r.uniform(225,425),D.r.uniform(10,18))
D.zone(405,200,690,450)
D.line_streets(skip=(0,));D.fill_b(1500,34,72,[14,18,22,28]);D.fill_trees(3000)
desk=D.svg(route_svg(rd,R[0])+gate(232,284,.92))
# ---------- mobile (x: 0 = viewport right edge, negative to the left) ----------
Y0=642;P=200;tips=[Y0+112+i*P for i in range(4)];gy=tips[3]+268;H=gy+128
M=Map('m',-1200,1200,H,5) # the top 300 px only show under a tall introduction
RX=-52
R2=[(-60,Y0-22)]
for i,t in enumerate(tips):
    R2+=[(RX,t),(RX-(22 if i%2 else -14),t+P*.5)] if i<3 else [(RX,t)]
R2+=[(RX+6,t+100),(RX+12,t+190),(RX+4,gy+14),(-92,gy+66),(-155,gy+76),(-193,gy+44),(-195,gy-14)]
rd2,rs2=cr(R2)
M.zone(-385,0,0,Y0-46)
M.zone(-190,Y0-52,0,Y0+20)
for i,t in enumerate(tips):M.zone(-318,t-62,-96,t+98);M.zone(-98,t-78,-6,t+8)
M.zone(-330,gy-130,-70,gy+30)
M.street([(-60,Y0-22),(-20,Y0-30),(0,Y0-32)],30)
M.street(R2,34)
for i in range(3):
    y=tips[i]+P*.5+4;x=R2[2+2*i][0]
    M.street([(x,y-4),(-150,y+6),(-350,y-2),(-700,y+10),(-1200,y-10)],22)
t=tips[3];M.street([(RX+8,t+112),(-160,t+110),(-260,t+116),(-400,t+108),(-800,t+140),(-1200,t+160)],24)
M.street([(-346,tips[0]+106),(-356,tips[1]+104),(-345,tips[2]+104),(-352,t+112),(-362,gy+30),(-350,H+40)],18)
M.street([(-800,-60),(-790,300),(-800,700),(-795,H+60)],24)
M.street([(-1200,Y0-30),(-700,Y0-14),(-520,Y0-40),(-440,150),(-450,-60)],22)
M.over.append(f'<ellipse cx="-195" cy="{gy+6}" rx="138" ry="30" fill="#fff" stroke="#dcddd8" stroke-width="3"/>')
M.line_streets(skip=(1,),lo=24,hi=42);M.fill_b(2500,24,44,[10,13,16]);M.fill_trees(6000,7,12)
mob=M.svg(route_svg(rd2,R2[0],6)+gate(-195,gy,.8,1))
for name,text in (('social-media-map',desk),('social-media-map-mobile',mob)):
    with open(f'assets/img/{name}.svg','w',encoding='utf8',newline='\n') as out:out.write(text+'\n')
    print(name,len(text))
print('mobile: height',H,'start',Y0-22,'tips',tips)
