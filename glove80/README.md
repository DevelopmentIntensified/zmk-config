# Glove80 keymap

`glove80.keymap` is the Corne layout laid onto the Glove80's 80 keys: the same
finger positions, thumb layers (Function, Numbers, Movement, Symbols, Lower) and
home row mods as `config/corne.keymap`. The extra keys are only shortcuts:
F1-F10, the number row, arrows, Page Up/Down, brackets and Magic. Everything
is also reachable the Corne way. Gaming and Age of Empires (taken from your
export, with its `goToKing` macro) are toggled from the Lower layer.

Space is on the outermost lower right thumb key (nearest the finger columns), where it was in your export, with Backspace as the mirror key on the left. Both hold a layer: Space holds Symbols, Backspace holds Movement (as in your export) and Delete holds Numbers.
On the Corne it stays on the middle thumb key.

`glove80-sunaku-extras.keymap` is the full Sunaku v52 keymap with the Corne core laid over it: the Corne layers replace v52's QWERTY, Typing, Cursor, Number, Symbol, Function, Lower and Gaming layers, and Sunaku's Emoji, World, Mouse and System layers stay (reachable from the Lower layer's toggles, and from his own keys). Mouse keys are on, so the firmware needs the HID_POINTING override. Corne behaviors are renamed with a `c_` prefix to avoid clashes. Age of Empires is not in it. Use `glove80.keymap` if this one doesn't build.

`reference-sunaku-v52-qwerty.keymap` is the untouched stock Sunaku v52 export
(commit f3594ac of sunaku/glove80-keymaps) with QWERTY first and your settings.
It is only a reference.

The Go60 has 60 keys, so Sunaku's 80-key Emoji, World, Mouse and System layers do not fit there and are left out.

Not built by this repo's CI, and untested on hardware.
