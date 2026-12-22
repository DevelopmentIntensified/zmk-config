# Keymap diagram generator

Run from this folder to rebuild `index.html` from the keymap files:

    python3 gen.py && python3 build.py && python3 -c "t=open('tpl.html').read().replace('__DATA__',open('data.json').read());open('index.html','w').write(t)"

`gen.py` parses `config/corne.keymap`, `go60/config/go60.keymap` and `glove80/glove80.keymap`; `build.py` tags where each key came from. Generated files are not committed.
