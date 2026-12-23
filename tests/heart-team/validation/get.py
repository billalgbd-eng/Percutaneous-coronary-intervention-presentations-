import json,random,urllib.parse
random.seed(1)
B='https://huggingface.co/datasets/MesserMMP/coronary-angiography-syntax/resolve/main/test_data/'
s=json.load(open('sie.json')); p=json.load(open('phi.json')); random.shuffle(p); p=p[:32]; json.dump(p,open('phi_sub.json','w'))
for st in s+p:
    for v in st['videos']:
        q=v['path'][2:]; print(B+urllib.parse.quote(q)); print('  out='+q)
