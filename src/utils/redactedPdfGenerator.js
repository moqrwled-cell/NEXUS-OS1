/**
 * Nexus ContractGuard Enterprise — Court-Grade Legal PDF Generator
 * 100% In-Memory RAM Generation via pdf-lib (Air-Gapped & ABA Rule 1.6 Compliant).
 * Produces authentic, black & white, firm-grade legal documents and court-ready discovery files
 * with Times-Roman legal typography, section hierarchy, pagination, and zero AI artifacts.
 */

import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { generatePreSigningAmendmentRiderText } from './statutoryCodex.js';

/**
 * Sanitizes input strings for strict WinAnsi (Windows-1252) encoding compatibility.
 * Replaces unicode block characters (█), smart quotes, em-dashes, and unsupported symbols
 * to eliminate runtime encoding exceptions in pdf-lib.
 */
export function sanitizeForWinAnsi(str) {
  if (!str) return '';
  return str
    // Unicode full block and partial block characters used in redactions
    .replace(/[\u2580-\u259F]+/g, '[REDACTED]')
    .replace(/█+/g, '[REDACTED]')
    // Em and En dashes to standard legal ASCII representations
    .replace(/\u2014/g, ' -- ')
    .replace(/\u2013/g, '-')
    .replace(/[\u2010\u2011\u2012]/g, '-')
    // Curly quotes and smart apostrophes to standard straight quotes
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/[\u2018\u2019\u201A]/g, "'")
    // Ellipsis and bullets
    .replace(/\u2026/g, '...')
    .replace(/[\u2022\u25E6\u2023\u2043]/g, '-')
    // Directional arrows and checkmarks
    .replace(/[\u2190-\u21FF]/g, '->')
    .replace(/[\u2713\u2714]/g, '[X]')
    .replace(/[\u2717\u2718]/g, '[ ]')
    // Preserve WinAnsi section symbol (§, 0xA7) natively for authentic Bluebook citations
    // Strip any remaining characters outside standard printable Latin / WinAnsi range
    .replace(/[^\x20-\x7E\xA0-\xFF\n\r\t]/g, '');
}

/**
 * Wraps text into lines that do not exceed maxWidth points.
 */
function wrapParagraph(paragraph, font, fontSize, maxWidth) {
  if (!paragraph || paragraph.trim() === '') {
    return [''];
  }

  const words = paragraph.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];

  const lines = [];
  let currentLine = words[0];

  for (let i = 1; i < words.length; i++) {
    const word = words[i];
    const candidate = `${currentLine} ${word}`;
    const width = font.widthOfTextAtSize(candidate, fontSize);

    if (width <= maxWidth) {
      currentLine = candidate;
    } else {
      lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
}

/**
 * Generates an authentic, executive legal PDF document.
 * 
 * @param {string} rawText - Document text (draft contract or sanitized text)
 * @param {Object} metadata - Job metadata (title, isDraft, jurisdiction, totalRedactions, date)
 * @returns {Promise<Uint8Array>} Raw PDF bytes
 */
export async function generateRedactedPDFBytes(rawText = '', metadata = {}) {
  const isDraft = metadata.isDraft === true;
  const sanitizedText = sanitizeForWinAnsi(rawText);
  const rawTitle = metadata.title || (isDraft ? 'Commercial Legal Agreement' : 'Sanitized Discovery Matter');
  const title = sanitizeForWinAnsi(rawTitle);
  const totalRedactions = metadata.totalRedactions ?? 0;
  const jurisdiction = sanitizeForWinAnsi(metadata.jurisdiction || 'United States Commercial Law');
  const dateStr = sanitizeForWinAnsi(
    metadata.date || new Date().toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric'
    })
  );

  const pdfDoc = await PDFDocument.create();

  // Load classic legal serif typography (Times-Roman standard)
  const fontRegular = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const fontBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);

  const pageWidth = 612;   // Standard US Letter Width (8.5 inches)
  const pageHeight = 792;  // Standard US Letter Height (11 inches)
  const marginX = isDraft ? 72 : 54;       // 1.0 in standard U.S. law-firm margins for drafts; 0.75 in for discovery
  const marginTop = isDraft ? 72 : 54;
  const marginBottom = isDraft ? 64 : 54;
  const usableWidth = pageWidth - (marginX * 2);

  // Black legal ink only
  const blackColor = rgb(0, 0, 0);

  const bodyFontSize = isDraft ? 10.5 : 10;
  const bodyLineHeight = isDraft ? 14.5 : 14;
  const headingFontSize = 11;
  const titleFontSize = 13;

  // Split input text into paragraphs
  const rawParagraphs = sanitizedText.split(/\r?\n/);

  let currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
  let cursorY = pageHeight - marginTop;
  const pagesList = [currentPage];

  // Helper to draw top running header on pages 2+
  const drawRunningHeader = (page, pageNum) => {
    if (pageNum === 1) return; // Page 1 has formal title, no running header

    if (isDraft) {
      const upperMatter = title.toUpperCase();
      const shortTitle = upperMatter.length > 56 ? upperMatter.substring(0, 53) + '...' : upperMatter;
      page.drawText(shortTitle, {
        x: marginX,
        y: pageHeight - 40,
        size: 8,
        font: fontItalic,
        color: blackColor
      });

      const rightLabel = 'EXECUTION COPY';
      const rightWidth = fontRegular.widthOfTextAtSize(rightLabel, 8);
      page.drawText(rightLabel, {
        x: pageWidth - marginX - rightWidth,
        y: pageHeight - 40,
        size: 8,
        font: fontRegular,
        color: blackColor
      });

      page.drawLine({
        start: { x: marginX, y: pageHeight - 46 },
        end: { x: pageWidth - marginX, y: pageHeight - 46 },
        thickness: 0.5,
        color: blackColor
      });
      return;
    }

    const headerText = 'PRIVILEGED & CONFIDENTIAL // PRODUCED UNDER PROTECTIVE ORDER';
    page.drawText(headerText, {
      x: marginX,
      y: pageHeight - 34,
      size: 8,
      font: fontItalic,
      color: blackColor
    });

    const shortMatter = title.length > 40 ? title.substring(0, 37) + '...' : title;
    const shortWidth = fontRegular.widthOfTextAtSize(shortMatter, 8);
    page.drawText(shortMatter, {
      x: pageWidth - marginX - shortWidth,
      y: pageHeight - 34,
      size: 8,
      font: fontRegular,
      color: blackColor
    });

    // 0.5pt black horizontal rule
    page.drawLine({
      start: { x: marginX, y: pageHeight - 39 },
      end: { x: pageWidth - marginX, y: pageHeight - 39 },
      thickness: 0.5,
      color: blackColor
    });
  };

  if (isDraft) {
    // --------------------------------------------------------------------------
    // DRAFT CONTRACT MODE: Authentic, Black & White U.S. Law Firm Execution Layout
    // --------------------------------------------------------------------------

    // Top rule on page 1
    currentPage.drawLine({
      start: { x: marginX, y: cursorY },
      end: { x: pageWidth - marginX, y: cursorY },
      thickness: 1.25,
      color: blackColor
    });
    cursorY -= 18;

    // Document Title (Centered, All Caps, Bold 13pt, wrapped cleanly to usableWidth)
    const upperTitle = title.toUpperCase();
    const titleLines = wrapParagraph(upperTitle, fontBold, titleFontSize, usableWidth);
    for (const tLine of titleLines) {
      const tWidth = fontBold.widthOfTextAtSize(tLine, titleFontSize);
      const tX = Math.max(marginX, (pageWidth - tWidth) / 2);
      currentPage.drawText(tLine, {
        x: tX,
        y: cursorY,
        size: titleFontSize,
        font: fontBold,
        color: blackColor
      });
      cursorY -= 16;
    }

    // Double bottom decorative rule of formal U.S. legal caption
    currentPage.drawLine({
      start: { x: marginX, y: cursorY + 4 },
      end: { x: pageWidth - marginX, y: cursorY + 4 },
      thickness: 1,
      color: blackColor
    });
    currentPage.drawLine({
      start: { x: marginX, y: cursorY + 1.5 },
      end: { x: pageWidth - marginX, y: cursorY + 1.5 },
      thickness: 0.5,
      color: blackColor
    });
    cursorY -= 18;

  } else {
    // --------------------------------------------------------------------------
    // REDACTED DISCOVERY MODE: Clean Legal Production Notice
    // --------------------------------------------------------------------------
    currentPage.drawText('CONFIDENTIAL DISCOVERY PRODUCTION // SUBJECT TO COURT PROTECTIVE ORDER', {
      x: marginX,
      y: cursorY,
      size: 8.5,
      font: fontBold,
      color: blackColor
    });
    cursorY -= 12;

    currentPage.drawText(`IN RE MATTER: ${title.toUpperCase()}`, {
      x: marginX,
      y: cursorY,
      size: 10,
      font: fontBold,
      color: blackColor
    });
    cursorY -= 14;

    // Clean Black & White Formal Notice Box
    const noticeHeight = 36;
    currentPage.drawRectangle({
      x: marginX,
      y: cursorY - noticeHeight,
      width: usableWidth,
      height: noticeHeight,
      borderColor: blackColor,
      borderWidth: 0.75,
      color: rgb(1, 1, 1)
    });

    currentPage.drawText('FORMAL NOTICE OF PRIVILEGE AND IN-MEMORY PII REDACTION', {
      x: marginX + 10,
      y: cursorY - 12,
      size: 7.5,
      font: fontBold,
      color: blackColor
    });

    const certNotice = `Sanitized Entities: ${totalRedactions} items  |  Statutory Standard: ABA Model Rule 1.6 & NIST SP 800-88  |  Date: ${dateStr}`;
    currentPage.drawText(certNotice, {
      x: marginX + 10,
      y: cursorY - 24,
      size: 7,
      font: fontRegular,
      color: blackColor
    });

    cursorY -= (noticeHeight + 18);
  }

  // Helper to ensure enough vertical room and handle pagination cleanly
  const ensureSpace = (neededHeight) => {
    if (cursorY < marginBottom + neededHeight) {
      currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
      pagesList.push(currentPage);
      drawRunningHeader(currentPage, pagesList.length);
      cursorY = pageHeight - marginTop - 16;
    }
  };

  // Helper to draw a rich paragraph with a bold lead-in phrase followed inline by regular body text
  const drawRichParagraph = (boldPrefix, regularBody, indentPts = 0) => {
    const startX = marginX + indentPts;
    const maxW = usableWidth - indentPts;
    const boldTokens = boldPrefix ? boldPrefix.split(/\s+/).filter(Boolean).map(t => ({ text: t, font: fontBold })) : [];
    const bodyTokens = regularBody ? regularBody.split(/\s+/).filter(Boolean).map(t => ({ text: t, font: fontRegular })) : [];
    const tokens = [...boldTokens, ...bodyTokens];
    if (tokens.length === 0) return;

    const lines = [];
    let currentLineTokens = [];
    let currentLineWidth = 0;
    const spaceWidth = fontRegular.widthOfTextAtSize(' ', bodyFontSize);

    for (const tok of tokens) {
      const tokWidth = tok.font.widthOfTextAtSize(tok.text, bodyFontSize);
      const addedWidth = currentLineTokens.length === 0 ? tokWidth : spaceWidth + tokWidth;
      if (currentLineWidth + addedWidth <= maxW) {
        currentLineTokens.push(tok);
        currentLineWidth += addedWidth;
      } else {
        if (currentLineTokens.length > 0) lines.push(currentLineTokens);
        currentLineTokens = [tok];
        currentLineWidth = tokWidth;
      }
    }
    if (currentLineTokens.length > 0) lines.push(currentLineTokens);

    for (const lineToks of lines) {
      ensureSpace(24);
      let drawX = startX;
      lineToks.forEach((tok, idx) => {
        if (idx > 0) drawX += spaceWidth;
        currentPage.drawText(tok.text, {
          x: drawX,
          y: cursorY,
          size: bodyFontSize,
          font: tok.font,
          color: blackColor
        });
        drawX += tok.font.widthOfTextAtSize(tok.text, bodyFontSize);
      });
      cursorY -= bodyLineHeight;
    }
  };

  // Helper to draw dual-column signature rows cleanly when two columns exist
  let inExecutionBlock = false;
  let sigPairs = [];
  const flushPdfSignatures = () => {
    if (sigPairs.length === 0) return;
    ensureSpace(sigPairs.length * 16 + 24);
    const col2X = pageWidth / 2 + 16;
    for (const [leftTxt, rightTxt] of sigPairs) {
      ensureSpace(24);
      const isLeftRole = /^[A-Z][A-Z0-9\s/().:-]+:$/.test(leftTxt);
      const isRightRole = /^[A-Z][A-Z0-9\s/().:-]+:$/.test(rightTxt);
      if (/^(By:|Name:|Title:|Date:)/i.test(leftTxt)) cursorY -= 4;
      if (leftTxt) {
        currentPage.drawText(leftTxt, {
          x: marginX,
          y: cursorY,
          size: 9.5,
          font: isLeftRole ? fontBold : fontRegular,
          color: blackColor
        });
      }
      if (rightTxt) {
        currentPage.drawText(rightTxt, {
          x: col2X,
          y: cursorY,
          size: 9.5,
          font: isRightRole ? fontBold : fontRegular,
          color: blackColor
        });
      }
      cursorY -= 14;
    }
    sigPairs = [];
  };

  // Iterate over paragraphs and render lines
  for (let pIdx = 0; pIdx < rawParagraphs.length; pIdx++) {
    const rawLine = rawParagraphs[pIdx];
    const rawPara = rawLine.trim();

    if (rawPara === '') {
      if (inExecutionBlock && sigPairs.length > 0 && sigPairs.every(p => !p[1])) {
        const nextNonEmpty = rawParagraphs.slice(pIdx + 1).find(l => l.trim() !== '');
        if (nextNonEmpty && /^(ACKNOWLEDGED AND AGREED|SELLER:|HOLDER:)/i.test(nextNonEmpty.trim())) {
          flushPdfSignatures();
        }
      } else if (!inExecutionBlock) {
        cursorY -= 6;
      }
      continue;
    }

    if (isDraft) {
      if (/^(IN WITNESS WHEREOF|ACKNOWLEDGED AND AGREED)/i.test(rawPara)) {
        flushPdfSignatures();
        inExecutionBlock = true;
        cursorY -= 6;
        const isBoldLead = /^(ACKNOWLEDGED AND AGREED)/i.test(rawPara);
        drawRichParagraph(isBoldLead ? rawPara : '', isBoldLead ? '' : rawPara, 0);
        cursorY -= 8;
        continue;
      }

      if (/^(Sincerely,|PURCHASER:|SELLER:|LANDLORD:|TENANT:|CLIENT:|FIRST PARTY:|PARTY A:|COMPANY:|EMPLOYER:|MAKER:|MEMBER 1:)/i.test(rawPara) || inExecutionBlock) {
        if (!inExecutionBlock && /^(Sincerely,|PURCHASER:|SELLER:)/i.test(rawPara)) {
          inExecutionBlock = true;
        }
        if (/^Sincerely,/i.test(rawPara)) {
          flushPdfSignatures();
          drawRichParagraph('', rawPara, 0);
          cursorY -= 6;
          continue;
        }
        const colMatch = rawLine.match(/^(.+?)\s{3,}(.+)$/);
        if (colMatch) {
          sigPairs.push([colMatch[1].trim(), colMatch[2].trim()]);
        } else {
          sigPairs.push([rawPara, '']);
        }
        continue;
      }

      const isCenteredHeading = /^(RECITALS|WITNESSETH|AGREEMENT|EXHIBIT\s+[A-Z0-9]+|SCHEDULE\s+[A-Z0-9]+)$/i.test(rawPara)
        || /^(ARTICLE\s+[0-9IVXLCDM]+|ADDENDUM\s+[A-Z0-9]+)\b/i.test(rawPara)
        || /^[A-Z][A-Z\s&/()-]+ADDENDUM$/.test(rawPara);
      const subsectionMatch = rawPara.match(/^([0-9]+\.[0-9]+|[A-Z]\.[0-9]+)\s+([^.]+?\.)\s*(.*)$/);
      const recitalMatch = rawPara.match(/^(WHEREAS,|NOW,\s*THEREFORE,)\s*(.*)$/);

      if (isCenteredHeading) {
        cursorY -= 8;
        ensureSpace(34);
        const headingLines = wrapParagraph(rawPara, fontBold, headingFontSize, usableWidth);
        for (const hLine of headingLines) {
          ensureSpace(24);
          const headingWidth = fontBold.widthOfTextAtSize(hLine, headingFontSize);
          const headingX = headingWidth < usableWidth ? (pageWidth - headingWidth) / 2 : marginX;
          currentPage.drawText(hLine, {
            x: headingX,
            y: cursorY,
            size: headingFontSize,
            font: fontBold,
            color: blackColor
          });
          cursorY -= bodyLineHeight;
        }
        cursorY -= 2;
        continue;
      }

      if (recitalMatch) {
        drawRichParagraph(recitalMatch[1], recitalMatch[2], 14);
        continue;
      }

      if (subsectionMatch) {
        drawRichParagraph(`${subsectionMatch[1]} ${subsectionMatch[2]}`, subsectionMatch[3], 14);
        continue;
      }
    }

    // Standard fallback (Redacted Discovery mode & plain body paragraphs)
    const isArticleHeader = /^(ARTICLE\s+[IVXLCDM\d]+|EXHIBIT\s+[A-Z\d]|SCHEDULE\s+[A-Z\d]|RECITALS:?|WITNESSETH:?|IN\s+WITNESS\s+WHEREOF)/i.test(rawPara);
    const isSectionHeader = /^(SECTION\s+\d+(\.\d+)?)\s+/i.test(rawPara);

    const activeFont = isArticleHeader || isSectionHeader ? fontBold : fontRegular;
    const activeFontSize = isArticleHeader ? headingFontSize : bodyFontSize;

    if (isArticleHeader) {
      cursorY -= 8;
    }

    const wrappedLines = wrapParagraph(rawPara, activeFont, activeFontSize, usableWidth);

    for (const line of wrappedLines) {
      ensureSpace(24);

      if (line !== '') {
        currentPage.drawText(line, {
          x: marginX,
          y: cursorY,
          size: activeFontSize,
          font: activeFont,
          color: blackColor
        });
      }

      cursorY -= bodyLineHeight;
    }
  }

  flushPdfSignatures();

  // Draw Bottom Pagination & Footer on all pages
  const totalPages = pagesList.length;
  pagesList.forEach((page, idx) => {
    const pageNum = idx + 1;

    // 0.5pt bottom rule
    page.drawLine({
      start: { x: marginX, y: marginBottom + 14 },
      end: { x: pageWidth - marginX, y: marginBottom + 14 },
      thickness: 0.5,
      color: blackColor
    });

    // Page number (Centered)
    const pageStr = `Page ${pageNum} of ${totalPages}`;
    const pageStrWidth = fontRegular.widthOfTextAtSize(pageStr, 8.5);
    page.drawText(pageStr, {
      x: (pageWidth - pageStrWidth) / 2,
      y: marginBottom,
      size: 8.5,
      font: fontRegular,
      color: blackColor
    });

    // Subtle Matter Reference on Left
    const matterRef = isDraft ? 'TRANSACTIONAL EXECUTION COPY' : 'AIR-GAPPED SANITIZED PRODUCTION';
    page.drawText(matterRef, {
      x: marginX,
      y: marginBottom,
      size: 7,
      font: fontItalic,
      color: blackColor
    });
  });

  return await pdfDoc.save();
}

/**
 * Downloads the clean, court-grade PDF to the user's filesystem.
 */
export async function downloadRedactedPDF(rawText = '', metadata = {}) {
  try {
    const isDraft = metadata.isDraft === true;
    const pdfBytes = await generateRedactedPDFBytes(rawText, metadata);
    const blob = new Blob([pdfBytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');

    const rawTitle = metadata.title || (isDraft ? 'Contract_Agreement' : 'Sanitized_Matter');
    const safeTitle = rawTitle.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 32);
    const suffix = isDraft ? 'EXECUTION_DRAFT' : 'REDACTED';

    a.href = url;
    a.download = `${safeTitle}_${suffix}_${Date.now()}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return true;
  } catch (err) {
    console.error('Failed to generate legal PDF:', err);
    throw err;
  }
}

/**
 * Compiles a court-grade Pre-Signing Amendment Rider PDF in browser RAM.
 * 
 * @param {Object} auditData - Full audit results
 * @param {Object} metadata - Title, client, counterparty
 * @returns {Promise<Uint8Array>} PDF byte buffer
 */
export async function generateAmendmentRiderPDFBytes(auditData, metadata = {}) {
  const riderText = generatePreSigningAmendmentRiderText(auditData, metadata);
  const rawTitle = metadata.title || (metadata.contractTitle ? `Amendment Rider - ${metadata.contractTitle}` : 'Pre-Signing Amendment Rider');
  return await generateRedactedPDFBytes(riderText, {
    ...metadata,
    title: rawTitle,
    isDraft: true
  });
}

/**
 * Downloads the court-ready Pre-Signing Amendment Rider PDF to client filesystem.
 * 
 * @param {Object} auditData - Full audit results
 * @param {Object} metadata - Title, client, counterparty
 */
export async function downloadAmendmentRiderPDF(auditData, metadata = {}) {
  try {
    const riderText = generatePreSigningAmendmentRiderText(auditData, metadata);
    const rawTitle = metadata.title || (metadata.contractTitle ? `${metadata.contractTitle}_RIDER` : 'PRE_SIGNING_AMENDMENT_RIDER');
    const safeTitle = rawTitle.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 32);

    const pdfBytes = await generateRedactedPDFBytes(riderText, {
      ...metadata,
      title: 'PRE-SIGNING AMENDMENT RIDER & DRAFTING REVISIONS SCHEDULE',
      isDraft: true
    });

    const blob = new Blob([pdfBytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeTitle}_AMENDMENT_RIDER_${Date.now()}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return true;
  } catch (err) {
    console.error('Failed to generate Amendment Rider PDF:', err);
    throw err;
  }
}
