import json
d=json.load(open('data.json'))
# provenance
SRC={'goexp':'Your Go60 export','corne':'Your Corne keymap','new':'New in this merge','moergo':"MoErgo's stock Go60 config",'export':'Your Glove80 export','gaming':'Your old Corne Gaming layer'}
for b in d['boards']:
    core=set(b['core'])
    for L in b['layers']:
        n=L['name']; kind='mixed'
        if b['id']=='corne':
            kind='corne'
        elif n in('Magic','Keypad') and b['id']=='go60': kind='goexp'
        elif n=='Magic': kind='new'
        elif n=='AoE': kind='export'
        elif n=='Gaming': kind='gaming'
        elif n=='Mouse': kind='new'
        else: kind='mixed'
        L['kind']=kind
        for i,k in enumerate(L['keys']):
            if b['id']=='corne': k['s']='corne'
            elif kind=='mixed': k['s']='corne' if i in core else 'new'
            else: k['s']=kind if kind!='gaming' else ('gaming' if i in core else 'new')
    # Corne: mark the 3 edits as new
    if b['id']=='corne':
        for L in b['layers']:
            if L['name']=='Movement':
                for i in (1,7,8): L['keys'][i]['s']='new'
json.dump(d,open('data.json','w'))
