import re,unicodedata as U
DOT,UND,NAS='\u0e3a','\u0331','\u0303'
ON={'ก':'k','ข':'kʰ','ค':'kʰ','ฆ':'ɡ','ง':'ŋ','จ':'ʧ','ช':'ʧ','ซ':'s','ญ':'ɲ','ฎ':'d','ฏ':'t','ด':'d','ต':'t','ถ':'tʰ','ท':'tʰ','ธ':'tʰ','น':'n','บ':'b','ป':'p','ผ':'pʰ','พ':'pʰ','ฟ':'f','ม':'m','ย':'j','ร':'ɣ','ล':'l','ว':'w','ศ':'s','ษ':'s','ส':'s','ห':'h','ฮ':'h','อ':'','ณ':'n'}
DOTM={'ก':'ɡ','ย':'ʤ','ร':'ɣ','ซ':'z','จ':'ʤ'}
UNDM={'ม':'mb','น':'nd','ญ':'ɲʤ','ง':'ŋɡ'}
CODA={'ก':'k','ด':'t','ต':'t','บ':'p','ป':'p','ซ':'s','ส':'s','ฮ':'h','ห':'h','ง':'ŋ','ม':'m','น':'n','ล':'l','ย':'j','ว':'w','ร':'ɾ','ฟ':'f','ญ':'n','อ':'','ค':'k','ท':'t','ฏ':'t','ฎ':'t','จ':'t','ช':'t','ฆ':'k','พ':'p'}
C='[ก-ฮ]'
CU=f"({C})([{DOT}{UND}{NAS}]*)"
bad=set()
def cons(c,m,pre=''):
    if UND in m and c in UNDM: p=UNDM[c]
    elif DOT in m and c in DOTM: p=DOTM[c]
    else: p=ON[c]
    if pre and p: p=p[0]+p if p[0]!='ʧ' else 'tʧ'
    return p
def norm(w):
    w=U.normalize('NFD',w)
    w=re.sub('[่้๊๋]','',w)
    w=re.sub(f"({C})([ัิีึืุู็])([{DOT}{UND}{NAS}]+)",r'\1\3\2',w)   # เครื่องหมายใต้มาก่อนสระ
    w=re.sub('ห([นมลรวยงญ])(?=[ั-ู็าะำอเแโ])',r'\1',w)
    w=w.replace('แมาะ','เมาะ')
    w=re.sub('([ฮห])์',r'\1',w)
    w=re.sub(f"{C}[{DOT}]?[ิุ]?์",'',w)
    return w
EX={'พวก':'pʰuak','ตวน':'tuan','ยวล':'ʤu.al','บัตร':'bat','บัตรประชาชน':'bat.pɣa.ʧa.ʧon','บัตรและใบขับขี่':'bat.lɛʔ.baj.kʰap.kʰi','ใบขับขี่':'baj.kʰap.kʰi','ตชด':'tɔ.ʧɔ.dɔ','สต':'sɔ.tɔ','ตราฟิก':'tɣa.fik','ตลาด':'ta.lat','แปลง':'plɛŋ','ดับเพลิง':'dap.pʰləŋ','เวรยาม':'wen.jam','โทร':'tʰo','โทราซะ':'tʰo.ɣa.saʔ','สบายดี':'sa.baj.di','คอมพิวเตอ':'kʰɔm.pʰiw.tə','หมู่ตีฆอ':'mu.ti.ɡɔ','ปือตงกะ':'pə.toŋ.kaʔ','นาเนีย':'na.nia','ตุนโยะ':'tun.joʔ','มาซอนิงง':'ma.sɔ.niŋ','สลาม':'sa.lam','จังหวัด':'ʧaŋ.wat','ระเบิด':'ɣa.bət','อำเพอ':'am.pʰə','นราธิวาส':'na.ɣa.tʰi.wat','จอดเกตอ':'ʧɔt.kɛ.tɔ','และ':'lɛʔ','นบี':'na.bi','บรีงะ':'bə.ɣi.ŋaʔ','ประชาชน':'pɣa.ʧa.ʧon','ฆาญอแอร์':'ɡa.ɲɔ.ɛ','มาเถถ':'ma.tʰeʔ'}
def word(w):
    if w in EX: return [[x,'',''] for x in EX[w].split('.')]
    return word_(w)
def word_(w):
    """คืนรายการพยางค์ (onset,nucleus,coda)"""
    w0=w;w=norm(w);S=[];i=0
    while i<len(w):
        r=w[i:]
        m=re.match(f"([เแโไใ]?)('?)([เแโไใ]?){CU}",r)
        if not m: bad.add((w0,r)); i+=1; continue
        L=m[1] or m[3];g=m[2];c,k=m[4],m[5];rest=r[m.end():]
        n=None;used=0;short=False
        cc=''
        def nxt(p):
            return re.match(p,rest)
        # พยัญชนะไม่มีสระตาม
        if not L and not nxt("[ะาำิีึืุูั็อ]"):
            q=re.match(f"{CU}(.*)$",rest)
            # C + C ท้ายคำ => โ-ะ ลดรูป
            if q and not re.match("[ะาำิีึืุูั็]",q[3]) and not (q[1]=='อ' ) and (q[3]=='' or re.match(f"['เแโไใ]|{C}",q[3])) and not (S and S[-1][2]=='' and q[3]!='' ) :
                S.append([cons(c,k,g),'o',CODA.get(q[1],'')]);i+=m.end()+q.end(2);continue
            if S and S[-1][2]=='' :
                S[-1][2]=CODA.get(c,'');S[-1][3:]=[] ;i+=m.end();continue
            S.append([cons(c,k,g),'ə','','x']);i+=m.end();continue
        if not L and nxt(f"อ[{NAS}]?[ะาำิีึืุูั็อ]") :   # อ เป็นพยัญชนะต้นของพยางค์ถัดไป
            if S and S[-1][2]=='': S[-1][2]=CODA.get(c,'')
            else: S.append([cons(c,k,g),'ə',''])
            i+=m.end();continue
        o=cons(c,k,g)
        # ควบ เช่น กรฺ ใน เ-/แ-/โ-
        if L in('เ','แ','โ') and c in 'กคป' and (q:=re.match(f"([รลว])([{DOT}]*)(?=[ะา็])",rest)) :
            o+=cons(q[1],q[2]);rest=rest[q.end():];used+=q.end()
        T=[]
        if L=='เ': T=[("าะ",'ɔ','ʔ'),("า(?!ะ)",'a','w'),("ีย",'ia',''),("ือ",'ɯa',''),("อะ",'ə','ʔ'),("อ(?![ะาิีืุูั็])",'ə',''),("ิ",'ə',''),("ะ",'e','ʔ'),("็",'e',''),("ย(?![ะาิีืุูั็"+DOT+"])",'ə','j'),("",'e','')]
        elif L=='แ': T=[("ะ",'ɛ','ʔ'),("็",'ɛ',''),("",'ɛ','')]
        elif L=='โ': T=[("ะ",'o','ʔ'),("",'o','')]
        elif L in('ไ','ใ'): T=[("ย",'a','j'),("",'a','j')]
        else: T=[("ัวะ",'ua','ʔ'),("ัว(?![ะาิีืุูั็])",'ua',''),("ะ",'a','ʔ'),("า",'a',''),("ำ",'a','m'),("ิ",'i',''),("ี",'i',''),("ือ(?![ะาิีืุูั็])",'ə',''),("[ืึ]",'ə',''),("ุ",'u',''),("ู",'u',''),("ั",'a',''),("็อ",'ɔ',''),("็",'ɔ',''),("อ",'ɔ','')]
        for p,v,cd in T:
            if (z:=re.match(p,rest)):
                used+=z.end();
                if NAS in k: v=v[0]+NAS+v[1:]
                S.append([o,v,cd]);break
        i+=m.end()+used
        # สระสั้น + ฮ/ห = มีแต่ลมท้าย
        if S[-1][2]=='ʔ' and (z:=re.match("[ฮห](?![ะาิีืุูั็อ"+NAS+"])",w[i:])): S[-1][2]='h';i+=1
    for j,s in enumerate(S[:-1]):
        if s[1]=='a' and s[2]=='ʔ': s[2]=''
    R=[]
    for s in S:   # ควบกล้ำคำยืม เช่น ครู
        if R and R[-1][1]=='ə' and R[-1][2]=='' and R[-1][0] in('k','kʰ','p') and s[0] in('ɣ','l') and R[-1][3:]==['x']: R[-1]=[R[-1][0]+s[0],s[1],s[2]]
        else: R.append(s)
    return R
NUM={'1':'ซาตู','2':'ดูวอ','3':'ตีกฺอ','4':'ปะ','5':'ลีมอ','6':'แน','7':'ตูโยะฮ','8':'ลาแป','9':'ซือมีแล','0':'กอซง'}
def clean(t):
    t=re.sub(r'\([^)]*\)|\[[^\]]*\]',' ',t);t=re.sub('[◆○“”"]','',t)
    t=t.replace('...',' ').replace('•',',').replace('.',' ')
    t=re.sub(r'\s+/\s+',' , ',t);t=t.split('/')[0]
    return re.sub(r'\s+',' ',t).strip()
def toks(t):
    t=clean(t);out=[];last=None
    for x in re.findall(r"[\u0e01-\u0e4e\u0331\u0303']+|\d|[.!?,…]",t):
        if x in '.!?,…': out.append(x if x in '!?' else ','); continue
        if x=='ๆ':
            if last: out.append(last)
            continue
        if x.endswith('ๆ'): x=x[:-1];out.append(x);
        if x.isdigit(): x=NUM[x]
        out.append(x);last=x
    return out
def ipa(t,stress=True):
    R=[]
    for x in toks(t):
        if len(x)==1 and x in '!?,': 
            if R:R[-1]+=x
            continue
        S=word(x)
        if not S: continue
        R.append(''.join(('ˈ' if stress and j==len(S)-1 else '')+''.join(s[:3]) for j,s in enumerate(S)))
    s=' '.join(R).rstrip(',')
    return s
