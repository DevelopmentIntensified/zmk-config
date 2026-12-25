import json
d=json.load(open('data.json'))
# provenance
SRC={'v52':"Sunaku's v52",'goexp':'Your Go60 export','corne':'Your Corne keymap','new':'New in this merge','moergo':"MoErgo's stock Go60 config",'export':'Your Glove80 export','gaming':'Your old Corne Gaming layer'}
for b in d['boards']:
    core=set(b['core'])
    for L in b['layers']:
        n=L['name']; kind='mixed'
        if b['id']=='corne':
            kind='corne'
        elif n in('Magic','Factory','Emoji','World','System','Mouse keys'): kind='v52'
        elif n=='Trackpad click': kind='new'
        elif n in('AoE','AoE2'): kind='export'
        elif n=='Gaming': kind='gaming'
        L['kind']=kind
        for i,k in enumerate(L['keys']):
            if b['id']=='corne': k['s']='corne'
            elif kind=='mixed': k['s']='v52' if k.get('v') else ('corne' if i in core else 'new')
            else: k['s']=kind if kind!='gaming' else ('gaming' if i in core else 'new')
    # Corne: mark the 3 edits as new
    if b['id']=='corne':
        for L in b['layers']:
            if L['name']=='Movement':
                for i in (1,7,8): L['keys'][i]['s']='new'
json.dump(d,open('data.json','w'))
