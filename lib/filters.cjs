// Solo se admiten énfasis y saltos de línea. El contenido libre nunca se interpreta como HTML.
function htmlText(text, role) {
  const em = role === 'oporto_subtitle' ? '<em style="color:var(--rose-lt);" data-i18n="oporto_subtitle_em">' : '<em>';
  return String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replace(/\*([^*\n]+)\*/g, (_, phrase) => em + phrase + '</em>').replace(/\n/g, '<br>');
}

function jsText(value, quote = '"') {
  const encoded = JSON.stringify(String(value)).slice(1, -1).replace(/<(?=\/?script|!--)/gi, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return quote === "'" ? "'" + encoded.replace(/\\"/g, '"').replaceAll("'", "\\'") + "'" : '"' + encoded + '"';
}

function jsonScript(value, spaces) {
  return JSON.stringify(value, null, spaces).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

module.exports = {
  htmlText,
  jsText,
  jsonScript,
  padded: value => String(value).padStart(2, '0'),
  mediaMime: value => value.toLowerCase().endsWith('.webm') ? 'video/webm' : 'video/mp4',
  relativeAsset: value => value.slice(1),
  spaced: value => value.replace(/([^ ])<br>/g, '$1 <br>'),
  arrow: value => value.replace(/↗$/, '<span aria-hidden="true">↗</span>')
};
