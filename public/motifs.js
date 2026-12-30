// Knitting charts. One character is one stitch: '.' is the background yarn, a b c are the row's own colours.
export const MOTIFS = {
  envelope: ['aaaaaaaaaaa', 'abaaaaaaaba', 'aabaaaaabaa', 'aaabaaabaaa', 'aaaababaaaa', 'aaaaabaaaaa', 'aaaaaaaaaaa', 'aaaaaaaaaaa'],
  dollar: ['....a....', '..aaaaa..', '.aa.a.aa.', '.aa.a....', '..aaaaa..', '....a.aa.', '.aa.a.aa.', '..aaaaa..', '....a....'],
  tooth: ['.aaa.aaa.', 'aaaaaaaaa', 'aabaaabaa', 'aaaaaaaaa', 'aaabbbaaa', '.aaaaaaa.', '.aaa.aaa.', '.aa...aa.', '.a.....a.'],
  car: ['...aaaaa...', '..abbabba..', '.aabbabbaa.', 'aaaaaaaaaaa', 'aaaaaaaaaaa', '.ccc...ccc.', '.ccc...ccc.'],
  house: ['.....a.....', '....aaa....', '...aaaaa...', '..aaaaaaa..', '.aaaaaaaaa.', '..bbbbbbb..', '..bcbbbcb..', '..bbbcbbb..', '..bbbcbbb..'],
  cake: ['..c..c..c..', '..b..b..b..', '.aaaaaaaaa.', '.ababababa.', '.aaaaaaaaa.', 'bbbbbbbbbbb', 'bbbbbbbbbbb', 'aaaaaaaaaaa'],
  book: ['aaaaa.aaaaa', 'abbba.abbba', 'aaaaa.aaaaa', 'abbba.abbba', 'aaaaa.aaaaa', 'abbba.abbba', 'aaaaa.aaaaa', '.aaaaaaaaa.'],
  clock: ['...aaaaa...', '..abbbbba..', '.abbbcbbba.', 'abbbbcbbbba', 'abbbbcccbba', 'abbbbbbbbba', '.abbbbbbba.', '..abbbbba..', '...aaaaa...'],
  phone: ['aaaaaaaaa', 'abb.b.bba', '.a.bbb.a.', '..bb.bb..', '..b...b..', '..bb.bb..', '.bbbbbbb.', '.bbbbbbb.'],
  plane: ['.....a.....', '.....a.....', '....aaa....', '....aaa....', '.aaaaaaaaa.', 'aaaaaaaaaaa', '....aaa....', '.....a.....', '...aaaaa...'],
  cat: ['a.......a', 'aa.....aa', 'aaaaaaaaa', 'abaaaaaba', 'aaaaaaaaa', 'aaaacaaaa', '.aabababa', '..aaaaaa.'],
  plant: ['..a...a..', '.aaa.aaa.', '..aa.aa..', 'aa..a..aa', '.aaaaaaa.', '....a....', '.bbbbbbb.', '..bbbbb..', '..bbbbb..'],
  code: ['..a.....a..', '.a...b...a.', 'a....b....a', 'a...b.....a', '.a..b....a.', '..a.b...a..'],
  heart: ['.aa...aa.', 'aaaa.aaaa', 'aaaaaaaaa', 'aaaaaaaaa', '.aaaaaaa.', '..aaaaa..', '...aaa...', '....a....'],
  star: ['....a....', '....a....', '...aaa...', 'aaaaaaaaa', '.aaaaaaa.', '..aaaaa..', '..aa.aa..', '.aa...aa.'],
  tree: ['.....c.....', '....aaa....', '...aabaa...', '....aaa....', '...aaaaa...', '..abaaaba..', '...aaaaa...', '..aaaaaaa..', '.aaabaaaba.', '.....b.....'],
  deer: ['a.a...a.a', '.aa...aa.', '..a...a..', '..aaaaa..', '.aabaaba.', '..aaaaa..', '...aca...', '....a....'],
};
export const names = Object.keys(MOTIFS);
export const wellDrawn = (m) => Array.isArray(m) && m.length >= 5 && m.length <= 11 && m.every((r) => typeof r === 'string' && /^[.abc]{5,13}$/.test(r) && r.length === m[0].length) && m.join('').replace(/\./g, '').length >= 10;
