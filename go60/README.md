# Go60 keymap

`config/go60.keymap` is the Corne keymap (QWERTY, home row mods, Typing, Movement,
Numbers, Symbols, Function, Lower) laid onto the Go60's 60 keys, plus MoErgo's
stock Magic layer (Bluetooth, RGB, bootloader) and trackpad listeners.
Built on MoErgo's official go60-zmk-config; use that repo's workflow and
MoErgo's ZMK fork to build it. It is not built by this repo's CI and is untested.

- Corne rows 1-3 are Go60 rows 2-4. Row 1 is a number row, and the extra
  row 5 has brackets, parentheses and Page Up/Down.
- Thumbs: the Corne's six thumb keys map to the Go60's six thumb-cluster keys.
  Space sits on the middle right thumb key (as in your Go60 export), and Backspace is the mirror key on the left.
  The Corne has Space in the middle thumb key.
- Gaming is toggled from the Lower layer; the Factory layer is dropped. Hold-trigger positions are remapped to Go60 positions.

## Trackpad click layer

Moving either trackpad turns on the Mouse layer for 300 ms after the last touch,
then it turns itself off (`zip_temp_layer`, as in MoErgo's own config). While it
is on, the thumb keys click: left thumb outer to inner is right, middle, left
click, and right thumb inner to outer is left, middle, right click. Typing
elsewhere is unaffected, and the stock trackpad scaling and right-click tap mapping are kept.

## From your Go60 export

Key order matches the POS_ names in your export. Kept from it: the Keypad layer (hold or
double-tap the key at position 53, above the right thumb cluster), the Magic layer, and the left
trackpad speed, Y-invert and scroll settings. The SymbolNav layer is not carried over.
Space is on the middle right thumb key, as in your export, and Backspace mirrors it on the left.
