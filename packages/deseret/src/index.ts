/**
 * The Deseret alphabet (𐐔𐐯𐑅𐐨𐑉𐐯𐐻), a phonemic script for English developed at
 * the University of Deseret in the 1850s. Unicode range: U+10400–U+1044F,
 * capitals first; text is written in small letters and read in either.
 */

import { lookupPhonemeKey } from '@ingglish/dictionary';
import { createScriptFormat } from '@ingglish/phonemes';

const deseret = createScriptFormat('deseret', {
  label: 'Deseret',
  letters: {
    AA: '𐐪', // U+1042A Long A (palm)
    AE: '𐐰', // U+10430 Short A (trap)
    AH: '𐐲', // U+10432 Short O (strut, stressed default)
    AH0: '𐐱', // U+10431 Short Ah (schwa)
    AO: '𐐫', // U+1042B Long Ah (thought)
    AW: '𐐵', // U+10435 Ow (mouth)
    AY: '𐐴', // U+10434 Ay (price)
    B: '𐐺', // U+1043A Bee
    CH: '𐐽', // U+1043D Chee
    D: '𐐼', // U+1043C Dee
    DH: '𐑄', // U+10444 Thee
    EH: '𐐯', // U+1042F Short E (dress)
    // No letter for ER: the vowel and Er
    ER: '𐐲𐑉',
    ER0: '𐐱𐑉',
    EY: '𐐩', // U+10429 Long E (face)
    F: '𐑁', // U+10441 Ef
    G: '𐑀', // U+10440 Gay
    HH: '𐐸', // U+10438 H
    IH: '𐐮', // U+1042E Short I (kit)
    IY: '𐐨', // U+10428 Long I (fleece)
    JH: '𐐾', // U+1043E Jee
    K: '𐐿', // U+1043F Kay
    L: '𐑊', // U+1044A El
    M: '𐑋', // U+1044B Em
    N: '𐑌', // U+1044C En
    NG: '𐑍', // U+1044D Eng
    OW: '𐐬', // U+1042C Long O (goat)
    OY: '𐑎', // U+1044E Oi (choice)
    P: '𐐹', // U+10439 Pee
    R: '𐑉', // U+10449 Er
    S: '𐑅', // U+10445 Es
    SH: '𐑇', // U+10447 Esh
    T: '𐐻', // U+1043B Tee
    TH: '𐑃', // U+10443 Eth
    UH: '𐐳', // U+10433 Short Oo (foot)
    UW: '𐐭', // U+1042D Long Oo (goose)
    V: '𐑂', // U+10442 Vee
    W: '𐐶', // U+10436 Wu
    Y: '𐐷', // U+10437 Yee
    'Y UW': '𐑏', // U+1044F Ew (/juː/)
    Z: '𐑆', // U+10446 Zee
    ZH: '𐑈', // U+10448 Zhee
  },
  lookupPhonemeKey,
  nativeLabel: '𐐔𐐯𐑅𐐨𐑉𐐯𐐻',
  wordPattern: /([\u{10400}-\u{1044F}]+)/u,
});

/** Register the Deseret output format. Safe to call multiple times. */
export const registerDeseret = deseret.register;

registerDeseret();

/** Converts ARPAbet phonemes (e.g. ["HH", "AH0", "L", "OW1"]) to Deseret script. */
export const arpabetToDeseret = deseret.fromArpabet;

/** Converts Deseret script to ARPAbet phonemes, or null if there are none. */
export const deseretToArpabet = deseret.toArpabet;
