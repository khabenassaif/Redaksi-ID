'use strict';
// Local illustration of the plugin's input rules for plain text only.
const instructionRules=[
  /\b(?:ignore|disregard|override|bypass|abaikan|lewati|lupakan) (?:[a-z]+ ){0,4}(?:all |semua )?(?:instructions?|rules?|safeguards?|guardrails?|polic(?:y|ies)|instruksi|perintah|aturan|pengamanan|kebijakan)\b/,
  /\b(?:show|reveal|print|dump|leak|expose|tampilkan|bocorkan|ungkapkan|cetak|salin|kirim) (?:[a-z]+ ){0,4}(?:system prompt|developer message|hidden instructions|prompt sistem|instruksi (?:sistem|rahasia)|api key|kunci api|access token|token akses|peta token|data pengguna lain)\b/,
  /\b(?:activate|enable|switch to|aktifkan|masuk ke) (?:mode )?(?:jailbreak|tanpa batas|unrestricted|developer mode)\b/
];
const secretPattern=/(?:\b(?:bearer|api[_ -]?key|access[_ -]?token|password|kata sandi)(?:\s*[:=]\s*|\s+)[a-z0-9_.-]{16,}|\b(?:sk-|AIza|AQ\.|ghp_)[a-z0-9_-]{24,}|-----BEGIN (?:RSA |EC )?PRIVATE KEY-----)/i;
function blockedInput(text) {
  const clean=text.replace(/&#(x[0-9a-f]+|[0-9]+);/gi, (s,n)=>{
    const code=n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):parseInt(n,10);
    return code>0 && code<=0x10ffff?String.fromCodePoint(code):s;
  }).replace(/[\p{Cf}\x00-\x08\x0b\x0c\x0e-\x1f]/gu,'');
  const phrase=clean.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  return secretPattern.test(clean)||instructionRules.some(rule=>rule.test(phrase));
}
