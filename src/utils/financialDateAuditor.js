/**
 * Nexus ContractGuard Enterprise — Financial & Date Integrity Auditor (R3)
 * 100% In-Browser Deterministic Legal Document Integrity Engine (ABA Rule 1.6 compliant).
 * 
 * Extracts monetary amounts, performs words-to-number validation, detects discrepancies,
 * audits contract timeline chronology, and evaluates notice period windows.
 */

const UNIT_MAP = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19
};

const TENS_MAP = {
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90
};

const SCALE_MAP = {
  hundred: 100,
  thousand: 1000,
  million: 1000000,
  billion: 1000000000,
  trillion: 1000000000000
};

/**
 * Parses spelled-out English monetary text into an exact numerical value.
 * Handles scales, hyphens, and legal cent fractions (e.g. "and 50/100", "and no/100", "Fifty Cents").
 * @param {string} text 
 * @returns {number | null}
 */
export function parseWordsToNumber(text) {
  if (!text || typeof text !== 'string') return null;

  let cleaned = text.toLowerCase().trim();
  const hasCentsWord = /\bcents?\b/.test(cleaned);
  const hasDollarsWord = /\b(dollars?|euros?|pounds?|sterling|usd)\b/.test(cleaned);

  // Strip currency terms
  cleaned = cleaned.replace(/\b(dollars?|cents?|euros?|pounds?|sterling|usd|pence)\b/g, ' ');
  cleaned = cleaned.replace(/-/g, ' ');

  // Extract legal cent fractions e.g. "and 50/100" or "and no/100"
  let fractionalCents = 0;
  const fractionMatch = cleaned.match(/(?:and\s+)?(\d{1,2})\/100/);
  if (fractionMatch) {
    fractionalCents = parseInt(fractionMatch[1], 10) / 100;
    cleaned = cleaned.replace(fractionMatch[0], ' ');
  } else if (cleaned.match(/(?:and\s+)?(?:no|xx)\/100/)) {
    cleaned = cleaned.replace(/(?:and\s+)?(?:no|xx)\/100/, ' ');
  }

  const tokens = cleaned.split(/\s+/).filter(Boolean);
  if (tokens.length === 0 && fractionalCents === 0) return null;

  let total = 0;
  let current = 0;
  let hasValidWord = false;

  for (const token of tokens) {
    if (UNIT_MAP[token] !== undefined) {
      current += UNIT_MAP[token];
      hasValidWord = true;
    } else if (TENS_MAP[token] !== undefined) {
      current += TENS_MAP[token];
      hasValidWord = true;
    } else if (token === 'hundred') {
      if (current === 0) current = 1;
      current *= 100;
      hasValidWord = true;
    } else if (SCALE_MAP[token] !== undefined) {
      if (current === 0) current = 1;
      total += current * SCALE_MAP[token];
      current = 0;
      hasValidWord = true;
    } else if (token === 'and') {
      continue;
    }
  }

  if (!hasValidWord && fractionalCents === 0) return null;

  let computed = total + current + fractionalCents;

  // If text specifies "cents" without "dollars" (e.g. "Fifty Cents"), it represents fractions of a dollar
  if (hasCentsWord && !hasDollarsWord && computed >= 1) {
    computed = computed / 100;
  }

  return computed;
}

/**
 * Cleans and converts numeric currency string to float, supporting K/M/B and million/billion shorthands.
 * @param {string} str 
 * @returns {number}
 */
export function parseNumericAmount(str) {
  if (!str) return 0;
  const cleaned = str.replace(/[^0-9.]/g, '');
  let val = parseFloat(cleaned) || 0;
  if (val > 0) {
    if (/\btrillion\b/i.test(str)) val *= 1e12;
    else if (/\bbillion\b|\d\s*bn?\b/i.test(str)) val *= 1e9;
    else if (/\bmillion\b|\d\s*(?:mn|mm|m)\b/i.test(str)) val *= 1e6;
    else if (/\bthousand\b|\d\s*k\b/i.test(str)) val *= 1e3;
  }
  return val;
}

/**
 * Extracts raw date text and standardized ISO YYYY-MM-DD from any text chunk.
 * @param {string} text 
 * @returns {{ rawDate: string; parsedDate: string } | null}
 */
export function extractDateFromText(text) {
  if (!text || typeof text !== 'string') return null;

  const MONTHS = {
    january: '01', february: '02', march: '03', april: '04', may: '05', june: '06',
    july: '07', august: '08', september: '09', october: '10', november: '11', december: '12'
  };

  // 1. Formal English: "October 15, 2026" or "October 15 2026"
  const eng1 = text.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/i);
  if (eng1) {
    const m = MONTHS[eng1[1].toLowerCase()];
    const d = eng1[2].padStart(2, '0');
    return { rawDate: eng1[0], parsedDate: `${eng1[3]}-${m}-${d}` };
  }

  // 2. Day-first English: "15th day of October, 2026" or "15 October 2026"
  const eng2 = text.match(/\b(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(?:day\s+of\s+)?(january|february|march|april|may|june|july|august|september|october|november|december),?\s+(\d{4})\b/i);
  if (eng2) {
    const d = eng2[1].padStart(2, '0');
    const m = MONTHS[eng2[2].toLowerCase()];
    return { rawDate: eng2[0], parsedDate: `${eng2[3]}-${m}-${d}` };
  }

  // 3. ISO format: YYYY-MM-DD
  const isoMatch = text.match(/\b(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) {
    return { rawDate: isoMatch[0], parsedDate: isoMatch[0] };
  }

  // 4. US MM/DD/YYYY or unambiguous European DD/MM/YYYY (e.g. 31/12/2027)
  const slashMatch = text.match(/\b(0?[1-9]|[12]\d|3[01])[\/\-](0?[1-9]|[12]\d|3[01])[\/\-](\d{4})\b/);
  if (slashMatch) {
    const first = parseInt(slashMatch[1], 10);
    const second = parseInt(slashMatch[2], 10);
    let mNum, dNum;
    if (first > 12 && second <= 12) {
      dNum = first;
      mNum = second;
    } else if (first <= 12 && second <= 31) {
      mNum = first;
      dNum = second;
    }
    if (mNum && dNum) {
      return {
        rawDate: slashMatch[0],
        parsedDate: `${slashMatch[3]}-${String(mNum).padStart(2, '0')}-${String(dNum).padStart(2, '0')}`
      };
    }
  }

  return null;
}

/**
 * Standardizes raw date string into ISO YYYY-MM-DD.
 * @param {string} rawDateStr 
 * @returns {string | null}
 */
export function parseContractDate(rawDateStr) {
  const result = extractDateFromText(rawDateStr);
  return result ? result.parsedDate : null;
}

/**
 * Trims extraneous sentence tokens leading up to spelled-out number phrases.
 * e.g. "Notice period shall be sixty" -> "sixty"
 * e.g. "The fee shall be Fifty Thousand Dollars" -> "Fifty Thousand Dollars"
 * @param {string} rawPhrase 
 * @returns {string}
 */
export function extractCleanNumberWords(rawPhrase) {
  if (!rawPhrase || typeof rawPhrase !== 'string') return '';
  const trimmed = rawPhrase.trim();
  const words = trimmed.split(/\s+/);
  const numberWordRegex = /^(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fourty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|trillion|and|dollars?|cents?|euros?|pounds?|sterling|usd|pence|\d{1,2}\/100|no\/100|xx\/100)$/i;

  let startIdx = -1;
  for (let i = words.length - 1; i >= 0; i--) {
    const cleanWord = words[i].replace(/[^\w\/\-]/g, '').toLowerCase();
    const subParts = cleanWord.split('-');
    const allValid = subParts.length > 0 && subParts.every(p => !p || numberWordRegex.test(p));
    if (allValid && cleanWord.length > 0) {
      startIdx = i;
    } else {
      if (startIdx !== -1) {
        break;
      }
    }
  }

  if (startIdx !== -1) {
    return words.slice(startIdx).join(' ');
  }
  return trimmed;
}

/**
 * Main Audit Function for Financial & Date Integrity
 * @param {string} text - Document raw text
 * @param {Date} [referenceDate=new Date()] - Reference audit date
 * @returns {{
 *   financialPairings: Array<{
 *     numeric: string;
 *     words: string;
 *     numericVal: number;
 *     wordsVal: number;
 *     currency: string;
 *     match: boolean;
 *     line: number;
 *     snippet: string;
 *   }>;
 *   timeline: Array<{
 *     event: string;
 *     date: string;
 *     parsedDate: string | null;
 *     line: number;
 *     isPast: boolean;
 *   }>;
 *   noticePeriods: Array<{
 *     periodDays: number;
 *     context: string;
 *     line: number;
 *   }>;
 *   issues: Array<{
 *     type: 'amount_mismatch' | 'expired_date' | 'timeline_contradiction' | 'ambiguous_currency';
 *     title: string;
 *     details: string;
 *     numericValue?: number;
 *     wordValue?: number;
 *     dateStr?: string;
 *     line: number;
 *     snippet: string;
 *     severity: 'critical' | 'warning';
 *   }>;
 *   stats: {
 *     totalAmounts: number;
 *     mismatchCount: number;
 *     totalDates: number;
 *     dateIssuesCount: number;
 *   };
 * }}
 */
export function auditFinancialAndDates(text = '', referenceDate = new Date()) {
  if (!text || typeof text !== 'string') {
    return {
      financialPairings: [],
      timeline: [],
      noticePeriods: [],
      issues: [],
      stats: { totalAmounts: 0, mismatchCount: 0, totalDates: 0, dateIssuesCount: 0 }
    };
  }

  const lines = text.split(/\r?\n/);
  const financialPairings = [];
  const timeline = [];
  const noticePeriods = [];
  const issues = [];

  const refDateObj = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  const refDateStr = refDateObj.toISOString().slice(0, 10);

  // --------------------------------------------------------------------------
  // 1. EXTRACT ALL MONETARY AMOUNTS (FOR STATS & AUDIT)
  // --------------------------------------------------------------------------
  const RE_MONETARY_ALL = /(?:(\$|US\$|C\$|A\$|€|£|¥|₹|CHF|SAR|AED)\s*([\d,]+(?:\.\d{1,2})?)|([\d,]+(?:\.\d{1,2})?)\s*(USD|EUR|GBP|CAD|AUD|JPY|CHF|SAR|AED|dollars?|euros?|pounds?)|(USD|EUR|GBP|CAD|AUD|JPY|CHF|SAR|AED)\s*([\d,]+(?:\.\d{1,2})?))/gi;
  let totalExtractedAmounts = 0;
  lines.forEach(lineText => {
    const matches = lineText.match(RE_MONETARY_ALL);
    if (matches) totalExtractedAmounts += matches.length;
  });

  // --------------------------------------------------------------------------
  // 2. DETECT FINANCIAL PAIRINGS & NUMBER-WORD DISCREPANCIES (Anti-ReDoS + Multi-Line)
  // --------------------------------------------------------------------------
  const RE_WORDS_PAREN_NUM = /((?:[A-Za-z-]+\s+){0,14}[A-Za-z-]+(?:\s+(?:dollars?|euros?|pounds?|cents?))?(?:\s+and\s+(?:\d{1,2}|no|xx)\/100)?)\s*\(\s*([$€£¥₹A-Za-z]*\s*[\d,]+(?:\.\d{1,2})?\s*(?:billion|million|thousand|[kmb]\b)?[A-Za-z]*)\s*\)/gi;
  const RE_NUM_PAREN_WORDS = /([$€£¥₹A-Za-z]*\s*[\d,]+(?:\.\d{1,2})?\s*(?:billion|million|thousand|[kmb]\b)?[A-Za-z]*)\s*\(\s*((?:[A-Za-z-]+\s+){0,14}[A-Za-z-]+(?:\s+(?:dollars?|euros?|pounds?|cents?))?(?:\s+and\s+(?:\d{1,2}|no|xx)\/100)?)\s*\)/gi;

  lines.forEach((rawLineText, index) => {
    const lineNum = index + 1;
    // Support word amount wrapping onto parenthetical numeric figure on the very next line
    const nextTrimmed = lines[index + 1]?.trim() || '';
    const isWrappedNumOnNextLine =
      !rawLineText.includes('(') &&
      /(?:dollars?|euros?|pounds?|thousand|million|billion)\s*$/i.test(rawLineText.trim()) &&
      /^\(\s*[$€£¥₹]?\s*[\d,]+/.test(nextTrimmed);

    const lineText = isWrappedNumOnNextLine ? `${rawLineText.trim()} ${nextTrimmed}` : rawLineText;
    if (!lineText.includes('(') || !/\d/.test(lineText)) return;

    // Pattern A: Words followed by ($Digits)
    RE_WORDS_PAREN_NUM.lastIndex = 0;
    let match;
    while ((match = RE_WORDS_PAREN_NUM.exec(lineText)) !== null) {
      const wordsPart = match[1].trim();
      const numPart = match[2].trim();

      const wordsVal = parseWordsToNumber(wordsPart);
      const numVal = parseNumericAmount(numPart);

      if (wordsVal !== null && numVal > 0) {
        const cleanWords = extractCleanNumberWords(wordsPart);
        const textAfter = lineText.substring(match.index + match[0].length);
        const isDurationOrCount = /^\s*(?:calendar\s+|business\s+)?(?:days?|months?|weeks?|years?|shares?|units?|percent|%|hours?)\b/i.test(textAfter);
        const isMonetary = /[$€£¥₹]|(?:dollars?|euros?|pounds?|cents?|usd|eur|gbp|million|billion)\b/i.test(numPart) ||
                           /(?:dollars?|euros?|pounds?|cents?|usd|eur|gbp)\b/i.test(wordsPart);

        const isMatch = Math.abs(wordsVal - numVal) < 0.01;

        if (!isMonetary && isDurationOrCount) {
          if (!isMatch) {
            issues.push({
              type: 'timeline_contradiction',
              title: 'Conflicting Notice Duration Figures',
              details: `Notice duration words "${cleanWords}" (${wordsVal}) conflict with parenthetical figure "${numPart}" (${numVal}). Ambiguity in notice windows risks procedural invalidity or wrongful termination claims.`,
              line: lineNum,
              snippet: lineText.trim(),
              severity: 'critical'
            });
          }
        } else {
          const currency = (numPart.includes('€') || /euros?\b/i.test(wordsPart)) ? 'EUR' : ((numPart.includes('£') || /pounds?\b/i.test(wordsPart)) ? 'GBP' : 'USD');
          const currencySymbol = currency === 'EUR' ? '€' : (currency === 'GBP' ? '£' : '$');

          financialPairings.push({
            numeric: numPart,
            words: cleanWords,
            numericVal: numVal,
            wordsVal: wordsVal,
            currency,
            match: isMatch,
            line: lineNum,
            snippet: lineText.trim()
          });

          if (!isMatch) {
            issues.push({
              type: 'amount_mismatch',
              title: 'Financial Amount Discrepancy',
              details: `Written words "${cleanWords}" (${currencySymbol}${wordsVal.toLocaleString('en-US')}) conflict with numeric figure "${numPart}" (${currencySymbol}${numVal.toLocaleString('en-US')}). Under legal drafting rules (UCC § 3-114), words govern over figures, posing immediate litigation risk.`,
              numericValue: numVal,
              wordValue: wordsVal,
              writtenWords: cleanWords,
              numericStr: numPart,
              correctedNum: `${currencySymbol}${wordsVal.toLocaleString('en-US')}`,
              currency,
              line: lineNum,
              snippet: lineText.trim(),
              severity: 'critical'
            });
          }
        }
      }
    }

    // Pattern B: $Digits followed by (Words)
    RE_NUM_PAREN_WORDS.lastIndex = 0;
    while ((match = RE_NUM_PAREN_WORDS.exec(lineText)) !== null) {
      const numPart = match[1].trim();
      const wordsPart = match[2].trim();

      const numVal = parseNumericAmount(numPart);
      const wordsVal = parseWordsToNumber(wordsPart);

      if (numVal > 0 && wordsVal !== null) {
        const cleanWords = extractCleanNumberWords(wordsPart);
        const textAfter = lineText.substring(match.index + match[0].length);
        const isDurationOrCount = /^\s*(?:calendar\s+|business\s+)?(?:days?|months?|weeks?|years?|shares?|units?|percent|%|hours?)\b/i.test(textAfter);
        const isMonetary = /[$€£¥₹]|(?:dollars?|euros?|pounds?|cents?|usd|eur|gbp|million|billion)\b/i.test(numPart) ||
                           /(?:dollars?|euros?|pounds?|cents?|usd|eur|gbp)\b/i.test(wordsPart);

        const existing = financialPairings.find(p => p.line === lineNum && Math.abs(p.numericVal - numVal) < 0.01);
        if (!existing) {
          const isMatch = Math.abs(wordsVal - numVal) < 0.01;

          if (!isMonetary && isDurationOrCount) {
            if (!isMatch) {
              issues.push({
                type: 'timeline_contradiction',
                title: 'Conflicting Notice Duration Figures',
                details: `Numeric figure "${numPart}" (${numVal}) conflicts with parenthetical written words "${cleanWords}" (${wordsVal}).`,
                line: lineNum,
                snippet: lineText.trim(),
                severity: 'critical'
              });
            }
          } else {
            const currency = (numPart.includes('€') || /euros?\b/i.test(wordsPart)) ? 'EUR' : ((numPart.includes('£') || /pounds?\b/i.test(wordsPart)) ? 'GBP' : 'USD');
            const currencySymbol = currency === 'EUR' ? '€' : (currency === 'GBP' ? '£' : '$');

            financialPairings.push({
              numeric: numPart,
              words: cleanWords,
              numericVal: numVal,
              wordsVal: wordsVal,
              currency,
              match: isMatch,
              line: lineNum,
              snippet: lineText.trim()
            });

            if (!isMatch) {
              issues.push({
                type: 'amount_mismatch',
                title: 'Financial Amount Discrepancy',
                details: `Numeric figure "${numPart}" (${currencySymbol}${numVal.toLocaleString('en-US')}) conflicts with parenthetical written words "${cleanWords}" (${currencySymbol}${wordsVal.toLocaleString('en-US')}). Under legal drafting rules (UCC § 3-114), words govern over figures, posing immediate litigation risk.`,
                numericValue: numVal,
                wordValue: wordsVal,
                writtenWords: cleanWords,
                numericStr: numPart,
                correctedNum: `${currencySymbol}${wordsVal.toLocaleString('en-US')}`,
                currency,
                line: lineNum,
                snippet: lineText.trim(),
                severity: 'critical'
              });
            }
          }
        }
      }
    }
  });

  // --------------------------------------------------------------------------
  // 3. TIMELINE & CHRONOLOGY AUDIT (Keyword-Sliced Per Clause)
  // --------------------------------------------------------------------------
  let effectiveDateIso = null;
  let expirationDateIso = null;
  let closingDateIso = null;
  let outsideDateIso = null;
  let outsideDateLine = 1;

  lines.forEach((lineText, index) => {
    const lineNum = index + 1;

    // Notice Period Detection
    const noticeMatch = lineText.match(/\b(\d+|one|two|three|four|five|ten|fifteen|twenty|thirty|forty-five|sixty|ninety|180|365)\s*(?:\((\d+)\)\s*)?(?:calendar\s+|business\s+)?(?:days?|months?|weeks?|years?)\s*(?:prior\s+)?(?:written\s+)?notice\b/i);
    if (noticeMatch) {
      let days = noticeMatch[2] ? parseInt(noticeMatch[2], 10) : parseInt(noticeMatch[1], 10);
      if (isNaN(days)) {
        days = parseWordsToNumber(noticeMatch[1].toLowerCase()) || 30;
      }
      noticePeriods.push({
        periodDays: days,
        context: noticeMatch[0],
        line: lineNum
      });
    }

    // Effective Date
    const effMatch = lineText.match(/(?:Effective Date|commences on|commencing on|effective as of|(?:made\s+and\s+)?entered\s+into\s+(?:on|as\s+of))/i);
    if (effMatch) {
      const forwardSlice = lineText
        .slice(effMatch.index, effMatch.index + 95)
        .split(/\b(?:expiring|expires?|terminat(?:e|ing|ion)|ending|ends?)\b/i)[0];
      const backwardSlice = lineText.slice(Math.max(0, effMatch.index - 50), effMatch.index);
      const isParentheticalEffectiveTag = /\(\s*(?:the\s+)?["“'‘]?Effective Date["”'’]?\s*\)/i.test(
        lineText.slice(Math.max(0, effMatch.index - 10), effMatch.index + 25)
      );
      const dateInfo = isParentheticalEffectiveTag
        ? (extractDateFromText(backwardSlice) || extractDateFromText(forwardSlice))
        : (extractDateFromText(forwardSlice) || extractDateFromText(backwardSlice));
      if (dateInfo) {
        effectiveDateIso = dateInfo.parsedDate;
        timeline.push({
          event: 'Effective Date',
          date: dateInfo.rawDate,
          parsedDate: dateInfo.parsedDate,
          line: lineNum,
          isPast: dateInfo.parsedDate < refDateStr
        });
      }
    }

    // Expiration Date
    const expMatch = lineText.match(/(?:expiration date|shall terminate on|shall expire on|expires on|expire on|expiring on|terminating on|ending on|end on|ends on|term expires on)/i);
    if (expMatch) {
      const dateInfo = extractDateFromText(lineText.slice(expMatch.index));
      if (dateInfo) {
        expirationDateIso = dateInfo.parsedDate;
        const isPast = dateInfo.parsedDate < refDateStr;
        timeline.push({
          event: 'Expiration Date',
          date: dateInfo.rawDate,
          parsedDate: dateInfo.parsedDate,
          line: lineNum,
          isPast
        });

        if (isPast) {
          issues.push({
            type: 'expired_date',
            title: 'Contract Expiration Date Has Passed',
            details: `Contract expiration date "${dateInfo.rawDate}" (${dateInfo.parsedDate}) is earlier than reference date (${refDateStr}). Executing an expired agreement risks voidness or unintended month-to-month holdover status.`,
            dateStr: dateInfo.parsedDate,
            line: lineNum,
            snippet: lineText.trim(),
            severity: 'critical'
          });
        }
      }
    }

    // Execution Date
    const execMatch = lineText.match(/(?:executed on|signed on|(?:made\s+and\s+)?entered\s+into\s+(?:on|as\s+of)|execution date)/i);
    if (execMatch) {
      const dateInfo = extractDateFromText(lineText.slice(execMatch.index));
      if (dateInfo) {
        timeline.push({
          event: 'Execution Date',
          date: dateInfo.rawDate,
          parsedDate: dateInfo.parsedDate,
          line: lineNum,
          isPast: dateInfo.parsedDate < refDateStr
        });
      }
    }

    // Closing Date (M&A / Real Estate)
    const closingMatch = lineText.match(/(?:Closing Date|Closing\s+(?:of\s+the\s+transactions[^.\n]{0,40})?shall\s+occur\s+on\s+or\s+before)/i);
    if (closingMatch) {
      const backwardSlice = lineText.slice(Math.max(0, closingMatch.index - 50), closingMatch.index);
      const forwardSlice = lineText.slice(closingMatch.index, closingMatch.index + 90);
      const isParenTag = /\(\s*(?:the\s+)?["“'‘]?Closing Date["”'’]?\s*\)/i.test(
        lineText.slice(Math.max(0, closingMatch.index - 10), closingMatch.index + 25)
      );
      const dateInfo = isParenTag
        ? (extractDateFromText(backwardSlice) || extractDateFromText(forwardSlice))
        : (extractDateFromText(forwardSlice) || extractDateFromText(backwardSlice));
      if (dateInfo) {
        closingDateIso = dateInfo.parsedDate;
        timeline.push({
          event: 'Closing Date',
          date: dateInfo.rawDate,
          parsedDate: dateInfo.parsedDate,
          line: lineNum,
          isPast: dateInfo.parsedDate < refDateStr
        });
      }
    }

    // Outside / Drop-Dead Termination Date (M&A / Real Estate)
    const outsideMatch = lineText.match(/(?:Outside\s+Termination\s+Date|Outside\s+Date|Drop[- ]Dead\s+Date)/i);
    if (outsideMatch) {
      const backwardSlice = lineText.slice(Math.max(0, outsideMatch.index - 55), outsideMatch.index);
      const forwardSlice = lineText.slice(outsideMatch.index);
      const isParenTag = /\(\s*(?:the\s+)?["“'‘]?(?:Outside(?:\s+Termination)?\s+Date|Drop[- ]Dead\s+Date)["”'’]?\s*\)/i.test(
        lineText.slice(Math.max(0, outsideMatch.index - 10), outsideMatch.index + 35)
      );
      const dateInfo = isParenTag
        ? (extractDateFromText(backwardSlice) || extractDateFromText(forwardSlice))
        : (extractDateFromText(forwardSlice) || extractDateFromText(backwardSlice));
      if (dateInfo) {
        outsideDateIso = dateInfo.parsedDate;
        outsideDateLine = lineNum;
        const isPast = dateInfo.parsedDate < refDateStr;
        timeline.push({
          event: 'Outside Termination Date',
          date: dateInfo.rawDate,
          parsedDate: dateInfo.parsedDate,
          line: lineNum,
          isPast
        });
        if (isPast) {
          issues.push({
            type: 'expired_date',
            title: 'Outside Termination Date Has Already Passed',
            details: `Outside Termination Date "${dateInfo.rawDate}" (${dateInfo.parsedDate}) is earlier than reference date (${refDateStr}), giving either Party an immediate day-one termination right.`,
            dateStr: dateInfo.parsedDate,
            line: lineNum,
            snippet: lineText.trim(),
            severity: 'critical'
          });
        }
      }
    }

    // General Milestone / Target Date
    const milestoneMatch = lineText.match(/(?:completed by|deployed by|delivered on|due on|deadline is)/i);
    if (milestoneMatch) {
      const dateInfo = extractDateFromText(lineText.slice(milestoneMatch.index));
      if (dateInfo) {
        const isPast = dateInfo.parsedDate < refDateStr;
        timeline.push({
          event: 'Milestone Deadline',
          date: dateInfo.rawDate,
          parsedDate: dateInfo.parsedDate,
          line: lineNum,
          isPast
        });

        if (isPast) {
          issues.push({
            type: 'expired_date',
            title: 'Milestone Deadline Has Passed',
            details: `Contract milestone date "${dateInfo.rawDate}" (${dateInfo.parsedDate}) is in the past relative to reference date (${refDateStr}).`,
            dateStr: dateInfo.parsedDate,
            line: lineNum,
            snippet: lineText.trim(),
            severity: 'critical'
          });
        }
      }
    }
  });

  // --------------------------------------------------------------------------
  // 4. CHRONOLOGY CONTRADICTION & NOTICE TRAP CHECKS
  // --------------------------------------------------------------------------
  if (effectiveDateIso && expirationDateIso) {
    if (effectiveDateIso > expirationDateIso) {
      issues.push({
        type: 'timeline_contradiction',
        title: 'Effective Date Post-Dates Expiration Date',
        details: `Chronological contradiction: Effective Date (${effectiveDateIso}) occurs after Expiration Date (${expirationDateIso}). Contract terminates before it begins.`,
        line: 1,
        snippet: `Effective: ${effectiveDateIso} vs Expiration: ${expirationDateIso}`,
        severity: 'critical'
      });
    }
  }

  if (outsideDateIso && closingDateIso && outsideDateIso < closingDateIso) {
    issues.push({
      type: 'timeline_contradiction',
      title: 'Outside Termination Date Precedes Closing Date',
      details: `Chronological impossibility: Outside Termination Date (${outsideDateIso}) occurs prior to target Closing Date (${closingDateIso}), enabling bad-faith termination before Closing matures.`,
      line: outsideDateLine,
      snippet: `Outside Date: ${outsideDateIso} vs Closing Date: ${closingDateIso}`,
      severity: 'critical'
    });
  } else if (outsideDateIso && effectiveDateIso && outsideDateIso < effectiveDateIso) {
    issues.push({
      type: 'timeline_contradiction',
      title: 'Outside Termination Date Precedes Effective Date',
      details: `Chronological impossibility: Outside Termination Date (${outsideDateIso}) occurs before Effective Date (${effectiveDateIso}).`,
      line: outsideDateLine,
      snippet: `Outside Date: ${outsideDateIso} vs Effective Date: ${effectiveDateIso}`,
      severity: 'critical'
    });
  }

  // Notice Period Trap check (e.g. long cancellation notice vs immediate cancellation)
  if (noticePeriods.length > 0) {
    const longNotice = noticePeriods.find(p => p.periodDays >= 60);
    if (longNotice && text.toLowerCase().includes('immediate termination without cause')) {
      issues.push({
        type: 'timeline_contradiction',
        title: 'Conflicting Notice Provisions',
        details: `Document requires ${longNotice.periodDays}-day notice while also reserving the right to immediate termination without cause.`,
        line: longNotice.line,
        snippet: longNotice.context,
        severity: 'warning'
      });
    }
  }

  const mismatchCount = issues.filter(i => i.type === 'amount_mismatch').length;
  const dateIssuesCount = issues.filter(i => i.type === 'expired_date' || i.type === 'timeline_contradiction').length;

  return {
    financialPairings,
    timeline,
    noticePeriods,
    issues,
    stats: {
      totalAmounts: Math.max(totalExtractedAmounts, financialPairings.length),
      mismatchCount,
      totalDates: timeline.length,
      dateIssuesCount
    }
  };
}
