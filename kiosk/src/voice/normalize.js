// Written text to spoken text. Follows the rules of tts_norm.py in KittenTTS (Apache-2.0),
// because the voice was trained on text prepared that way.
import { cardinal, decimal, digitName, ordinal, year } from './numbers.js';

const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const UNITS = {
  km: 'kilometres', mi: 'miles', cm: 'centimetres', mm: 'millimetres', kg: 'kilograms', lb: 'pounds', lbs: 'pounds',
  oz: 'ounces', ml: 'millilitres', l: 'litres', ft: 'feet', in: 'inches', hr: 'hours', hrs: 'hours', min: 'minutes',
  mins: 'minutes', sec: 'seconds', secs: 'seconds', ms: 'milliseconds', gb: 'gigabytes', mb: 'megabytes',
  kb: 'kilobytes', tb: 'terabytes', hz: 'hertz', khz: 'kilohertz', mhz: 'megahertz', ghz: 'gigahertz',
  kw: 'kilowatts', mph: 'miles per hour', kph: 'kilometres per hour', g: 'grams', m: 'metres',
};
const MAGNITUDE = { k: 'thousand', m: 'million', b: 'billion', t: 'trillion' };
const FRACTIONS = { '1/2': 'a half', '1/3': 'a third', '2/3': 'two thirds', '1/4': 'a quarter', '3/4': 'three quarters', '1/8': 'an eighth' };
const DAYS_MONTHS = {
  Mon: 'Monday', Tue: 'Tuesday', Tues: 'Tuesday', Wed: 'Wednesday', Weds: 'Wednesday', Thu: 'Thursday', Thur: 'Thursday',
  Thurs: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday', Jan: 'January', Feb: 'February', Mar: 'March',
  Apr: 'April', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Sept: 'September', Oct: 'October',
  Nov: 'November', Dec: 'December',
};
const SHORT = {
  mr: 'Mister', mrs: 'Missus', ms: 'Miss', dr: 'Doctor', prof: 'Professor', rev: 'Reverend', hon: 'Honourable',
  ext: 'extension', approx: 'approximately', vs: 'versus', est: 'estimated', dept: 'department', univ: 'university',
  fig: 'figure', eq: 'equation', ref: 'reference', vol: 'volume', incl: 'including', excl: 'excluding', min: 'minimum',
  max: 'maximum', avg: 'average', mt: 'mount', ft: 'fort', appt: 'appointment', pp: 'pages', jr: 'Junior', sr: 'Senior',
  inc: 'Incorporated', ltd: 'Limited', corp: 'Corporation', mins: 'minutes', hrs: 'hours', wks: 'weeks', yrs: 'years',
};
const SYMBOLS = {
  '%': ' percent ', '&': ' and ', '@': ' at ', '+': ' plus ', '=': ' equals ', '\u00d7': ' times ', '\u00f7': ' divided by ',
  '<': ' less than ', '>': ' greater than ', '~': ' about ', '\u00b0': ' degrees ', '\u20ac': ' euros ', '\u00a3': ' pounds ',
  '\u00a5': ' yen ', '\u00a9': ' copyright ', '\u2122': ' trademark ', '\u00a7': ' section ',
};
const ROMANS = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12 };
const NUMBER = '\\d+(?:,\\d{3})*(?:\\.\\d+)?';
const SENTENCE = /^\s+(?:The|It|This|That|These|In|We|They|He|She|But|And|However|A|An|If|For|As|At|You|There)\b/;
const TLD = 'com|org|net|co|io|ai|eu|gov|edu|ch|sg|es|de|fr|pl|uk|us';

// "3:45 p.m." must not swallow the full stop that ends the sentence.
const keepStop = (match, rest, out) => (match.endsWith('.') && (!rest.trim() || /^\s+\p{Lu}/u.test(rest)) ? `${out}.` : out);

const money = (name) => (_, amount, suffix) => {
  const plain = amount.replace(/,/g, '');
  if (suffix) return `${decimal(plain)} ${MAGNITUDE[suffix.toLowerCase()] || suffix.toLowerCase()} ${name}s`;
  const [whole, part] = plain.split('.');
  const main = `${cardinal(whole)} ${name}${Number(whole) === 1 ? '' : 's'}`;
  const cents = Number(`${part || ''}00`.slice(0, 2));
  const small = name === 'pound' ? 'pence' : cents === 1 ? 'cent' : 'cents';
  return cents ? `${main} and ${cardinal(cents)} ${small}` : main;
};

const sum = (sign) => new RegExp(`${sign}\\s?(${NUMBER})(?:\\s?([KkMmBbTt]\\b|thousand\\b|million\\b|billion\\b|trillion\\b))?`, 'g');

function dates(s) {
  return s
    .replace(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g, (all, y, m, d) =>
      m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${MONTHS[m - 1]} ${ordinal(d)}, ${year(+y)}` : all)
    .replace(/\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/g, (all, a, b, y) => {
      if (!(a >= 1 && a <= 12 && b >= 1 && b <= 31)) return all;
      const full = +y < 100 ? +y + (+y < 50 ? 2000 : 1900) : +y;
      return `${MONTHS[a - 1]} ${ordinal(b)}, ${year(full)}`;
    })
    .replace(new RegExp(`\\b(${MONTHS.join('|')})\\s+(\\d{1,2}),?\\s+(\\d{4})\\b`, 'gi'), (_, m, d, y) => `${m} ${ordinal(d)}, ${year(+y)}`)
    .replace(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTHS.join('|')})\\b`, 'g'), (_, d, m) => `${ordinal(d)} of ${m}`);
}

function times(s) {
  return s
    .replace(/\b(\d{1,2}):(\d{2})(?:\s*([ap]\.?m\.?))?/gi, (all, hh, mm, half, at, whole) => {
      let h = +hh;
      const m = +mm;
      if (h > 23 || m > 59) return all;
      let suffix = half ? (/^a/i.test(half) ? ' AM' : ' PM') : '';
      if (!half && h === 0) [h, suffix] = [12, ' AM'];
      const hour = cardinal(h <= 12 || !suffix ? h : h - 12);
      const spoken = m === 0 ? (suffix ? hour : `${hour} o'clock`) : `${hour} ${m < 10 ? 'oh ' : ''}${cardinal(m)}`;
      return keepStop(all, whole.slice(at + all.length), spoken + suffix);
    })
    .replace(/\b(\d{1,2})\s*([ap])\.?m\.?(?![a-z])/gi, (all, h, half, at, whole) =>
      h >= 1 && h <= 12 ? keepStop(all, whole.slice(at + all.length), `${cardinal(h)} ${/a/i.test(half) ? 'AM' : 'PM'}`) : all);
}

function phones(s) {
  return s.replace(/\b(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]\d{3}[-.\s]?\d{0,4}\b/g, (all) => {
    const digits = all.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 11) return all;
    const start = digits.length === 11 && digits[0] === '1' ? 1 : 0;
    const groups = [digits.slice(0, start), digits.slice(start, start + 3), digits.slice(start + 3, start + 6), digits.slice(start + 6)];
    return groups.filter(Boolean).map((g) => [...g].map(digitName).join(' ')).join(', ');
  });
}

function units(s) {
  const names = Object.keys(UNITS).sort((a, b) => b.length - a.length).join('|');
  return s
    .replace(new RegExp(`\\b(${NUMBER})\\s?(${names})\\b`, 'gi'), (all, n, unit) => {
      // "10 in 2025" is not ten inches
      if (unit === 'in' && /\s/.test(all)) return all;
      if (unit === 'M' || unit === 'G') return all;
      const word = UNITS[unit.toLowerCase()];
      return `${decimal(n)} ${/^1(\.0)?$/.test(n) ? word.replace(/s$/, '') : word}`;
    })
    .replace(/([-\u2212]?)(\d+(?:\.\d+)?)\s?\u00b0\s?([CF])\b/gi, (_, minus, n, scale) =>
      `${minus ? 'minus ' : ''}${decimal(n)} degrees ${/c/i.test(scale) ? 'Celsius' : 'Fahrenheit'}`);
}

function abbreviations(s) {
  s = s
    .replace(/\bSt\.\s+(?=[A-Z])/g, 'Saint ')
    .replace(/\bSt\.(?=\s*$)/g, 'Street.')
    .replace(/\bSt\.(?=\s*["')])/g, 'Street.')
    .replace(/\bSt\.(?!\s+[A-Z])/g, 'Street')
    .replace(/\bAve\./g, 'Avenue')
    .replace(/\bRd\./g, 'Road')
    .replace(/\bBlvd\./g, 'Boulevard')
    .replace(/\bNo\.\s*(?=\d)/g, 'number ')
    .replace(/\bNos\.\s*(?=\d)/g, 'numbers ')
    .replace(new RegExp(`\\b(${Object.keys(DAYS_MONTHS).join('|')})\\.`, 'g'), (_, k) => DAYS_MONTHS[k]);
  return s.replace(new RegExp(`\\b(${Object.keys(SHORT).join('|')})\\.`, 'gi'), (_, k) => SHORT[k.toLowerCase()]);
}

function numbers(s) {
  return s
    .replace(/(?<![\p{L}\p{N}_.])[-\u2212](\d)/gu, 'minus $1')
    .replace(new RegExp(`\\b${NUMBER}\\b`, 'g'), (token) => (/^\d{4}$/.test(token) && token >= 1100 && token <= 2099 ? year(+token) : decimal(token)));
}

export function normalize(text) {
  let s = String(text)
    .normalize('NFKC')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d\u00ab\u00bb]/g, '"')
    .replace(/\u2014/g, ' - ')
    .replace(/\u2013/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/https?:\/\/\S+|www\.\S+/g, ' link ')
    .replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, ' email address ')
    .replace(/\be\.\s?g\.,?/gi, 'for example,')
    .replace(/\bi\.\s?e\.,?/gi, 'that is,')
    .replace(/\betc\.(?=\s*$|\s+[A-Z])/g, 'etcetera.')
    .replace(/\betc\.?(?![\p{L}])/gu, 'etcetera')
    .replace(/\bvs\.?(?=\s)/gi, 'versus')
    .replace(new RegExp(`\\b([\\w-]+)\\.(${TLD})\\b(?!\\.\\w)`, 'g'), (all, name, tld) =>
      /^\d+$/.test(name) ? all : `${name} dot ${tld.length === 2 && tld !== 'co' ? tld.toUpperCase() : tld}`)
    // U.S. and U.K. are read letter by letter, without a pause at each dot
    .replace(/\b(?:\p{L}\.){2,}/gu, (all, at, whole) => {
      if (/^[ap]\.m\.$/i.test(all)) return all;
      const rest = whole.slice(at + all.length);
      return all.replace(/\./g, '').toUpperCase() + (!rest.trim() || SENTENCE.test(rest) ? '.' : '');
    })
    .replace(/\bPh\.\s?D\b\.?/g, 'PhD')
    .replace(/(\d)-(?=\d+(?:\.\d+)?B\b)/g, '$1, ')
    .replace(/\bkm\/h\b/g, 'kph')
    .replace(/#(?=\d)/g, 'number ')
    .replace(/\+\d{1,3}(?:[\s.-]?\d{2,4}){2,5}\b/g, (all) => `plus ${[...all.replace(/\D+/g, ' ').trim()].map((c) => (c === ' ' ? ',' : digitName(c))).join(' ').replace(/ ,/g, ',')}`);
  s = phones(times(dates(s)))
    .replace(sum('\\$'), money('dollar'))
    .replace(sum('\u20ac'), money('euro'))
    .replace(sum('\u00a3'), money('pound'))
    .replace(/\b(\d+)\.(\d+)\.(\d+)\b/g, (_, ...parts) => parts.slice(0, 3).map(cardinal).join(' point '))
    .replace(/\b(\d{1,3})\/(\d{1,3})\b/g, (all, a, b) =>
      FRACTIONS[all] || (+b === 0 ? all : `${cardinal(a)} ${ordinal(b)}${+a === 1 ? '' : 's'}`))
    .replace(new RegExp(`\\b(${NUMBER})\\s*([KMBT])\\b`, 'g'), (_, n, k) => `${decimal(n)} ${MAGNITUDE[k.toLowerCase()]}`);
  s = abbreviations(units(s))
    .replace(/\b(chapter|section|part|volume|book|act|phase|appendix|world war|type|class|figure|table|step|stage)\s+([IVX]{1,4})\b/gi,
      (all, what, roman) => (ROMANS[roman.toLowerCase()] ? `${what} ${cardinal(ROMANS[roman.toLowerCase()])}` : all))
    .replace(/\b(\d+)(?:st|nd|rd|th)\b/gi, (_, n) => ordinal(n))
    .replace(/\b(1[1-9]\d\d|20\d\d)\s?-\s?(1[1-9]\d\d|20\d\d)\b/g, (_, a, b) => `${year(+a)} to ${year(+b)}`)
    .replace(/\b(\d+)\s?[-\u2013\u2014]\s?(\d+)\b/g, (_, a, b) => `${cardinal(a)} to ${cardinal(b)}`);
  for (const [symbol, words] of Object.entries(SYMBOLS)) s = s.replaceAll(symbol, words);
  return numbers(s)
    .replace(/:/g, ',')
    .replace(/[_*`^|\\/[\]{}<>#]/g, ' ')
    .replace(/\s+([.,!?;])/g, '$1')
    .replace(/([.,!?;])(?=[^\s"',.!?;)])/g, '$1 ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
