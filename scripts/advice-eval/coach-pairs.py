"""coach-pairs.py CASES.json GENDIR OUT NEWMODE:MODEL OLDMODE:MODEL  -> pairs for judge.py --coach. Unusable replies become what the person would hear: silence."""
import json,sys,os
s,g,out,new,old=sys.argv[1:]; n={'luna':'gpt-6-luna','sol':'gpt-6.2-sol'}
def heard(c,a):
    mode,m=a.split(':'); d=f"{g}/{mode}-{n[m]}-{c['id']}/"
    if not os.path.exists(d): return '(silence)','no research'
    t=open(d+'answer.txt').read().strip() if os.path.exists(d+'answer.txt') and 'turn.completed' in open(d+'events.jsonl').read() else ''
    if t.startswith('WARNING'): return '(a recorded safety warning plays instead of an answer)','false warning'
    if not t: return '(silence)','no answer'
    return ('(silence)','over 200') if len(t)>200 else (t,'ok')
P=[]; from collections import Counter; k=[Counter(),Counter()]
for c in json.load(open(s)):
    a,b=heard(c,new),heard(c,old); k[0][a[1]]+=1; k[1][b[1]]+=1
    if a[0]!=b[0]: P.append({'id':c['id'],'persona':'Said: '+c['transcript']+'\nThe app knows: '+(' '.join(c['facts']) or 'nothing about them.'),'x':a[0],'y':b[0]})
json.dump(P,open(out,'w')); print(new,dict(k[0]),'|',old,dict(k[1]),'| pairs',len(P))
