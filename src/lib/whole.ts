// src/lib/whole.ts — the joints of a running text at which a line must not turn, although a browser would turn it there. Each
// joint is wrapped by itself in `.whole` (white-space: nowrap, base.css), with a character on both sides of the place: at
// the edge of such a span the text around it decides, and the line turns after all. So a word next to a joint may still move
// to the next line, no run grows wider than its column, and the characters stay the text's own: a copy of it is exact.

/** One character of the text, never half of an entity Markdown writes ("&lt;"). */
const CHAR = '[^\\s&;<>]';
const SIGN = ' (?:[=≈<>≥≤×÷±]|[+−](?! \\()|&lt;|&gt;) ';
const JOINTS = [
  '[)\\]%”’][가-힣]', // a closing mark and the particle after it: "(Riot API)만으로", "20%에서"
  '[^\\s·]·(?=\\S)', // a middot between two words stays with the first: "신호등·횡단보도"
  `${CHAR} [·→](?= )`, // and between two phrases: "LG Aimers 7기 · DACON"; an arrow the same: "SK → SSG"
  `© ${CHAR}`, // the sign and its owner: "© OpenStreetMap"
  '(?<=\\d)–\\d', // a range: "30–35m"
  `${CHAR}${SIGN}(?:${CHAR}${SIGN})*${CHAR}`, // a formula: "t = −4.8485", "1 < p < 2"
  `${CHAR} [+−](?= \\()`, // a sum turns after its sign when a bracket follows: "α·BiGRU +" / "(1 − α)·LightGBM"
  `${CHAR}=${CHAR}`, // a key and what it stands for: "0=일반 주거지역"
  '(?:그림|표|Figures?|Figs?\\.|Table) \\d', // a figure's number: "그림 1"
  '\\d (?:m|km|cm|s|ms|px|KB|MB|GB)\\b', // a value and its unit: "300 m"
  '(?<![\\p{L}\\p{N}-])[\\p{L}\\p{N}]{1,4}(?:-[\\p{L}\\p{N}]{1,4})*-[\\p{L}\\p{N}]', // a short first half: "t-검정", "out-of-fold"
  '-(?:[가-힣]|[\\p{L}\\p{N}]{1,3}(?![\\p{L}\\p{N}]))', // a short second half, a hyphen before Korean: "follow-up", "COVID-19", "모델-기반"
];
/** A web address may turn anywhere, so none of its parts is a joint. */
const JOINT = new RegExp(`((?<!://\\S*)(?:${JOINTS.join('|')}))`, 'u');

/** The text cut at its joints: every second piece is one. */
export function atJoints(text: string): string[] {
  return text.split(JOINT);
}

/** The same for rendered Markdown: only the text between the tags is touched, and none inside code. */
export function wholeHtml(html: string): string {
  let code = 0;
  // A quoted attribute value may hold a raw '>': the tag runs to the first '>' outside quotes.
  return html.split(/(<!--[\s\S]*?-->|<\/?[a-zA-Z](?:[^>"']|"[^"]*"|'[^']*')*>)/).map((part, i) => {
    if (i % 2 === 1) {
      if (/^<\/(?:code|pre)\b/i.test(part)) code -= 1;
      else if (/^<(?:code|pre)\b/i.test(part)) code += 1;
      return part;
    }
    return code > 0 ? part : atJoints(part).map((piece, at) => (at % 2 === 1 ? `<span class="whole">${piece}</span>` : piece)).join('');
  }).join('');
}
