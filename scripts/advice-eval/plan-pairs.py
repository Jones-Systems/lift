"""plan-pairs.py CASES.json NEW_CARDS.json OLD_CARDS.json OUT.json  -> pairs for judge.py, skipping identical cards. Prints counts."""
import json,sys
cases,new,old,out=sys.argv[1:]; cases={c['id']:c for c in json.load(open(cases))}; a,b=[{r['id']:r for r in json.load(open(f))} for f in(new,old)]
def who(c): return c['persona']+f" App answers: goals {', '.join(c['goals'])}; experience {c['background']}; equipment {', '.join(c['equipment'])}; {c['minutes']} minutes; {c['days']} days a week."
P=[{'id':i,'persona':who(c),'x':a[i]['card'],'y':b[i]['card']} for i,c in cases.items() if a[i]['plan'] and b[i]['plan'] and a[i]['card']!=b[i]['card']]
json.dump(P,open(out,'w')); print('judged',len(P),'identical',sum(a[i]['card']==b[i]['card'] for i in cases),'of',len(cases))
