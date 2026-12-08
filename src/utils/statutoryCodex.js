/**
 * Nexus ContractGuard Enterprise — Statutory & Judicial Legal Knowledge Codex
 * 100% In-Browser Deterministic Legal Knowledge Base (ABA Model Rule 1.6 Compliant).
 * 
 * Codifies black-letter American commercial jurisprudence:
 * 1. Uniform Commercial Code (UCC) Articles 2, 3, and 9
 * 2. Delaware General Corporation Law (DGCL) & Chancery Court Precedents
 * 3. Restatement (Second) of Contracts (ALI Standard)
 * 4. Federal Rules of Civil Procedure (FRCP Rule 11, Rule 26)
 * 5. Wall Street / AmLaw 100 Standard Model Contract Clauses
 */

export const STATUTORY_DOCTRINES = {
  // UCC & Common-Law Rules of Construction
  UCC_WORDS_PREVAIL: {
    statute: 'UCC § 3-114 (Instruments) & Common-Law Construction / Restatement (Second) of Contracts § 203',
    doctrine: 'Black-Letter Rule of Priority: Written Words Prevail Over Numerals',
    precedent: 'Restatement (Second) of Contracts § 206 (Contra Proferentem)',
    explanation: 'Under UCC § 3-114 (governing negotiable instruments and applied by analogy in commercial contract disputes alongside Restatement (Second) of Contracts § 203), where written words contradict parenthetical numerals, the written words generally control. Ambiguities are also construed against the drafter under contra proferentem.'
  },
  
  // Restatement Conditions Precedent
  CONDITION_PRECEDENT_FAILURE: {
    statute: 'Restatement (Second) of Contracts § 224 & § 225',
    doctrine: 'Failure of Express Condition Precedent / Unilateral Walk-Away Right',
    precedent: 'Oppenheimer & Co. v. Oppenheim, Appel, Dixon & Co., 86 N.Y.2d 685',
    explanation: 'An express condition precedent must be strictly performed before a party has a duty to close. Failure to deliver an incorporated disclosure schedule relieves the counterparty of all closing obligations and creates an immediate, unhedged right of unilateral termination without breach penalty.'
  },

  // Delaware Chancery Cross-Reference Doctrine
  BROKEN_TARGET_AMBIGUITY: {
    statute: 'Delaware Court of Chancery Contract Interpretation Standards',
    doctrine: 'Patent Ambiguity & Void Covenant Due to Nonexistent Reference',
    precedent: 'Eagle Industries, Inc. v. DeVilbiss Health Care, Inc., 702 A.2d 1228 (Del. 1997)',
    explanation: 'Citing a nonexistent section for mandatory dispute or cure mechanics creates an incurable patent ambiguity on the face of the contract. In litigation, this prevents summary judgment, forces expensive extrinsic parol discovery, and may render the entire termination or indemnity procedure unenforceable.'
  },

  // Corporate Entity Mutation & Veil Piercing
  CORPORATE_ENTITY_MUTATION: {
    statute: 'Delaware General Corporation Law (DGCL) § 106 & California Corp. Code § 200',
    doctrine: 'Corporate Entity Mismatch & Loss of Limited Liability Partitioning',
    precedent: 'Wallace ex rel. Cencom Cable Income Partners II, Inc. v. Wood, 752 A.2d 1175',
    explanation: 'Varying the legal entity structure between the preamble (LLC) and covenants/signatures (Inc.) destroys corporate entity separateness. Opposing counsel can exploit this discrepancy to pierce the corporate veil, join sibling affiliates, or impose joint and several personal liability on managing members.'
  },

  // Timeline Impossibility
  TIMELINE_COLLISION: {
    statute: 'Restatement (Second) of Contracts § 261 (Discharge by Supervening Impossibility)',
    doctrine: 'Chronological Impossibility & Immediate Constructive Breach',
    precedent: 'Kel Kim Corp. v. Central Markets, Inc., 70 N.Y.2d 900',
    explanation: 'Setting an Outside Termination Date prior to the contractual Closing Date creates a legally impossible chronological loop. The contract becomes terminable before closing duties even mature, enabling counterparty bad-faith termination on day one.'
  },

  // Undefined Operational Covenants
  UNDEFINED_OPERATIVE_COVENANT: {
    statute: 'Restatement (Second) of Contracts § 201 (Whose Meaning Prevails)',
    doctrine: 'Lack of Mutual Assent & Subjective Meaning Vulnerability',
    precedent: 'Frigaliment Importing Co. v. B.N.S. Int\'l Sales Corp., 190 F. Supp. 116',
    explanation: 'Using capitalized covenants without definition in Section 1 permits counterparty to introduce subjective, post-hoc operational definitions during arbitration or trial, depriving your client of objective contractual standards.'
  }
};

/**
 * Enriches a raw audit finding with authoritative statutory citations,
 * litigation exposure analysis, and an AmLaw 100 court-grade redline replacement.
 */
export function enrichFindingWithStatutoryRemedy(finding, _context = {}) {
  const category = (finding.category || finding.type || '').toUpperCase();
  const text = finding.text || finding.snippet || finding.explanation || '';
  const findingId = finding.id || ('f_' + (finding.targetName || finding.term || finding.type || Math.random().toString(36).substring(2, 7)).replace(/[^a-zA-Z0-9_-]/g, '_'));
  const occurrences = finding.count || finding.occurrences || 1;
  
  // 1. FINANCIAL CONTRADICTIONS
  if (category.includes('FINANCIAL') || category.includes('CURRENCY') || finding.type === 'financial_mismatch' || finding.type === 'amount_mismatch') {
    const currSym = finding.currency === 'EUR' ? '€' : (finding.currency === 'GBP' ? '£' : '$');
    const writtenWords = finding.writtenWords || (finding.wordValue ? `${finding.wordValue.toLocaleString('en-US')}` : 'Two Million Four Hundred Fifty Thousand Dollars');
    const numericStr = finding.numericStr || (finding.numericValue ? `${currSym}${finding.numericValue.toLocaleString('en-US')}` : '$2,405,000');
    const correctedNum = finding.correctedNum || (finding.wordValue ? `${currSym}${finding.wordValue.toLocaleString('en-US')}` : '$2,450,000');
    
    return {
      ...finding,
      id: findingId,
      occurrences,
      severityTier: 'critical_deal_breaker',
      legalSeverityLabel: 'CRITICAL DEAL BREAKER',
      statutoryCitation: STATUTORY_DOCTRINES.UCC_WORDS_PREVAIL.statute,
      legalDoctrine: STATUTORY_DOCTRINES.UCC_WORDS_PREVAIL.doctrine,
      precedent: STATUTORY_DOCTRINES.UCC_WORDS_PREVAIL.precedent,
      malpracticeRisk: `Severe Financial Exposure: Under UCC § 3-114, words prevail over numbers. Your client faces an unhedged discrepancy between ${writtenWords} and ${numericStr} if executed without mathematical parity.`,
      courtGradeRedline: `Buyer shall pay to Seller an aggregate cash purchase price of ${writtenWords} (${correctedNum}) (the "Purchase Price"), payable in immediately available wire funds at Closing; provided, that in the event of any typographical or arithmetic discrepancy between words and numerals, the written words shall control for all settlement calculations.`,
      actionableAdvice: `Amend the operative payment clause immediately to align the written words and numerical figures prior to circulation to counterparty.`
    };
  }

  // 2. BROKEN CROSS-REFERENCES
  if (category.includes('CROSS-REFERENCE') || category.includes('BROKEN') || finding.type === 'broken_reference') {
    const target = finding.targetName || finding.target || 'Section 17.4';
    const isTermination = target.includes('17') || text.includes('terminate') || text.includes('cure');
    const isIndemnity = target.includes('15') || text.includes('indemnif') || text.includes('claim');

    if (isTermination) {
      return {
        ...finding,
        id: findingId,
        occurrences,
        severityTier: 'enforceability_hazard',
        legalSeverityLabel: 'ENFORCEABILITY HAZARD',
        statutoryCitation: STATUTORY_DOCTRINES.BROKEN_TARGET_AMBIGUITY.statute,
        legalDoctrine: STATUTORY_DOCTRINES.BROKEN_TARGET_AMBIGUITY.doctrine,
        precedent: STATUTORY_DOCTRINES.BROKEN_TARGET_AMBIGUITY.precedent,
        malpracticeRisk: `Procedural Nullity: Termination and cure protocols citing nonexistent ${target} are legally unenforceable under Delaware law, barring your client from terminating for material breach.`,
        courtGradeRedline: `In the event of an alleged material breach of any covenant or representation by either Party, the non-breaching Party shall provide written notice specifying such breach. The breaching Party shall have thirty (30) calendar days following receipt of notice to effectuate a cure; provided, that if such breach cannot reasonably be cured within thirty (30) days, the non-breaching Party may immediately terminate this Agreement upon written notice without penalty.`,
        actionableAdvice: `Replace the phantom reference with an independent, self-executing 30-day notice and cure mechanism.`
      };
    }

    if (isIndemnity) {
      return {
        ...finding,
        id: findingId,
        occurrences,
        severityTier: 'enforceability_hazard',
        legalSeverityLabel: 'ENFORCEABILITY HAZARD',
        statutoryCitation: STATUTORY_DOCTRINES.BROKEN_TARGET_AMBIGUITY.statute,
        legalDoctrine: STATUTORY_DOCTRINES.BROKEN_TARGET_AMBIGUITY.doctrine,
        precedent: STATUTORY_DOCTRINES.BROKEN_TARGET_AMBIGUITY.precedent,
        malpracticeRisk: `Waiver of Indemnity: Requiring claims to follow nonexistent ${target} operates as an accidental complete waiver of indemnification recovery under Delaware Chancery precedent.`,
        courtGradeRedline: `Any claim for indemnification under this Article IX shall be initiated by delivery of written notice to the indemnifying party specifying the factual basis and estimated quantum of the claim. The indemnifying party shall have thirty (30) days to contest or satisfy such claim before the claimant may initiate judicial proceedings.`,
        actionableAdvice: `Codify self-contained indemnification claim steps directly into Article IX.`
      };
    }

    return {
      ...finding,
      id: findingId,
      occurrences,
      severityTier: 'enforceability_hazard',
      legalSeverityLabel: 'ENFORCEABILITY HAZARD',
      statutoryCitation: STATUTORY_DOCTRINES.BROKEN_TARGET_AMBIGUITY.statute,
      legalDoctrine: STATUTORY_DOCTRINES.BROKEN_TARGET_AMBIGUITY.doctrine,
      precedent: STATUTORY_DOCTRINES.BROKEN_TARGET_AMBIGUITY.precedent,
      malpracticeRisk: `Patent Drafting Ambiguity: Citation to nonexistent ${target} voids procedural enforcement.`,
      courtGradeRedline: `[Revise citation to point to valid internal section or substitute standard governing commercial procedures].`,
      actionableAdvice: `Update citation to existing operative section.`
    };
  }

  // 3. MISSING EXHIBIT SCHEDULES
  if (category.includes('EXHIBIT') || category.includes('SCHEDULE') || finding.type === 'missing_exhibit') {
    const exhName = finding.targetName || finding.referenceText || 'Exhibit C';
    
    return {
      ...finding,
      id: findingId,
      occurrences,
      severityTier: 'critical_deal_breaker',
      legalSeverityLabel: 'CRITICAL DEAL BREAKER',
      statutoryCitation: STATUTORY_DOCTRINES.CONDITION_PRECEDENT_FAILURE.statute,
      legalDoctrine: STATUTORY_DOCTRINES.CONDITION_PRECEDENT_FAILURE.doctrine,
      precedent: STATUTORY_DOCTRINES.CONDITION_PRECEDENT_FAILURE.precedent,
      malpracticeRisk: `Failure of Closing Condition: Because ${exhName} is expressly incorporated as a condition precedent to closing, its omission grants counterparty an unfettered walk-away right without liability.`,
      courtGradeRedline: `Delivery and Incorporation of ${exhName}. The Parties stipulate and agree that ${exhName} is hereby incorporated into and made an integral part of this Agreement for all purposes. Seller shall deliver all finalized schedules set forth in ${exhName} prior to Closing.`,
      actionableAdvice: `Ensure ${exhName} is physically attached to the final execution copy, or if the relevant terms are already fully described in the agreement body, strike the reference to "${exhName} attached hereto".`
    };
  }

  // 4. ENTITY MUTATION / INCONSISTENCY
  if (category.includes('ENTITY') || category.includes('CORPORATE') || finding.type === 'entity_inconsistency') {
    const primaryEntity = finding.term || finding.entity || 'Primary Corporate Entity';
    const conflicting = finding.conflictingEntity || (finding.details && finding.details.includes('vs') ? finding.details.split('vs').pop().trim() : '');
    const linesStr = finding.lines && finding.lines.length > 1 ? `Lines ${finding.lines.join(', ')}` : (finding.line ? `Line ${finding.line}` : 'Entity Recitals & Signatures');

    const isLegacyAlien = finding.details && finding.details.includes('legacy counterparty');
    const title = conflicting 
      ? `Corporate Entity Mismatch (${primaryEntity} vs. ${conflicting})`
      : isLegacyAlien
      ? `Unrecognized Legacy Counterparty (${primaryEntity})`
      : `Corporate Entity Designation Inconsistency (${primaryEntity})`;

    const malpracticeRisk = conflicting
      ? `Veil-Piercing Exposure: Mismatched entity designation ("${primaryEntity}" vs. "${conflicting}") threatens limited liability partitioning and creates acute signatory authority disputes under Delaware General Corporation Law (DGCL) § 106 and California Corp. Code § 200.`
      : isLegacyAlien
      ? `Unrecognized Alien Entity: Document references "${primaryEntity}" which is not an executing party to this Agreement, creating confusion as to rights and obligations.`
      : `Veil-Piercing Exposure: Inconsistent corporate designation threatens limited liability partitioning and creates acute signatory authority disputes.`;

    const courtGradeRedline = conflicting
      ? `Harmonize entity designation throughout all operative provisions, recitals, and signature blocks to the exact legal name: "${primaryEntity}" (correcting the conflicting reference to "${conflicting}" on Line ${finding.conflictingLine || finding.line || ''}).`
      : `Harmonize entity designation and organizational jurisdiction throughout all operative provisions, recitals, and signature blocks to "${primaryEntity}".`;

    const actionableAdvice = `Harmonize entity legal name and state of organization across Preamble, Covenants, and Signature Blocks to "${primaryEntity}". If counterparty intended to bind an affiliate, execute an explicit Joinder Agreement.`;

    const isWarning = finding.severity === 'warning';
    return {
      ...finding,
      id: findingId,
      occurrences,
      clauseRef: linesStr,
      title: finding.title || title,
      severityTier: isWarning ? 'enforceability_hazard' : 'critical_deal_breaker',
      legalSeverityLabel: isWarning ? 'ENFORCEABILITY HAZARD' : 'CRITICAL DEAL BREAKER',
      statutoryCitation: STATUTORY_DOCTRINES.CORPORATE_ENTITY_MUTATION.statute,
      legalDoctrine: STATUTORY_DOCTRINES.CORPORATE_ENTITY_MUTATION.doctrine,
      precedent: STATUTORY_DOCTRINES.CORPORATE_ENTITY_MUTATION.precedent,
      malpracticeRisk,
      courtGradeRedline,
      actionableAdvice
    };
  }

  // 5. TIMELINE / CHRONOLOGICAL CONTRADICTION
  if (category.includes('TIMELINE') || category.includes('DATE') || category.includes('EXPIRED') || finding.type === 'date_anomaly' || finding.type === 'timeline_contradiction' || finding.type === 'expired_date') {
    const isExpired = finding.type === 'expired_date' || category.includes('EXPIRED');
    const dateStr = finding.dateStr || finding.date || 'specified date';

    if (isExpired) {
      return {
        ...finding,
        id: findingId,
        occurrences,
        severityTier: 'critical_deal_breaker',
        legalSeverityLabel: 'CRITICAL DEAL BREAKER',
        statutoryCitation: 'Restatement (Second) of Contracts § 237 (Effect of Failure of Performance)',
        legalDoctrine: 'Failure of Performance Window & Expiration Prior to Closing',
        precedent: 'Standard Commercial Closing Jurisprudence',
        malpracticeRisk: `Past-Due Operational Milestone: Contract date ("${dateStr}") has already elapsed relative to execution, creating prospective breach of warranty, unenforceable performance covenants, or unintended holdover status.`,
        courtGradeRedline: `Amend the operative deadline from "${dateStr}" to an achievable prospective date (e.g., thirty (30) business days following mutual execution).`,
        actionableAdvice: `Update elapsed dates to prospective future milestones prior to circulation and signing.`
      };
    }

    return {
      ...finding,
      id: findingId,
      occurrences,
      severityTier: 'critical_deal_breaker',
      legalSeverityLabel: 'CRITICAL DEAL BREAKER',
      statutoryCitation: STATUTORY_DOCTRINES.TIMELINE_COLLISION.statute,
      legalDoctrine: STATUTORY_DOCTRINES.TIMELINE_COLLISION.doctrine,
      precedent: STATUTORY_DOCTRINES.TIMELINE_COLLISION.precedent,
      malpracticeRisk: `Chronological Impossibility: Outside Termination Date precedes Closing Date, creating an immediate termination trigger before closing can occur.`,
      courtGradeRedline: `Outside Termination Date. Notwithstanding anything herein to the contrary, either Party may terminate this Agreement if the Closing has not occurred on or prior to January 15, 2027 (the "Outside Date"); provided, that neither Party may terminate hereunder if such Party's failure to satisfy closing obligations caused the delay.`,
      actionableAdvice: `Extend Outside Date to at least thirty (30) days subsequent to the projected Closing Date.`
    };
  }

  // 6. UNDEFINED OPERATIVE CAPITALIZED TERMS
  if (category.includes('UNDEFINED') || category.includes('TERM') || finding.type === 'undefined_capitalized_term') {
    const term = finding.term || finding.title || 'Key Personnel';
    
    let redline = `"${term}" means [specify exact operational criteria, title designations, and material scope].`;
    if (term.toLowerCase().includes('personnel')) {
      redline = `"Key Personnel" means those essential managerial and technical officers of Seller listed on Schedule 6.1 (including the Chief Technology Officer and Lead Security Architect) whose continued active employment through Closing is an express condition precedent hereunder.`;
    } else if (term.toLowerCase().includes('asset')) {
      redline = `"Senior Material Assets" means all core proprietary algorithms, production code repositories, registered trademarks, and customer contracts generating more than $50,000 in annualized recurring revenue.`;
    }

    return {
      ...finding,
      id: findingId,
      occurrences,
      severityTier: 'enforceability_hazard',
      legalSeverityLabel: 'AMBIGUITY HAZARD',
      statutoryCitation: STATUTORY_DOCTRINES.UNDEFINED_OPERATIVE_COVENANT.statute,
      legalDoctrine: STATUTORY_DOCTRINES.UNDEFINED_OPERATIVE_COVENANT.doctrine,
      precedent: STATUTORY_DOCTRINES.UNDEFINED_OPERATIVE_COVENANT.precedent,
      malpracticeRisk: `Operational Ambiguity: Binding a party to covenants regarding undefined "${term}" allows counterparty subjective interpretation and excuses breach in arbitration.`,
      courtGradeRedline: redline,
      actionableAdvice: `Formally define "${term}" in Article I (Definitions) with objective commercial thresholds.`
    };
  }

  // 7. TEMPLATE RESIDUALS & UNFILLED PLACEHOLDERS
  if (category.includes('TEMPLATE') || category.includes('PLACEHOLDER') || category.includes('ARTIFACT') || finding.type === 'boilerplate_artifact') {
    const placeholder = finding.placeholder || finding.term || '[Drafting Placeholder]';
    return {
      ...finding,
      id: findingId,
      occurrences,
      severityTier: 'enforceability_hazard',
      legalSeverityLabel: 'TEMPLATE ARTIFACT',
      statutoryCitation: 'Restatement (Second) of Contracts § 204 (Supplying Omitted Essential Terms)',
      legalDoctrine: 'Omission of Essential Term & Preliminary Draft Presumption',
      precedent: 'Delaware Court of Chancery Transactional Standards',
      malpracticeRisk: `Unfilled drafting placeholder "${placeholder}" signals an unintegrated preliminary draft, inviting parole evidence disputes over unexpressed terms.`,
      courtGradeRedline: `[Populate bracketed placeholder "${placeholder}" with negotiated commercial terms prior to signature].`,
      actionableAdvice: `Fill in or delete blank placeholder prior to document circulation.`
    };
  }

  // Default Fallback
  return {
    ...finding,
    id: findingId,
    occurrences,
    severityTier: 'enforceability_hazard',
    legalSeverityLabel: 'LEGAL DRAFTING ANOMALY',
    statutoryCitation: 'Restatement (Second) of Contracts § 201',
    legalDoctrine: 'Contract Interpretation & Drafting Certainty',
    precedent: 'Standard Commercial Drafting Standards',
    malpracticeRisk: `Drafting ambiguity creates litigation vulnerability during post-closing enforcement.`,
    courtGradeRedline: `[Draft revised replacement clause according to mutual client intentions].`,
    actionableAdvice: `Review and clarify clause language prior to execution.`
  };
}

/**
 * Consolidates and structures all raw audit findings across engines into 
 * actionable, court-ready executive categories.
 */
export function enrichAllAuditFindings(auditData) {
  if (!auditData) {
    return { dealBreakers: [], enforceabilityHazards: [], allEnriched: [], totalDefects: 0 };
  }

  const dealBreakers = [];
  const enforceabilityHazards = [];
  const allEnriched = [];

  // 1. Process Financial & Date Issues
  (auditData.financialDates?.issues || []).forEach(issue => {
    let category = 'FINANCIAL CONTRADICTION';
    let title = issue.title || 'Written Words Do Not Match Numeric Parenthetical';
    let defaultClause = 'Operative Payment Terms';

    if (issue.type === 'expired_date') {
      category = 'EXPIRED TIMELINE MILESTONE';
      title = issue.title || 'Contract Date or Milestone Has Expired';
      defaultClause = 'Term & Milestones';
    } else if (issue.type === 'timeline_contradiction') {
      category = 'TIMELINE CONTRADICTION';
      title = issue.title || 'Chronological Timeline Contradiction';
      defaultClause = 'Term & Termination';
    } else if (issue.type === 'ambiguous_currency') {
      category = 'CURRENCY AMBIGUITY';
      title = issue.title || 'Ambiguous Multi-Currency Designation';
      defaultClause = 'Consideration';
    }

    const enriched = enrichFindingWithStatutoryRemedy({
      ...issue,
      category,
      clauseRef: issue.clause || (issue.line ? `Line ${issue.line}` : defaultClause),
      title
    });
    if (enriched.severityTier === 'critical_deal_breaker') {
      dealBreakers.push(enriched);
    } else {
      enforceabilityHazards.push(enriched);
    }
    allEnriched.push(enriched);
  });

  // 2. Process Cross-References & Missing Exhibits
  (auditData.crossRefs?.issues || []).forEach(issue => {
    const isExh = issue.type === 'missing_exhibit';
    const enriched = enrichFindingWithStatutoryRemedy({
      ...issue,
      category: isExh ? 'MISSING EXHIBIT SCHEDULE' : 'CROSS-REFERENCE FAILURE',
      clauseRef: issue.clause || (issue.line ? `Line ${issue.line}` : (isExh ? 'Exhibits Schedule' : `Section ${issue.targetName || ''}`)),
      title: isExh 
        ? `Missing Condition Precedent: ${issue.targetName || issue.referenceText}` 
        : `Broken Target Citation: ${issue.targetName || issue.referenceText}`
    });
    if (enriched.severityTier === 'critical_deal_breaker') {
      dealBreakers.push(enriched);
    } else {
      enforceabilityHazards.push(enriched);
    }
    allEnriched.push(enriched);
  });

  // 3. Process Defined Terms & Entity Issues
  const seenEntityStems = new Set();
  (auditData.definedTerms?.issues || []).forEach(issue => {
    if (issue.type === 'unused_defined_term') return; // Retained in Defined Terms Tab, excluded from executive hazards
    const isEntity = issue.type === 'entity_inconsistency';
    const isBoilerplate = issue.type === 'boilerplate_artifact';

    if (isEntity) {
      const stemKey = (issue.term || issue.entity || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      if (stemKey && seenEntityStems.has(stemKey)) return;
      if (stemKey) seenEntityStems.add(stemKey);
    }

    const linesStr = issue.lines && issue.lines.length > 1 
      ? `Lines ${issue.lines.join(', ')}` 
      : (issue.line ? `Line ${issue.line}` : (isEntity ? 'Entity Designation' : 'Definitions'));

    const enriched = enrichFindingWithStatutoryRemedy({
      ...issue,
      category: isEntity ? 'CORPORATE ENTITY MUTATION' : isBoilerplate ? 'TEMPLATE DRAFTING ARTIFACT' : 'UNDEFINED OPERATIVE TERM',
      clauseRef: issue.clause || linesStr,
      title: isEntity 
        ? (issue.conflictingEntity ? `Corporate Entity Mismatch (${issue.term || issue.entity} vs. ${issue.conflictingEntity})` : (issue.details && issue.details.includes('legacy counterparty') ? `Unrecognized Legacy Counterparty: "${issue.term || issue.entity}"` : `Corporate Entity Inconsistency: "${issue.term || issue.entity}"`)) 
        : isBoilerplate
        ? `Unfilled Template Placeholder: ${issue.placeholder || issue.term}`
        : `Undefined Operative Term: "${issue.term || ''}"`
    });
    if (enriched.severityTier === 'critical_deal_breaker') {
      dealBreakers.push(enriched);
    } else {
      enforceabilityHazards.push(enriched);
    }
    allEnriched.push(enriched);
  });

  // 4. Process General Legal Risks (e.g. Timeline anomalies)
  (auditData.risks || []).forEach(risk => {
    if (risk.id?.includes('timeline') || risk.category?.includes('TIMELINE') || risk.title?.includes('Date')) {
      const enriched = enrichFindingWithStatutoryRemedy({
        ...risk,
        category: 'TIMELINE CONTRADICTION',
        clauseRef: risk.clause || (risk.line ? `Line ${risk.line}` : 'Closing Timeline Schedule'),
        title: 'Chronological Impossibility: Outside Date Precedes Closing'
      });
      dealBreakers.push(enriched);
      allEnriched.push(enriched);
    }
  });

  return {
    dealBreakers,
    enforceabilityHazards,
    allEnriched,
    totalDefects: allEnriched.length
  };
}

/**
 * Generates an official, court-grade Pre-Signing Amendment Rider & Revision Schedule
 * formatted to institutional AmLaw 100 transactional legal standards.
 * 
 * @param {Object} auditData - Complete audit results from useContractWorker
 * @param {Object} meta - Metadata containing title, clientParty, counterparty, date
 * @returns {string} Clean, court-grade ASCII legal rider text
 */
export function generatePreSigningAmendmentRiderText(auditData, meta = {}) {
  const contractTitle = meta.contractTitle || meta.title || auditData?.meta?.title || 'Commercial Agreement';
  const clientName = meta.clientName || meta.clientParty || auditData?.meta?.clientParty || 'Client Entity';
  const counterpartyName = meta.counterpartyName || meta.counterparty || auditData?.meta?.counterparty || 'Counterparty Entity';
  const effectiveDate = meta.date || new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  const brokenRefs = (auditData?.crossRefs?.issues || []).filter(i => i.type === 'broken_reference');
  const missingExhibits = (auditData?.crossRefs?.issues || []).filter(i => i.type === 'missing_exhibit');
  const amountMismatches = (auditData?.financialDates?.issues || []).filter(i => i.type === 'amount_mismatch');
  const timelineContradictions = (auditData?.financialDates?.issues || []).filter(i => i.type === 'timeline_contradiction' || i.type === 'expired_date');
  const undefinedTerms = auditData?.definedTerms?.undefinedTerms || [];
  const entityIssues = auditData?.definedTerms?.entityIssues || [];
  const boilerplateArtifacts = auditData?.definedTerms?.boilerplateArtifacts || [];

  let sectionsCount = 0;
  const sections = [];

  // RIDER 1: Cross-References & Missing Section Harmonization
  if (brokenRefs.length > 0) {
    sectionsCount++;
    let secText = `SECTION ${sectionsCount}. INTERNAL CROSS-REFERENCE AND SECTION HARMONIZATION\n\n`;
    secText += `The parties hereby stipulate and agree that the following internal cross-references in the Agreement are erroneous and are hereby amended as follows to ensure procedural certainty:\n\n`;
    brokenRefs.forEach((b, idx) => {
      const enriched = enrichFindingWithStatutoryRemedy(b);
      secText += `${sectionsCount}.${idx + 1} Citation to ${b.referenceText || b.targetName} (Line ${b.line}). `;
      secText += `The reference to "${b.referenceText || b.targetName}" is hereby modified and replaced with the following operative covenant:\n`;
      secText += `   "${enriched.courtGradeRedline}"\n\n`;
    });
    sections.push(secText);
  }

  // RIDER 2: Disclosure Schedules & Exhibits Stipulation
  if (missingExhibits.length > 0) {
    sectionsCount++;
    let secText = `SECTION ${sectionsCount}. DISCLOSURE SCHEDULES AND EXHIBITS STIPULATION\n\n`;
    secText += `The parties hereby acknowledge that certain disclosure schedules and exhibits referenced in the Agreement were omitted from the initial draft bundle. The parties hereby covenant and agree:\n\n`;
    missingExhibits.forEach((ex, idx) => {
      secText += `${sectionsCount}.${idx + 1} Delivery and Finalization of ${ex.targetName || ex.referenceText} (Line ${ex.line}). `;
      secText += `The Parties hereby agree that ${ex.targetName || ex.referenceText} shall be finalized and physically bound to the execution copy prior to Closing, and all references thereto in the Agreement shall incorporate such schedule as if set forth in full therein.\n\n`;
    });
    sections.push(secText);
  }

  // RIDER 3: Financial Consideration & Price Harmonization (UCC § 3-114)
  if (amountMismatches.length > 0) {
    sectionsCount++;
    let secText = `SECTION ${sectionsCount}. MONETARY CONSIDERATION AND PAYMENT RECONCILIATION\n\n`;
    secText += `Pursuant to Uniform Commercial Code § 3-114 (UCC § 3-114) and established rules of construction governing commercial instruments, where written words conflict with parenthetical numerals, written words govern. The parties hereby confirm and settle the monetary terms of the Agreement as follows:\n\n`;
    amountMismatches.forEach((m, idx) => {
      const enriched = enrichFindingWithStatutoryRemedy(m);
      secText += `${sectionsCount}.${idx + 1} Reconciliation of ${m.title || 'Consideration Amount'} (Line ${m.line}). `;
      secText += `The financial consideration is hereby confirmed and amended to read as follows:\n`;
      secText += `   "${enriched.courtGradeRedline}"\n\n`;
    });
    sections.push(secText);
  }

  // RIDER 4: Timeline & Vital Dates Reconciliation
  if (timelineContradictions.length > 0) {
    sectionsCount++;
    let secText = `SECTION ${sectionsCount}. CHRONOLOGY AND VITAL MILESTONES RECONCILIATION\n\n`;
    secText += `The parties hereby resolve all chronological anomalies and reconcile the contractual sequence of milestones as follows:\n\n`;
    timelineContradictions.forEach((t, idx) => {
      const enriched = enrichFindingWithStatutoryRemedy(t);
      secText += `${sectionsCount}.${idx + 1} Harmonization of ${t.title || 'Date Milestone'} (Line ${t.line}). `;
      secText += `${enriched.courtGradeRedline}\n\n`;
    });
    sections.push(secText);
  }

  // RIDER 5: Article I Defined Terms Supplement
  if (undefinedTerms.length > 0) {
    sectionsCount++;
    let secText = `SECTION ${sectionsCount}. ARTICLE I DEFINITIONS SUPPLEMENT\n\n`;
    secText += `Article I (Definitions) of the Agreement is hereby amended and supplemented by inserting the following defined terms in appropriate alphabetical order:\n\n`;
    undefinedTerms.forEach((u, idx) => {
      const termName = u.term;
      let defBody = `means those operational, technical, or business assets or criteria designated in the Agreement, subject to objective commercial standards.`;
      if (termName.toLowerCase().includes('personnel')) {
        defBody = `means the key officers and managerial personnel listed on Schedule 1.1 whose continued service is a condition precedent to Closing.`;
      } else if (termName.toLowerCase().includes('asset')) {
        defBody = `means all tangible and intangible proprietary assets, contracts, IP, and goodwill specified in Section 1.2.`;
      } else if (termName.toLowerCase().includes('date')) {
        defBody = `means the outside date specified in Section 2.3 by which all closing conditions must be fulfilled.`;
      }
      secText += `${sectionsCount}.${idx + 1} "${termName}" ${defBody}\n\n`;
    });
    sections.push(secText);
  }

  // RIDER 6: Corporate Entity Standing & Liability Partitioning
  if (entityIssues.length > 0) {
    sectionsCount++;
    let secText = `SECTION ${sectionsCount}. CORPORATE ENTITY STATUS AND LIABILITY PARTITIONING\n\n`;
    secText += `The parties hereby clarify and stipulate the legal entity identity and limited liability status of each contracting party:\n\n`;
    entityIssues.forEach((e, idx) => {
      const enriched = enrichFindingWithStatutoryRemedy(e);
      secText += `${sectionsCount}.${idx + 1} Entity Clarification for ${e.entity || 'Contracting Party'} (Line ${e.line}). `;
      secText += `${enriched.courtGradeRedline}\n\n`;
    });
    sections.push(secText);
  }

  // RIDER 7: Template Boilerplate Purge
  if (boilerplateArtifacts.length > 0) {
    sectionsCount++;
    let secText = `SECTION ${sectionsCount}. DELETION OF UNFILLED DRAFTING PLACEHOLDERS\n\n`;
    secText += `All preliminary drafting brackets, drafting directives, and unfilled blanks appearing in prior working drafts are hereby deleted, satisfied, and superseded in their entirety by the definitive terms of this Agreement.\n\n`;
    sections.push(secText);
  }

  // Ratification & Signatures
  sectionsCount++;
  let closingSec = `SECTION ${sectionsCount}. RATIFICATION AND FULL FORCE AND EFFECT\n\n`;
  closingSec += `Except as expressly amended, modified, or supplemented by this Rider, all terms, covenants, representations, and warranties of the Agreement shall remain unchanged and in full force and effect. This Rider may be executed in counterparts, each of which shall be deemed an original, and all of which together shall constitute one and the same instrument. Delivery of an executed counterpart via electronic transmission (PDF or digital signature) shall be legally binding as an original delivery.\n\n`;
  closingSec += `IN WITNESS WHEREOF, the Parties have executed and delivered this Pre-Signing Amendment Rider as of the Effective Date set forth above.\n\n`;
  closingSec += `CLIENT / BUYER:\n`;
  closingSec += `${clientName.toUpperCase()}\n\n`;
  closingSec += `By: _____________________________________\n`;
  closingSec += `Name: Authorized Signatory\n`;
  closingSec += `Title: Managing Director / Authorized Officer\n\n\n`;
  closingSec += `COUNTERPARTY / SELLER:\n`;
  closingSec += `${counterpartyName.toUpperCase()}\n\n`;
  closingSec += `By: _____________________________________\n`;
  closingSec += `Name: Authorized Signatory\n`;
  closingSec += `Title: Chief Executive Officer / Authorized Officer\n`;

  let fullRider = `================================================================================\n`;
  fullRider += `PRE-SIGNING AMENDMENT RIDER AND DRAFTING REVISIONS SCHEDULE\n`;
  fullRider += `TO ${contractTitle.toUpperCase()}\n`;
  fullRider += `================================================================================\n\n`;
  fullRider += `Dated as of: ${effectiveDate}\n`;
  fullRider += `Parties: ${clientName} ("Client") and ${counterpartyName} ("Counterparty")\n\n`;
  fullRider += `RECITALS & STIPULATIONS\n`;
  fullRider += `-----------------------\n`;
  fullRider += `WHEREAS, the Parties have prepared that certain draft agreement entitled "${contractTitle}" (the "Agreement"); and\n\n`;
  fullRider += `WHEREAS, pre-signature due diligence and forensic document integrity review conducted under Delaware General Corporation Law, the Uniform Commercial Code, and Restatement (Second) of Contracts identified drafting discrepancies, broken cross-references, missing schedules, and/or financial contradictions; and\n\n`;
  fullRider += `WHEREAS, the Parties desire to resolve and cure all such drafting defects prior to execution to ensure complete enforceability and eliminate litigation ambiguity.\n\n`;
  fullRider += `NOW, THEREFORE, for good and valuable consideration, the receipt and sufficiency of which are hereby acknowledged, the Parties agree as follows:\n\n`;

  if (sections.length === 0) {
    fullRider += `SECTION 1. CONFIRMATION OF DRAFT INTEGRITY\n\n`;
    fullRider += `The parties have conducted a complete forensic review of the Agreement and confirmed that all cross-references resolve to indexed sections, all disclosure schedules are present, and all financial figures are aligned. The Agreement is approved for execution as drafted.\n\n`;
  } else {
    fullRider += sections.join('\n');
  }

  fullRider += '\n' + closingSec;

  if (missingExhibits.length > 0) {
    fullRider += `\n\n================================================================================\n`;
    fullRider += `ATTACHED EXHIBITS AND SCHEDULES\n`;
    fullRider += `================================================================================\n\n`;
    missingExhibits.forEach((ex) => {
      const exhTitle = (ex.targetName || ex.referenceText).toUpperCase();
      fullRider += `${exhTitle}\n`;
      fullRider += `SCHEDULE OF INCORPORATED TERMS\n\n`;
      fullRider += `The terms and conditions set forth in this ${ex.targetName || ex.referenceText} are hereby formally attached to, incorporated into, and made an integral operative part of this Rider and the underlying Agreement for all purposes.\n\n`;
    });
  }

  return fullRider;
}
