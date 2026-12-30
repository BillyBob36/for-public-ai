const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = '_ _ twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const SCALES = ['', ' thousand', ' million', ' billion', ' trillion', ' quadrillion', ' quintillion'];
const ORDINAL = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };

function below1000(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[(n / 10) | 0] + (n % 10 ? `-${ONES[n % 10]}` : '');
  return `${ONES[(n / 100) | 0]} hundred${n % 100 ? ` and ${below1000(n % 100)}` : ''}`;
}

/** Digits only, any length. Very long numbers are read digit by digit. */
export function cardinal(value) {
  const digits = String(value).replace(/^0+(?=\d)/, '');
  if (digits.length > SCALES.length * 3) return [...digits].map((d) => ONES[d]).join(' ');
  if (digits === '0') return ONES[0];
  const groups = [];
  for (let end = digits.length; end > 0; end -= 3) groups.push(Number(digits.slice(Math.max(0, end - 3), end)));
  const words = [];
  for (let i = groups.length - 1; i >= 0; i--) if (groups[i]) words.push([below1000(groups[i]) + SCALES[i], i, groups[i]]);
  return words.reduce((out, [text, scale, group]) => (out ? out + (scale === 0 && group < 100 ? ' and ' : ', ') + text : text), '');
}

export function ordinal(value) {
  const words = cardinal(value).split(/(?=[ -])/);
  const last = words.pop();
  const lead = /^[ -]/.test(last) ? last[0] : '';
  const word = lead ? last.slice(1) : last;
  return words.join('') + lead + (ORDINAL[word] || (word.endsWith('y') ? `${word.slice(0, -1)}ieth` : `${word.replace(/t$/, '')}th`));
}

export function year(n) {
  if (n < 1100 || n > 2099) return cardinal(n);
  const high = (n / 100) | 0;
  const low = n % 100;
  if (high % 10 === 0 && low < 10) return cardinal(n);
  if (!low) return `${cardinal(high)} hundred`;
  return `${cardinal(high)} ${low < 10 ? `oh-${ONES[low]}` : cardinal(low)}`;
}

export const digitName = (d) => ONES[d];

/** "1,234.5" gives "one thousand, two hundred and thirty-four point five". */
export function decimal(token) {
  const [whole, part] = token.replace(/,/g, '').split('.');
  if (!/\d/.test(token)) return token;
  return part === undefined ? cardinal(whole) : `${cardinal(whole || '0')} point ${[...part].map((d) => ONES[d]).join(' ')}`;
}
