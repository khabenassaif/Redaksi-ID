"""Compare sentence classification on synthetic, single-label data. No network or user inputs."""
import csv, hashlib, json, os, random, subprocess
from pathlib import Path
import sklearn
from sklearn.pipeline import make_pipeline
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, precision_recall_fscore_support

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'research'/'results'
LABELS=['NIK','HP','EMAIL','NPWP','KARTU','NONE']
SEED=731
def fixture(n,training):
    r=random.Random(SEED if training else SEED+1)
    rows=[]
    templates=(['Mohon cek {} untuk saya.', 'Apakah {} sudah terdaftar?', 'Isian terbaru saya {}.', 'Saya ingin memperbarui {}.']
               if training else ['Data di berkas adalah {}.', 'Bukti mencantumkan {}.', 'Di sana tertulis {}.'])
    for i in range(n):
        # Keep value families, suffix ranges and sentence templates separate between splits.
        uid=(3000 if training else 7000)+i
        day=1+i%28+40*(i%2)
        region=(['317101','327301'] if training else ['110101','317102'])[i%2]
        nik=f'{region}{day:02}{i%12+1:02}{(i*7+1)%99:02}{uid:04}'
        hp=('0813' if training else '0857')+str(2000+r.randrange(7000))+str(uid)
        phone=[hp,'+62 '+hp[1:4]+' '+hp[4:8]+' '+hp[8:],hp[:4]+'-'+hp[4:8]+'-'+hp[8:]]
        if not training:phone.extend([hp[:4]+'.'+hp[4:8]+'.'+hp[8:],hp[:4]+'/'+hp[4:8]+'/'+hp[8:]])
        email=('lab' if training else 'grup')+str(uid)+('@example.test' if training else '+uji@example.org')
        tax=('02' if training else '09')+f'{r.randrange(1000000000):09}'+str(uid)
        if i%2:tax=f'{tax[:2]}.{tax[2:5]}.{tax[5:8]}.{tax[8]}-{tax[9:12]}.{tax[12:]}'
        base=('411100' if training else '555500')+str(10000+r.randrange(90000))+str(uid)
        check=(-sum(sum(map(int,str(int(x)*(2-j%2)))) for j,x in enumerate(base)))%10
        cc=base+str(check)
        card=['',' ','-'][i%3].join(cc[j:j+4] for j in range(0,16,4))
        ordinary=['tiket '+str(uid),'pukul 09.00 ruang '+str(uid),'Rp'+str(uid)+'.000','stok '+str(uid)+' unit','arsip '+str(uid)+'-2026'][i%5]
        if not training:
            if i%6==0:ordinary='inventaris 98765000000'+str(uid)
            if i%6==1:ordinary='unit '+str(uid)+'@localhost'
            if i%4==0:nik=nik[:6]+'-'+nik[6:12]+'-'+nik[12:]
        for kind,value in zip(LABELS,[nik,phone[i%len(phone)],email,tax,card,ordinary]):
            rows.append([r.choice(templates).format(value),None if kind=='NONE' else kind,None if kind=='NONE' else value])
    return rows

def php(lines,folder):
    output=subprocess.check_output([os.getenv('PHP','php'),str(ROOT/'research/classify.php'),str(folder)],input=json.dumps(lines),text=True)
    return [json.loads(x) for x in output.splitlines()]

def score(truth,pred):
    cm=confusion_matrix(truth,pred,labels=LABELS)
    def metric(avg):
        return [round(float(t)*100,2) for t in precision_recall_fscore_support(truth,pred,labels=LABELS[:5],average=avg,zero_division=0)[:3]]
    each=precision_recall_fscore_support(truth,pred,labels=LABELS,zero_division=0)
    return dict(micro=metric('micro'),macro=metric('macro'),matrix=cm.tolist(),
        correct=int(cm.trace()),metrics={k:[round(float(t[i])*100,2) for t in each[:3]] for i,k in enumerate(LABELS)})

def main():
    train=fixture(300,True)
    transfer=fixture(60,False)
    tests=json.loads(subprocess.check_output(['node',str(ROOT/'research/fixtures.cjs')],input=json.dumps(transfer),text=True))
    assert len(train)==len({x[0] for x in train})==1800
    assert len(transfer)==len({x[0] for x in transfer})==360
    for idx in [0,2]:
        assert not {x[idx] for x in train if x[idx]}.intersection(x[idx] for test in tests.values() for x in test if x[idx])
    model=make_pipeline(TfidfVectorizer(analyzer='char',ngram_range=(2,5),min_df=2,sublinear_tf=True),
                        LogisticRegression(C=4,solver='lbfgs',max_iter=600,random_state=SEED))
    model.fit([x[0] for x in train],[x[1] or 'NONE' for x in train])
    assert int(model[-1].n_iter_.max())<600
    results={'seed':SEED,'train':len(train),'sklearn':sklearn.__version__,'labels':LABELS,'tests':{}}
    predictions=[]
    for name,rows in tests.items():
        lines=[x[0] for x in rows]
        truth=[x[1] or 'NONE' for x in rows]
        actual=php(lines,ROOT/'plugin/redaksi-id')
        assert actual==[x[3:] for x in rows], 'The PHP and browser filters disagree'
        rule=[x[0] for x in actual]
        ml=model.predict(lines).tolist()
        exact=sum(mask==(line.replace(value,f'[{k}_1]') if k else line) for line,k,value,_,mask in rows)
        results['tests'][name]=dict(n=len(rows),exact=exact,rule=score(truth,rule),ml=score(truth,ml),
            sha256=hashlib.sha256(json.dumps([r[:3] for r in rows]).encode()).hexdigest())
        for i,(label,a,b) in enumerate(zip(truth,rule,ml),1):
            predictions.append([name,i,label,a,b,int(a==label),int(b==label)])
        print(name,len(rows),'exact',exact,'rule / ML P,R,F1',score(truth,rule)['micro'],score(truth,ml)['micro'])
    OUT.mkdir(exist_ok=True)
    (OUT/'metrics.json').write_text(json.dumps(results,indent=2)+'\n')
    with (ROOT/'dist/prediksi.csv').open('w',newline='') as f:
        w=csv.writer(f,lineterminator='\n')
        w.writerow(['Korpus','Kasus','Acuan','Aturan','ML','Aturan_tepat','ML_tepat'])
        w.writerows(predictions)
if __name__=='__main__':main()
