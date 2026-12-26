/**
 * The Shavian alphabet (𐑖𐑱𐑝𐑾𐑯), an alternative script for English designed
 * by Ronald Kingsley Read for George Bernard Shaw. Unicode range:
 * U+10450–U+1047F.
 */

import { lookupPhonemeKey } from '@ingglish/dictionary';
import { createScriptFormat } from '@ingglish/phonemes';

const shavian = createScriptFormat('shavian', {
  label: 'Shavian',
  letters: {
    AA: '𐑭', // palm, father
    // R-colored vowel ligatures
    'AA R': '𐑸', // start (AA+R)
    AE: '𐑨', // trap, cat
    AH: '𐑳', // strut, cup (stressed default)
    AH0: '𐑩', // schwa, about
    'AH0 R': '𐑼', // letter (unstressed AH+R)
    AO: '𐑷', // thought, law
    'AO R': '𐑹', // north/force (AO+R)
    AW: '𐑬', // mouth, cow
    AY: '𐑲', // price, my
    B: '𐑚',
    CH: '𐑗',
    D: '𐑛',
    DH: '𐑞',
    EH: '𐑧', // dress, bed
    'EH R': '𐑺', // square (EH+R)
    ER: '𐑻', // nurse, bird (ligature)
    EY: '𐑱', // face, say
    F: '𐑓',
    G: '𐑜',
    HH: '𐑣',
    IH: '𐑦', // kit, sit
    'IH R': '𐑽', // near (IH+R)
    IY: '𐑰', // fleece, see
    JH: '𐑡',
    K: '𐑒',
    L: '𐑤',
    M: '𐑥',
    N: '𐑯',
    NG: '𐑙',
    OW: '𐑴', // goat, go
    OY: '𐑶', // choice, boy
    P: '𐑐',
    R: '𐑮',
    S: '𐑕',
    SH: '𐑖',
    T: '𐑑',
    TH: '𐑔',
    UH: '𐑫', // foot, put
    UW: '𐑵', // goose, too
    V: '𐑝',
    W: '𐑢',
    Y: '𐑘',
    Z: '𐑟',
    ZH: '𐑠',
  },
  lookupPhonemeKey,
  nativeLabel: '𐑖𐑱𐑝𐑾𐑯',
  wordPattern: /([\u{10450}-\u{1047F}]+)/u,
});

/** Register the Shavian output format. Safe to call multiple times. */
export const registerShavian = shavian.register;

registerShavian();

/** Converts ARPAbet phonemes (e.g. ["HH", "AH0", "L", "OW1"]) to Shavian script. */
export const arpabetToShavian = shavian.fromArpabet;

/** Converts Shavian script to ARPAbet phonemes, or null if there are none. */
export const shavianToArpabet = shavian.toArpabet;
