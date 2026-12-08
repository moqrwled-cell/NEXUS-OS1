/**
 * Nexus ContractGuard Enterprise — Contract Metadata Detector
 * Deterministic In-Browser Extractor for Agreement Title and Executing Parties.
 * ABA Model Rule 1.6 Certified (Zero External Cloud Transmission).
 */

/**
 * Extracts agreement title, client party, and counterparty from contract text and filename.
 * 
 * @param {string} text - Raw contract draft text
 * @param {string} [fileName=''] - Optional uploaded file name
 * @returns {{ title: string; clientParty: string; counterparty: string }}
 */
export function detectContractMetadata(text = '', fileName = '') {
  if (!text || typeof text !== 'string') {
    return { title: '', clientParty: '', counterparty: '' };
  }

  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let detectedTitle = '';
  let detectedClient = '';
  let detectedCounterparty = '';

  // --------------------------------------------------------------------------
  // 1. EXTRACT AGREEMENT TITLE
  // --------------------------------------------------------------------------
  for (let i = 0; i < Math.min(10, lines.length); i++) {
    const rawLine = lines[i].replace(/^#{1,6}\s+/, '').trim();
    if (/\b(?:AGREEMENT|CONTRACT|DEED|LEASE|INDENTURE|UNDERTAKING|TERMS OF SERVICE|POLICY|PLAN|RELEASE|NOTE|AMENDMENT|ADDENDUM)\b/i.test(rawLine)) {
      if (rawLine.length >= 4 && rawLine.length <= 130 && !/^(?:this|whereas|witnesseth|now,\s*therefore|by and between|in witness whereof)\b/i.test(rawLine)) {
        detectedTitle = rawLine.replace(/["“”'‘’]/g, '').trim();
        break;
      }
    }
  }

  // Fallback to formal preamble quote: e.g. 'This Master Services Agreement (the "Agreement")'
  if (!detectedTitle) {
    const preambleMatch = text.slice(0, 1500).match(/(?:This|The)\s+([A-Z][A-Za-z0-9\s—–\-_/&]+?(?:Agreement|Contract|Lease|Deed|Release|Addendum|Amendment|Undertaking))\s*\((?:hereinafter|the|this)?\s*["“'‘](?:Agreement|Contract)["”'’]\)/i);
    if (preambleMatch && preambleMatch[1].length < 100) {
      detectedTitle = preambleMatch[1].trim();
    }
  }

  // Fallback to cleaned filename if available
  if (!detectedTitle && fileName) {
    const baseName = fileName.replace(/\.[a-zA-Z0-9]+$/, '').replace(/[_\-]+/g, ' ').trim();
    if (baseName.length >= 3) {
      detectedTitle = baseName;
    }
  }

  // --------------------------------------------------------------------------
  // 2. EXTRACT CLIENT & COUNTERPARTY PARTIES
  // --------------------------------------------------------------------------
  const preambleChunk = text.slice(0, 3000);

  // Pattern A: Entities associated with defined roles in parentheses (single-line, Unicode-safe)
  // Handles optional incorporation/address qualifiers between entity name and ("Role")
  const partyRegex = /(?<![\p{L}\p{N}])(\p{Lu}[\p{L}\p{N}&',.\- \t]{2,65}?(?:[ \t]+(?:LLC|L\.L\.C\.|Inc\.?|Incorporated|Corp\.?|Corporation|Ltd\.?|Limited|LLP|L\.L\.P\.|LP|L\.P\.|GmbH|S\.A\.))?)[ \t]*(?:,[ \t]*(?:(?:a|an)[ \t]+[^()\n]{2,110}|(?:located|with\s+(?:its\s+)?(?:principal\s+)?(?:office|offices|place\s+of\s+business)|having\s+(?:its\s+)?(?:principal\s+)?(?:office|offices|place\s+of\s+business))[ \t]+at[ \t]+[^()\n]{2,110}),?)?[ \t]*\([ \t]*(?:this|the|hereinafter)?[ \t]*["“'‘]([A-Za-z \t]+)["”'’][ \t]*\)/gu;

  const NON_PARTY_ROLES = new Set([
    'agreement', 'contract', 'lease', 'note', 'letter', 'deed', 'amendment', 'addendum',
    'release', 'dispute', 'business', 'property', 'premises', 'collateral', 'services',
    'effective date', 'closing date', 'outside date', 'maturity date', 'purchase price',
    'earnest money', 'work product', 'confidential information', 'purpose', 'term',
    'base rent', 'additional rent', 'settlement payment', 'purchased assets', 'excluded liabilities',
    'acquired assets', 'pre-existing ip', 'sow', 'dllca', 'ucc', 'inspection period', 'due diligence period'
  ]);

  const foundParties = [];
  let pMatch;
  while ((pMatch = partyRegex.exec(preambleChunk)) !== null) {
    const role = pMatch[2].replace(/\s+/g, ' ').trim().toLowerCase();
    if (NON_PARTY_ROLES.has(role)) continue;

    let rawName = pMatch[1]
      .replace(/^.*?\b(?:by\s+and\s+between|by\s+and\s+among|between|among)\s+/i, '')
      .replace(/^(?:and|by|between|parties|the|each|this)\s+/i, '')
      .replace(/,\s*(?:located\s+at|with\s+(?:its\s+)?(?:principal\s+)?(?:offices?|place\s+of\s+business)\s+at|having\s+(?:its\s+)?(?:principal\s+)?(?:offices?|place\s+of\s+business)\s+at|a\s+[A-Za-z\s]+?(?:corporation|company|limited\s+liability\s+company|partnership))\b.*$/i, '')
      .trim();

    // Disqualify statutory references, street addresses, headings, or generic contract words
    if (/^(?:statutes?|code|act|law|regulations?|section|article|agreement|recitals?)\b/i.test(rawName)) continue;
    if (/^\d+\s+|,\s*[A-Z]{2}\s+\d{5}\b/.test(rawName)) continue;
    if (rawName.length < 3 || rawName.length > 70) continue;

    foundParties.push({ name: rawName, role });
    if (foundParties.length >= 6) break;
  }

  const clientRoles = ['client', 'customer', 'buyer', 'purchaser', 'licensee', 'company', 'employer', 'disclosing party', 'owner', 'first party', 'landlord', 'lessor', 'lender', 'holder', 'franchisor', 'investor', 'principal'];
  const counterpartyRoles = ['counterparty', 'provider', 'vendor', 'supplier', 'contractor', 'developer', 'agency', 'advisor', 'agent', 'broker', 'engineer', 'architect', 'subcontractor', 'seller', 'licensor', 'consultant', 'employee', 'executive', 'receiving party', 'second party', 'tenant', 'lessee', 'borrower', 'maker', 'franchisee'];

  for (const p of foundParties) {
    if (clientRoles.some(r => p.role.includes(r))) {
      if (!detectedClient) detectedClient = p.name;
    } else if (counterpartyRoles.some(r => p.role.includes(r))) {
      if (!detectedCounterparty) detectedCounterparty = p.name;
    }
  }

  // If party roles were not matched, allocate distinct parties without duplicating clientParty
  if (foundParties.length >= 2) {
    if (!detectedClient) {
      const firstDistinct = foundParties.find(p => p.name !== detectedCounterparty) || foundParties[0];
      detectedClient = firstDistinct.name;
    }
    if (!detectedCounterparty) {
      const secondDistinct = foundParties.find(p => p.name !== detectedClient);
      if (secondDistinct) detectedCounterparty = secondDistinct.name;
    }
  } else if (foundParties.length === 1) {
    if (!detectedClient) detectedClient = foundParties[0].name;
  }

  // Fallback Pattern B: Identify corporate designators (single-line only — never span newlines)
  if (!detectedClient || !detectedCounterparty) {
    const RE_CORP = /\b([A-Z][A-Za-z0-9&',.-]+(?:[ \t]+[A-Z][A-Za-z0-9&',.-]+){0,4}[ \t]+(?:LLC|L\.L\.C\.|Inc\.?|Incorporated|Corp\.?|Corporation|Ltd\.?|Limited|LLP|L\.L\.P\.))\b/g;
    const corpMatches = [];
    let cMatch;
    while ((cMatch = RE_CORP.exec(preambleChunk)) !== null) {
      const cName = cMatch[1].replace(/\s+/g, ' ').trim();
      if (/^(?:Delaware General Corporation|California Corporations|Uniform Commercial|NEW YORK|UNITED STATES)\b/i.test(cName)) continue;
      if (!corpMatches.includes(cName)) {
        corpMatches.push(cName);
      }
    }

    if (!detectedClient && corpMatches[0]) {
      detectedClient = corpMatches[0];
    }
    if (!detectedCounterparty && corpMatches[1]) {
      detectedCounterparty = corpMatches[1];
    }
  }

  return {
    title: detectedTitle,
    clientParty: detectedClient,
    counterparty: detectedCounterparty
  };
}
