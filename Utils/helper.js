
function parseHeight(heightStr) {
  if (!heightStr) return null;
  const match = heightStr.match(/(\d+)ft\s?(\d+)?in?/i);
  if (!match) return null;
  const feet = parseInt(match[1] || 0);
  const inches = parseInt(match[2] || 0);
  return feet * 30.48 + inches * 2.54;
}

function parseIncome(incomeStr) {
  if (!incomeStr) return null;

  const clean = incomeStr.replace(/AU\$|A\$|\$|,/g, '').trim();

  if (clean.includes('-')) {
    const [min, max] = clean.split('-').map(x => parseInt(x.trim()));
    return { min, max };
  }

  if (/Up to/i.test(incomeStr)) {
    const max = parseInt(clean.match(/\d+/)[0]);
    return { min: 0, max };
  }

  if (/More than/i.test(incomeStr)) {
    const min = parseInt(clean.match(/\d+/)[0]);
    return { min, max: Infinity };
  }

  return null;
}


// True for abbreviated qualifications such as "B.Tech", "MBBS", "BSc", "M.Sc IT", "B.E. / B.Tech".
// Full forms ("Bachelor of Technology", "Diploma", "Doctorate") are kept.
const SHORT_FORM_FILLER = new Set(["and", "in", "of", "&", "-", "/"]);
function isShortFormQualification(value) {
  const text = String(value || "").trim();
  if (!text) return false;

  const tokens = text
    .split(/[\s/,]+/)
    .map((t) => t.replace(/^[(\[]+|[)\]]+$/g, ""))
    .filter((t) => t && !SHORT_FORM_FILLER.has(t.toLowerCase()));
  if (tokens.length === 0) return false;

  const isAbbreviation = (t) =>
    /^[A-Za-z]{1,3}\.([A-Za-z]{1,6}\.?)*$/.test(t) || // B.Tech  B.E.  M.Sc.  Ph.D
    /^[A-Z]{2,6}$/.test(t) ||                           // MBBS  MBA  BCA  IT
    /^[A-Z][a-z]*[A-Z][a-z]*$/.test(t);                 // BTech  BSc  PhD  MPhil

  return tokens.every(isAbbreviation);
}

export { parseHeight, parseIncome, isShortFormQualification };
