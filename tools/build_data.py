import json, re, os, collections
root='/tmp/claude-0/-home-claude/e917cc6b-66e0-5242-92db-17e271d25710/scratchpad'
# idx, folder, key, name, subject, groups
BANKS=[
 (1,'anat','anat','Anatomy','Anatomy',[('Head and Neck',1,14),('Neuroanatomy',15,26)]),
 (2,'cvs','cvs','CVS Physiology','Physiology',None),
 (3,'mcq','git','GIT Physiology','Physiology',None),
 (4,'sens','sens','Sensory Physiology','Physiology',None),
 (5,'hema','hema','Hematology','Physiology',None),
 (6,'phys','pphys','Practical Physiology','Physiology',None),
 (7,'aa','aa','Amino Acids','Biochemistry',None),
 (8,'nuc','nuc','Nucleic Acids','Biochemistry',None),
 (9,'bio','vit','Vitamins','Biochemistry',None),
 (10,'prac','pbio','Practical Biochemistry','Biochemistry',None),
]
out={'banks':[],'q':[]}
tot=0
for idx,folder,key,name,subj,groups in BANKS:
    bank=json.load(open(f'{root}/{folder}/web/bank.json',encoding='utf8'))
    html=open(f'{root}/{folder}/web/trainer.html',encoding='utf8').read()
    m=re.search(r'var LEC\s*=\s*\{(.*?)\n  \};',html,re.S)
    lec={}
    for n,a,b in re.findall(r"(\d+):\s*\['((?:[^'\\]|\\.)*)',\s*'((?:[^'\\]|\\.)*)'\]",m.group(1)):
        lec[int(n)]=[a.replace("\\'","'"),b.replace("\\'","'")]
    used=sorted({q['lec'] for q in bank}); assert set(used)<=set(lec),(key,used,list(lec))
    out['banks'].append({'idx':idx,'key':key,'name':name,'subj':subj,'lec':{str(k):v for k,v in lec.items()},
      'groups':[{'name':g[0],'from':g[1],'to':g[2]} for g in groups] if groups else None})
    for q in bank:
        assert 0<=q['a']<len(q['o']), (key,q['id'])
        r={'i':idx*10000+q['id'],'b':idx,'l':q['lec'],'q':q['q'],'o':q['o'],'a':q['a']}
        e=q.get('e','')
        if e and e!='Per the lecture slides.': r['e']=e
        if q.get('x'): r['x']=q['x']
        if q.get('hy'): r['h']=1
        if q.get('img'): r['m']=q['img']
        out['q'].append(r)
    print(key,len(bank),collections.Counter(len(q['o']) for q in bank))
ids=[q['i'] for q in out['q']]; assert len(ids)==len(set(ids))
s=json.dumps(out,ensure_ascii=False,separators=(',',':'))
open('qb/bank.json','w',encoding='utf8').write(s)
print('questions',len(ids),'MB',round(len(s.encode())/1e6,2))
