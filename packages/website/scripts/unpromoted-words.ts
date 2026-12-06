/**
 * Words the site answers for but does not hold up as examples. They keep their
 * pages and still appear in a full rhyme list, after every other word; they are
 * left out of introductions, near rhymes, related links and index pages.
 */

/** Slurs and adult words. */
const ADULT = new Set(
  `anal anus arse arsehole ass asses asshole assholes bastard bastards bitch bitches bitching
  bitchy blowjob boner boob boobs bugger buggers bullshit bullshitting chink chinks clitoris
  cock cocks cocksucker coon coons cum cunt dick dickhead dicks dildo dildos dyke dykes
  ejaculate ejaculation erection erections erotic fag faggot fags fuck fucked fucker fuckers
  fucking fucks goddamn gook ho hoe hoes homo hooker hookers horny horseshit incest jackass jap
  kinky kraut masturbate masturbated masturbating masturbation midget midgets molest molested
  molester molesting motherfucker motherfuckers motherfucking nazi nazis negro negroes nigger
  niggers nipple nipples nympho orgasm orgasms orgies orgy pedophile pedophiles penis penises
  pimp pimps piss pissed pisses pissing polack poof porn porno pornographic pornography prick
  pricks prostitute prostitutes prostitution pubic puss pussies pussy queer queers rape raped
  rapes raping rapist rapists retard retarded retards semen sex sexed sexes sexy shag shagging
  shit shithead shitload shits shitting shitty slut sluts slutty sodomy sperm spic stripper
  strippers suck sucked sucker suckers sucking sucks testicle testicles tit tits twat vagina
  vaginal wank wanker wankers whore whorehouse whores wop wops`.split(/\s+/)
);

/** "re" counts as common only because the corpus splits "you're" in two. */
const CONTRACTION_PIECES = new Set(['re']);

/** True for a slur, an adult word, half a contraction, or an abbreviation ("mr", "lb"). */
export function isUnpromoted(word: string): boolean {
  return ADULT.has(word) || CONTRACTION_PIECES.has(word) || !/[aeiouy]/.test(word);
}
