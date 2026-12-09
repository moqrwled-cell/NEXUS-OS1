import React, { useState, useEffect, useMemo } from 'react';
import {
  Mail, ExternalLink, Copy, Check, Search, Shield, Star,
  Download, Lock, Unlock, Send, Users, Building2, Sparkles,
  CheckCircle2, AlertCircle, Flame, ChevronLeft, ChevronRight,
  Eye, Loader2, ShieldCheck, AlertTriangle, Zap
} from 'lucide-react';
import WarRoomAutoSender, {
  AUTO_SEND_STORAGE_KEY,
  loadAutoSendConfig,
  loadSentLedger,
  saveSentLedger,
  isAutoSendConfigured,
  sendEmailViaRelay
} from '../components/WarRoomAutoSender';

const MASTER_PIN = '2026';
const STORAGE_AUTH_KEY = 'nexus_war_room_auth_v1';
const STORAGE_PROGRESS_KEY = 'nexus_war_room_progress_v1';
const STORAGE_STARS_KEY = 'nexus_war_room_stars_v1';
const STORAGE_ADDRESS_KEY = 'nexus_war_room_canspam_address_v1';
const DAILY_TARGET = 20; // Safe cold-email deliverability cap: 15-20/day max

// US Time Zones and optimal morning sending windows (in Palestine Local Time)
const US_TIME_ZONES = {
  EST: {
    id: 'EST',
    name: 'Eastern (EST)',
    label: 'EST · 3:30 - 5:00 PM',
    window: '3:30 PM - 5:00 PM (Palestine)',
    states: ['NY', 'FL', 'DC', 'PA', 'GA', 'MA', 'VA', 'NC', 'OH', 'MI', 'NJ', 'MD', 'CT', 'SC', 'IN', 'KY', 'DE']
  },
  CST: {
    id: 'CST',
    name: 'Central (CST)',
    label: 'CST · 4:30 - 6:00 PM',
    window: '4:30 PM - 6:00 PM (Palestine)',
    states: ['TX', 'IL', 'MN', 'MO', 'WI', 'TN', 'LA', 'AL', 'OK', 'IA', 'AR', 'MS', 'KS', 'NE']
  },
  MST: {
    id: 'MST',
    name: 'Mountain (MST)',
    label: 'MST · 5:30 - 7:00 PM',
    window: '5:30 PM - 7:00 PM (Palestine)',
    states: ['CO', 'AZ', 'UT', 'NM', 'MT', 'WY', 'ID']
  },
  PST: {
    id: 'PST',
    name: 'Pacific (PST)',
    label: 'PST · 6:30 - 8:00 PM',
    window: '6:30 PM - 8:00 PM (Palestine)',
    states: ['CA', 'WA', 'OR', 'NV']
  }
};

// BigLaw / AmLaw 200 & large-regional firm domains excluded from $199/$299 self-serve outreach
const BIGLAW_DOMAINS = new Set([
  'cravath.com', 'lw.com', 'sullcrom.com', 'orrick.com', 'gibsondunn.com', 'cooley.com',
  'wilmerhale.com', 'klgates.com', 'cov.com', 'perkinscoie.com', 'nixonpeabody.com',
  'troutman.com', 'lewisbrisbois.com', 'dentons.com', 'btlaw.com', 'swlaw.com', 'saul.com',
  'huschblackwell.com', 'mofo.com', 'milbank.com', 'paulweiss.com', 'taftlaw.com', 'dinsmore.com',
  'reinhartlaw.com', 'fisherphillips.com', 'foleyhoag.com', 'lockelord.com', 'fr.com', 'dykema.com',
  'clarkhill.com', 'stoel.com', 'schwabe.com', 'fennemorelaw.com', 'mcneeslaw.com', 'bodmanlaw.com',
  'coleschotz.com', 'bassberry.com', 'hugheshubbard.com', 'procopio.com', 'allenmatkins.com',
  'davisgraham.com', 'parsonsbehle.com', 'mcdonaldhopkins.com', 'goulstonstorrs.com',
  'rumberger.com', 'hallboothsmith.com', 'seyfarth.com', 'winston.com', 'akingump.com',
  'dlapiper.com', 'gtlaw.com', 'morganlewis.com', 'sidley.com', 'skadden.com', 'whitecase.com',
  'jonesday.com', 'reedsmith.com', 'mayerbrown.com', 'hklaw.com', 'mcguirewoods.com', 'alston.com',
  'polsinelli.com', 'jacksonlewis.com', 'littler.com', 'ogletree.com', 'faegredrinker.com',
  'ballardspahr.com', 'blankrome.com', 'duanemorris.com', 'foxrothschild.com', 'sheppardmullin.com',
  'vorys.com', 'katten.com', 'loeb.com', 'mintz.com', 'pillsbury.com', 'wsgr.com', 'fenwick.com',
  'haynesboone.com', 'quarles.com', 'crowell.com', 'jenner.com', 'bakerlaw.com', 'akerman.com',
  'cozen.com', 'fbtlaw.com', 'grsm.com', 'wilsonelser.com', 'hinshawlaw.com', 'bclplaw.com',
  'squirepb.com', 'kramerlevin.com', 'vedderprice.com', 'icemiller.com', 'dorsey.com', 'stinson.com',
  'spencerfane.com', 'shb.com', 'bradley.com', 'mwe.com', 'manatt.com', 'afslaw.com', 'venable.com',
  'kslaw.com', 'goodwinlaw.com', 'ropesgray.com', 'weil.com', 'debevoise.com', 'proskauer.com',
  'arnoldporter.com', 'steptoe.com', 'velaw.com', 'wilentz.com', 'gentrylocke.com', 'clausen.com',
  'heplerbroom.com', 'ccsb.com', 'boginmunns.com', 'rtlaw.com'
]);

const ROLE_EMAIL_REGEX = /^(info|contact|admin|office|support|hello|mail|inquiries|intake|help|reception|legal|law|team|sales|billing|marketing|pr|firm|frontdesk|counsel|attorney|attorneys|fpcontactus|skip)@/i;
const TRANSACTIONAL_SPECIALTY_REGEX = /M&A|IP & Technology|Commercial Real Estate|Employment/i;
const FOREIGN_URL_REGEX = /\/(de-de|fr-fr|es-es|zh-cn|ja-jp|en-gb|en-au)\//i;
const TIER1_TITLE_REGEX = /Founding Partner|Managing Partner|Principal Attorney/i;
const TIER2_TITLE_REGEX = /Practice Chair|Partner/i;

const CREATOR_WAVE_META = {
  wave1_partner: {
    label: 'Wave 1 · Partner',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    pitchSummary: 'Free lifetime key + co-branded Trap Audit + optional 40-50% Whop partner share'
  },
  wave2_editorial: {
    label: 'Wave 2 · Editorial (No Affiliate)',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    pitchSummary: 'Editorial story pitch + free review key ONLY (zero affiliate/commission language)'
  },
  wave3_community: {
    label: 'Wave 3 · Community',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    pitchSummary: 'Live Contract Trap teardown / free member perk + review key'
  },
  skip_paid: {
    label: 'Skip ($0 Sprint · Paid/Enterprise)',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    pitchSummary: 'Paid sponsorship desk or enterprise association — skip during $0 sprint'
  }
};

function isMessyScrapedName(person) {
  if (!person || typeof person !== 'string') return true;
  const trimmed = person.trim();
  if (trimmed.length < 3 || trimmed.length > 35) return true;
  if (/[|:—–]|\s{3,}/.test(trimmed)) return true;
  if (/^(Attorneys|Latest News|New York|What Chambers|Indonesian|Managing Partner|Counsel|Unknown|Admin|Office|Staff|Team)/i.test(trimmed)) {
    return true;
  }
  return false;
}

function doesNameMatchEmail(person, email) {
  if (!person || !email) return false;
  const local = email.toLowerCase().split('@')[0].replace(/[^a-z]/g, '');
  if (!local) return false;
  const clean = person
    .replace(/,.*$/, '')
    .replace(/\b(Jr|Sr|II|III|IV|Esq|Ph\.?D|LL\.?M|M\.?D)\.?/gi, '')
    .trim();
  const tokens = clean
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/[^a-z]/g, ''))
    .filter((t) => t.length >= 3);
  if (!tokens.length) return false;
  return tokens.some((tok) => local.includes(tok) || (tok.length >= 4 && local.includes(tok.slice(0, 4))));
}

function getLeadDomain(lead) {
  const email = (lead.email || '').trim().toLowerCase();
  const domainFromEmail = email.includes('@') ? email.split('@')[1] : '';
  return (domainFromEmail || lead.domain || '').trim().toLowerCase();
}

function getCleanBoutiqueSlice(list, isFirmTab) {
  const tier1ByDomain = new Map();
  const tier2ByDomain = new Map();

  for (const item of list) {
    const email = (item.email || '').trim().toLowerCase();
    const dom = getLeadDomain(item);
    const person = isFirmTab ? (item.managingPartner || '') : (item.name || '');

    if (!email || !dom) continue;
    if (BIGLAW_DOMAINS.has(dom)) continue;
    if (ROLE_EMAIL_REGEX.test(email)) continue;
    if (FOREIGN_URL_REGEX.test(item.website || '')) continue;
    if (!TRANSACTIONAL_SPECIALTY_REGEX.test(item.specialty || '')) continue;
    if (isMessyScrapedName(person)) continue;
    if (!doesNameMatchEmail(person, email)) continue;

    const title = item.title || '';
    if (TIER1_TITLE_REGEX.test(title)) {
      if (!tier1ByDomain.has(dom)) {
        tier1ByDomain.set(dom, { ...item, _cleanTier: 1 });
      }
    } else if (TIER2_TITLE_REGEX.test(title)) {
      if (!tier2ByDomain.has(dom)) {
        tier2ByDomain.set(dom, { ...item, _cleanTier: 2 });
      }
    }
  }

  for (const dom of tier1ByDomain.keys()) {
    tier2ByDomain.delete(dom);
  }

  return [...tier1ByDomain.values(), ...tier2ByDomain.values()];
}

export default function WarRoom() {
  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState('');

  // Active Tab
  const [activeTab, setActiveTab] = useState('attorneys'); // 'attorneys' | 'firms' | 'creators'

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTimeZone, setSelectedTimeZone] = useState('ALL'); // 'ALL' | 'EST' | 'CST' | 'MST' | 'PST'
  const [selectedLocation, setSelectedLocation] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'PENDING' | 'CONTACTED' | 'STARRED'
  const [cleanBoutiqueOnly, setCleanBoutiqueOnly] = useState(false); // Default OFF: show full leads directory immediately (toggle ON for 1/domain clean boutique filter)
  const [creatorWaveFilter, setCreatorWaveFilter] = useState('ACTIVE'); // 'ACTIVE' | 'ALL' | 'wave1_partner' | 'wave2_editorial' | 'wave3_community' | 'skip_paid'

  // Selected Outreach Framework (keeps Wi-Fi-Off default + Short Cold Emails + Original templates alongside)
  const [selectedAngle, setSelectedAngle] = useState('wifioff'); // 'wifioff' | 'teardown' | 'short_trap' | 'short_aba' | 'short_roi' | 'orig_15sec' | 'orig_aba' | 'orig_roi' | 'followup_d3' | 'followup_d7' | 'followup_d14'

  // CAN-SPAM Mailing Address (persisted locally)
  const [mailingAddress, setMailingAddress] = useState('');

  // Detect currently active Palestine sending window
  const activePalestineWindow = useMemo(() => {
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    if (mins >= 930 && mins < 1020) return 'EST'; // 15:30 - 17:00
    if (mins >= 990 && mins < 1080) return 'CST'; // 16:30 - 18:00
    if (mins >= 1050 && mins < 1140) return 'MST'; // 17:30 - 19:00
    if (mins >= 1110 && mins < 1200) return 'PST'; // 18:30 - 20:00
    return null;
  }, []);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 50;

  // Contacted & Starred Local Storage Records (with permanent email & firm-domain deduplication)
  const [contactedMap, setContactedMap] = useState({});
  const [sentLedger, setSentLedger] = useState(() => loadSentLedger());
  const [starredSet, setStarredSet] = useState(new Set());

  // UI Toasts & Modal
  const [toastMessage, setToastMessage] = useState(null);
  const [previewModalLead, setPreviewModalLead] = useState(null);

  // Auto-Sender Drip Config & Per-Row Sending Spinner
  const [autoSendConfig, setAutoSendConfig] = useState(() => loadAutoSendConfig());
  const [sendingLeadId, setSendingLeadId] = useState(null);

  const handleAutoSendConfigChange = (nextCfg) => {
    setAutoSendConfig(nextCfg);
    try {
      localStorage.setItem(AUTO_SEND_STORAGE_KEY, JSON.stringify(nextCfg));
    } catch (e) {
      console.error('Failed to persist auto-send config', e);
    }
  };

  // Dynamic Leads Intelligence Database (Loaded in-memory ONLY after clearance)
  const [leadsData, setLeadsData] = useState({ attorneys: [], firms: [], creators: [] });
  const [isLeadsLoading, setIsLeadsLoading] = useState(false);

  // 1. Initial Load & URL Key Check
  useEffect(() => {
    document.documentElement.dir = 'ltr';

    const savedAuth = localStorage.getItem(STORAGE_AUTH_KEY);
    const searchParams = new URLSearchParams(window.location.search);
    const urlKey = searchParams.get('key');

    if (savedAuth === 'authorized' || urlKey === 'nexus2026' || urlKey === '2026') {
      setIsAuthenticated(true);
      localStorage.setItem(STORAGE_AUTH_KEY, 'authorized');
    }

    try {
      const savedProgress = localStorage.getItem(STORAGE_PROGRESS_KEY);
      if (savedProgress) setContactedMap(JSON.parse(savedProgress));
    } catch (e) {
      console.error('Failed to parse progress', e);
    }

    try {
      const savedStars = localStorage.getItem(STORAGE_STARS_KEY);
      if (savedStars) setStarredSet(new Set(JSON.parse(savedStars)));
    } catch (e) {
      console.error('Failed to parse stars', e);
    }

    try {
      const savedAddr = localStorage.getItem(STORAGE_ADDRESS_KEY);
      if (savedAddr) setMailingAddress(savedAddr);
    } catch (e) {
      console.error('Failed to parse CAN-SPAM address', e);
    }
  }, []);

  // 1.1 Lazy-load leads datasets ONLY when authenticated
  useEffect(() => {
    if (isAuthenticated && leadsData.attorneys.length === 0) {
      setIsLeadsLoading(true);
      Promise.all([
        import('../data/warRoomLeads'),
        import('../data/warRoomCreators')
      ])
        .then(([leadsMod, creatorsMod]) => {
          setLeadsData({
            attorneys: leadsMod.ATTORNEYS_DATA || [],
            firms: leadsMod.FIRMS_DATA || [],
            creators: creatorsMod.CREATORS_DATA || []
          });
          setIsLeadsLoading(false);
        })
        .catch((err) => {
          console.error('Failed to load War Room leads:', err);
          setIsLeadsLoading(false);
        });
    }
  }, [isAuthenticated, leadsData.attorneys.length]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  const handleAddressChange = (value) => {
    setMailingAddress(value);
    try {
      localStorage.setItem(STORAGE_ADDRESS_KEY, value);
    } catch (e) {
      console.error('Failed to save CAN-SPAM address', e);
    }
  };

  const handlePinSubmit = (e) => {
    e.preventDefault();
    if (pinInput.trim() === MASTER_PIN || pinInput.trim().toLowerCase() === 'nexus') {
      setIsAuthenticated(true);
      localStorage.setItem(STORAGE_AUTH_KEY, 'authorized');
      setAuthError('');
      showToast('Clearance Granted. Full leads directory loaded.');
    } else {
      setAuthError('Access Denied: Invalid Security Clearance PIN.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(STORAGE_AUTH_KEY);
    setIsAuthenticated(false);
    setPinInput('');
  };

  const toggleContacted = (leadId, autoMark = true) => {
    setContactedMap((prev) => {
      const next = { ...prev };
      if (next[leadId]) {
        if (!autoMark) delete next[leadId];
      } else {
        next[leadId] = {
          contactedAt: new Date().toISOString(),
          dateFormatted: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
        };
      }
      localStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(next));
      return next;
    });
  };

  const toggleStar = (leadId) => {
    setStarredSet((prev) => {
      const next = new Set(prev);
      if (next.has(leadId)) {
        next.delete(leadId);
      } else {
        next.add(leadId);
      }
      localStorage.setItem(STORAGE_STARS_KEY, JSON.stringify(Array.from(next)));
      return next;
    });
  };

  // Precomputed Clean Boutique (1/domain) slices
  const cleanAttorneysSlice = useMemo(
    () => getCleanBoutiqueSlice(leadsData.attorneys, false),
    [leadsData.attorneys]
  );

  const cleanFirmsSlice = useMemo(
    () => getCleanBoutiqueSlice(leadsData.firms, true),
    [leadsData.firms]
  );

  // Combined unique clean boutique firms across both tabs (for accurate executive HUD count)
  const combinedCleanBoutiqueCount = useMemo(() => {
    const combined = [
      ...leadsData.attorneys.map((a) => ({ ...a, _isFirm: false })),
      ...leadsData.firms.map((f) => ({ ...f, _isFirm: true }))
    ];
    const t1 = new Set();
    const t2 = new Set();
    for (const item of combined) {
      const email = (item.email || '').trim().toLowerCase();
      const dom = getLeadDomain(item);
      const person = item._isFirm ? (item.managingPartner || '') : (item.name || '');
      if (!email || !dom || BIGLAW_DOMAINS.has(dom) || ROLE_EMAIL_REGEX.test(email)) continue;
      if (FOREIGN_URL_REGEX.test(item.website || '')) continue;
      if (!TRANSACTIONAL_SPECIALTY_REGEX.test(item.specialty || '')) continue;
      if (isMessyScrapedName(person) || !doesNameMatchEmail(person, email)) continue;
      const title = item.title || '';
      if (TIER1_TITLE_REGEX.test(title)) t1.add(dom);
      else if (TIER2_TITLE_REGEX.test(title)) t2.add(dom);
    }
    for (const d of t1) t2.delete(d);
    return t1.size + t2.size;
  }, [leadsData.attorneys, leadsData.firms]);

  const activeCreatorsCount = useMemo(
    () => leadsData.creators.filter((c) => c.wave !== 'skip_paid').length,
    [leadsData.creators]
  );

  // Helper to extract clean first name
  const extractCleanFirstName = (fullName) => {
    if (!fullName || typeof fullName !== 'string') return 'Counsel';
    const clean = fullName.replace(/^(Mr\.|Mrs\.|Ms\.|Dr\.|Hon\.|Attorney)\s+/i, '').trim();
    const parts = clean.split(/[\s,]+/).filter(Boolean);
    if (!parts.length) return 'Counsel';
    let candidate = parts[0].replace(/[^a-zA-Z]/g, '');
    if (candidate.length <= 1 && parts.length > 1) {
      candidate = parts[1].replace(/[^a-zA-Z]/g, '');
    }
    if (!candidate || candidate.length < 2) return 'Counsel';
    return candidate.charAt(0).toUpperCase() + candidate.slice(1).toLowerCase();
  };

  const formatSpecialtyShort = (specialty) => {
    if (!specialty) return 'transactional';
    if (/M&A/i.test(specialty)) return 'M&A and corporate';
    if (/IP & Technology/i.test(specialty)) return 'IP and technology contracts';
    if (/Real Estate/i.test(specialty)) return 'commercial real estate';
    if (/Employment/i.test(specialty)) return 'employment agreements';
    return 'transactional';
  };

  // Generate Strict Plain-Text Email Content (Clean signature with email, zero hidden unicode chars)
  const generateEmailData = (lead, type, overrideAngle) => {
    const isCreator = type === 'creators';
    const isAttorney = type === 'attorneys';
    const fullName = isCreator ? lead.name : (isAttorney ? lead.name : (lead.managingPartner || 'Counsel'));
    const firstName = extractCleanFirstName(fullName);
    const firmName = isCreator ? lead.firm : (isAttorney ? lead.firm : lead.name);
    const email = lead.email;
    const angle = overrideAngle || selectedAngle;
    const signatureEmail = (autoSendConfig?.replyTo || autoSendConfig?.smtpEmail || 'support@nexus-os.store').trim();
    const addressBlock = mailingAddress.trim() ? `\n${mailingAddress.trim()}` : '';
    const signatureBlock = `Mohammed Qaraman\nFounder, Nexus ContractGuard\n${signatureEmail}${addressBlock}`;
    const signatureWithSite = `Mohammed Qaraman\nFounder, Nexus ContractGuard\n${signatureEmail} | nexus-os.store${addressBlock}`;

    let subject = '';
    let body = '';

    if (isCreator) {
      const wave = lead.wave || 'wave1_partner';
      const isTeamInbox = /(Team|Network|Editorial)$/i.test((fullName || '').trim()) || fullName.includes('&');
      const greeting = isTeamInbox ? `Hi ${fullName},` : `Hi ${firstName},`;

      if (angle === 'orig_15sec' || angle === 'orig_aba' || angle === 'orig_roi') {
        // ORIGINAL CREATOR PARTNERSHIP PROPOSAL (Restored alongside)
        const formalGreeting = `Dear ${(fullName || 'Partner').trim()},`;
        subject = `Partnership Proposal for ${firmName} — Complimentary License & 40-50% Revenue Share`;
        body = `${formalGreeting}

I hope this message finds you well. Thank you for the consistently thoughtful education and practical insight you bring to the legal profession through ${firmName}. Because practitioners look to voices they trust before adopting any new legal tool, I wanted to share a partnership proposal with you respectfully.

We built Nexus ContractGuard — a 100% browser-local, air-gapped contract audit and drafting suite engineered strictly for ABA Model Rule 1.6 confidentiality (all processing occurs in local RAM with zero cloud uploads):
- 15-Second Forensic Review: Detects broken cross-references, missing exhibits, financial mismatches, and liability-cap vs. indemnity traps locally
- 12 AmLaw 100 U.S. Precedent Templates: Editable Word (.docx) & PDF agreements with state-specific statutory riders (CA/TX/NY/FL)
- Transparent Lifetime Licensing: One-time $199 Solo / $299 5-Seat Firm license with zero recurring SaaS subscriptions

Proposed Collaboration Terms:
1. Complimentary Review License: I would be pleased to send you a full lifetime key immediately so you can audit the tool yourself (including verifying in your browser Network Tab that zero bytes leave your machine). There is no pressure or obligation to cover it unless it earns your confidence.
2. Creator Revenue Share: If you choose to recommend or review it for ${firmName}'s audience, we provide a dedicated 40%-50% affiliate share ($80-$150 per lifetime license).

You are also welcome to inspect the live sandbox without signing up at:
nexus-os.store/demo

May I send over a complimentary lifetime license key for your evaluation? Thank you very much for your time and consideration.

With sincere respect,
${signatureWithSite}`;
        return { name: fullName, firstName, firmName, email, subject, body, wave };
      }

      if (angle === 'short_trap' || angle === 'short_aba' || angle === 'short_roi') {
        // SHORT CREATOR PITCH (Respects Wave 2 zero-affiliate rule)
        if (wave === 'wave2_editorial') {
          subject = `quick demo tip: offline contract audit tool (runs with Wi-Fi off)`;
          body = `${greeting}

I built a 100% browser-local contract audit tool for solo/boutique attorneys ($199 one-time, zero cloud, zero LLM APIs) that still audits a .docx after you turn Wi-Fi physically off.

It flags traps like a $50k liability cap overriding a $5M indemnity or UCC 3-114 word-vs-number typos in seconds.

Happy to send a complimentary review key or a 45-second Wi-Fi-off screen clip for ${firmName} — zero strings attached.

Best,
${signatureWithSite}`;
        } else {
          subject = `free offline contract audit key for ${firmName}?`;
          body = `${greeting}

I built ContractGuard — a 100% browser-local contract QA tool for solo/boutique lawyers ($199 one-time, works with Wi-Fi off, zero cloud uploads) that catches liability-cap vs. indemnity traps and broken citations in seconds.

Would you like a free lifetime key to test it yourself? If you like it, we also offer a 40-50% lifetime partner share ($80-$150/sale) for ${firmName}'s audience — zero obligation.

Live no-signup sandbox: nexus-os.store/demo

Best,
${signatureWithSite}`;
        }
        return { name: fullName, firstName, firmName, email, subject, body, wave };
      }

      if (wave === 'wave2_editorial') {
        // WAVE 2 EDITORIAL JOURNALISTS (Bob Ambrogi, Richard Tromans) — pure editorial pitch only
        if (angle === 'followup_d3' || angle === 'followup_d7' || angle === 'followup_d14') {
          subject = `Re: story/demo pitch: contract audit tool that runs with Wi-Fi turned off`;
          body = `${greeting}

Quick bump in case this got buried — happy to send a complimentary review key or a 45-second screen capture showing Chrome's Network tab at 0 bytes with Airplane Mode on while auditing a defective .docx.

Zero strings attached, and thanks for your coverage of the space.

Best,
${signatureBlock}`;
        } else {
          subject = `story/demo pitch: contract audit tool that runs with Wi-Fi turned off`;
          body = `${greeting}

Given all the debate around ABA Model Rule 1.6 and cloud legal AI wrappers, I built the opposite: a deterministic, in-RAM contract audit studio for solo and boutique lawyers ($199 one-time, zero cloud, zero LLM API calls) that keeps working after you turn Wi-Fi physically off.

It checks closing drafts locally for cross-clause traps like a $50k aggregate liability cap quietly overriding a $5M indemnity, UCC 3-114 word-vs-number discrepancies, and broken section cross-references.

Happy to send a complimentary review key (or a 45-second Wi-Fi-off Chrome DevTools screen capture) if you would like to stress-test it for ${firmName}. No strings attached.

Best,
${signatureBlock}`;
        }
        return { name: fullName, firstName, firmName, email, subject, body, wave };
      }

      if (wave === 'wave3_community') {
        // WAVE 3 SMALL-FIRM COMMUNITIES & TEARDOWN CHANNELS
        if (angle === 'followup_d3' || angle === 'followup_d7' || angle === 'followup_d14') {
          subject = `Re: live offline contract-trap teardown for ${firmName}?`;
          body = `${greeting}

Quick follow-up — would a free 15-minute live "Wi-Fi-Off Contract Trap Teardown" or a complimentary review key for your team be useful for ${firmName}'s audience? Happy to send a 45-second clip first.

Best,
${signatureBlock}`;
        } else {
          subject = `live offline contract-trap teardown for ${firmName}?`;
          body = `${greeting}

I follow ${firmName}'s practical work for independent attorneys and built a 100% browser-local contract QA tool engineered to support ABA Model Rule 1.6 confidentiality (all parsing runs locally in RAM — you can turn Wi-Fi off before dropping a .docx).

It catches deterministic closing defects in under a second (like a $50k liability cap gutting a $5M indemnity or UCC 3-114 word-vs-digit typos) for a one-time $199/$299 lifetime license instead of recurring SaaS fees.

Would you be open to a complimentary review key for your team — or co-hosting a free "Contract Trap Teardown" resource for ${firmName} members? No obligation unless it earns your trust.

Best,
${signatureBlock}`;
        }
        return { name: fullName, firstName, firmName, email, subject, body, wave };
      }

      if (wave === 'skip_paid') {
        // PAID SPONSORSHIP / ENTERPRISE DESK (kept neutral in case user overrides)
        subject = `zero-cloud contract QA tool for solo/boutique counsel`;
        body = `${greeting}

Note: This contact is flagged as Skip in the $0 sprint (paid sponsorship or enterprise desk).

If reaching out later, request their editorial/directory submission guidelines rather than pitching an unpaid affiliate split.

Best,
${signatureBlock}`;
        return { name: fullName, firstName, firmName, email, subject, body, wave };
      }

      // WAVE 1 PRIORITY SOLO/CONTRACT EDUCATORS & YOUTUBERS (Free key + co-branded Trap Audit + optional 40-50% Whop partner share)
      if (angle === 'followup_d3' || angle === 'followup_d7' || angle === 'followup_d14') {
        subject = `Re: free offline contract trap tool for ${firmName} readers?`;
        body = `${greeting}

Quick bump on this — happy to send over a 45-second screen recording showing it catch a $5M indemnity / $50k cap conflict with Wi-Fi turned off, plus a free lifetime key to test yourself. Worth a look?

Best,
${signatureBlock}`;
      } else {
        subject = `free offline contract trap tool for ${firmName} readers?`;
        body = `${greeting}

I follow ${firmName}'s practical work for independent attorneys and built a 100% browser-local contract audit tool for solo and boutique counsel — zero cloud uploads, works with Wi-Fi physically turned off, and catches deterministic traps like a $50k liability cap gutting a $5M indemnity or UCC 3-114 word-vs-number typos in under a second. One-time $199/$299 lifetime license (no SaaS subscription).

Would you like a free lifetime key to tear it apart yourself (Chrome DevTools Network tab open, Wi-Fi off)? If it earns your trust, I would love to co-brand a free "Contract Trap Audit" for ${firmName} readers and set you up on a 40-50% lifetime Whop partner share ($80-$150/sale) — zero obligation if it is not a fit.

Best,
${signatureBlock}`;
      }
      return { name: fullName, firstName, firmName, email, subject, body, wave };
    }

    // ATTORNEY & BOUTIQUE FIRM OUTREACH
    const specialtyLabel = formatSpecialtyShort(lead.specialty);
    const isVerifiedManagingOrFounding = /Managing Partner|Founding Partner|Principal Attorney/i.test(lead.title || '');
    const firmLeadLine = isVerifiedManagingOrFounding
      ? `Saw your ${specialtyLabel} practice at ${firmName}.`
      : `Saw your ${specialtyLabel} work at ${firmName}.`;

    if (angle === 'followup_d3') {
      subject = `Re: offline contract check (no cloud)`;
      body = `Hi ${firstName},

Quick bump on this — happy to send over the 45-second Wi-Fi-off clip if you want to see how it catches cap-vs-indemnity conflicts locally. No pitch.

Best,
${signatureBlock}`;
    } else if (angle === 'followup_d7') {
      subject = `Re: offline contract check (no cloud)`;
      body = `Hi ${firstName},

Last note before I get out of your inbox. Most solo and boutique counsel I speak with assume "local" still phones home to an API; the 45-second clip shows Chrome's Network tab at 0 bytes with Airplane Mode on while auditing a .docx. Want me to send it?

Best,
${signatureBlock}`;
    } else if (angle === 'followup_d14') {
      subject = `Re: offline contract check (no cloud)`;
      body = `Hi ${firstName},

Assuming your current contract review workflow has this covered, so I will close the loop here. Reach out anytime if you ever want a zero-cloud second set of eyes on closing drafts.

Best,
${signatureBlock}`;
    } else if (angle === 'short_trap') {
      // SHORT COLD EMAIL 1: HIDDEN LIABILITY TRAP (~65 words, crisp & email-ready)
      if (isAttorney) {
        subject = `quick check on ${firmName} closing drafts`;
        body = `Hi ${firstName},

Late-night redlines make it easy to miss a $50k liability cap quietly overriding a $5M indemnity or a $250k vs. $205k typo.

I built ContractGuard — a 100% offline browser tool (runs in local RAM with Wi-Fi off, zero cloud uploads) that flags those closing traps in seconds. One-time $199 lifetime license, no subscription.

Free 3-audit sandbox (no signup): nexus-os.store/demo

Worth a 30-second look?

Best,
${signatureWithSite}
(Not relevant? Reply "pass" anytime.)`;
      } else {
        subject = `offline contract QA for ${firmName}`;
        body = `Hi ${firstName},

Manual redlines under deadline pressure often miss cross-clause traps — like a $50k aggregate cap gutting a $5M indemnity or broken section citations.

ContractGuard audits closing drafts 100% locally in browser RAM (zero cloud uploads, supports ABA Rule 1.6) and exports Word (.docx) fix riders in seconds. One-time $299 covers a 5-seat suite at ${firmName} — no annual renewals.

Instant no-signup test: nexus-os.store/demo

Open to a 30-second look?

Best,
${signatureWithSite}
(Not relevant? Reply "pass" anytime.)`;
      }
    } else if (angle === 'short_aba') {
      // SHORT COLD EMAIL 2: ZERO-CLOUD ABA RULE 1.6 (~62 words)
      if (isAttorney) {
        subject = `offline alternative to cloud contract AI`;
        body = `Hi ${firstName},

With state bars warning attorneys about client data in cloud AI tools, I built the opposite: ContractGuard runs 100% inside browser RAM — flip Wi-Fi off and it still audits a .docx in seconds.

Zero servers, zero LLM APIs, one-time $199 lifetime license.

Try it offline (no signup): nexus-os.store/demo

Want a quick 45-second Wi-Fi-off demo clip?

Best,
${signatureWithSite}
(Not relevant? Reply "pass" anytime.)`;
      } else {
        subject = `zero-cloud ABA Rule 1.6 contract review for ${firmName}`;
        body = `Hi ${firstName},

State bar ethics panels are cracking down on associates pasting client drafts into cloud AI tools.

ContractGuard runs 100% locally in workstation RAM — flip Wi-Fi off and it still flags liability-cap traps, missing exhibits, and numeric mismatches in seconds. One-time $299 covers 5 seats at ${firmName}, forever.

Test a sample draft (no signup): nexus-os.store/demo

Worth a quick look?

Best,
${signatureWithSite}
(Not relevant? Reply "pass" anytime.)`;
      }
    } else if (angle === 'short_roi') {
      // SHORT COLD EMAIL 3: $199 / $299 ONE-TIME VS SAAS (~62 words)
      if (isAttorney) {
        subject = `$199 one-time vs $1,800/yr contract review`;
        body = `Hi ${firstName},

Most contract review tools charge solo attorneys $1,800+/year and upload privileged drafts to the cloud.

ContractGuard is a one-time $199 lifetime license that runs 100% offline in browser RAM — catching liability cap overrides, numeric typos, and broken citations in seconds, plus 1-click Word (.docx) fix riders.

Test it free (no card or signup): nexus-os.store/demo

Worth a quick spin?

Best,
${signatureWithSite}
(Not relevant? Reply "pass" anytime.)`;
      } else {
        subject = `$299 one-time (5 seats) for ${firmName} contract QA`;
        body = `Hi ${firstName},

Instead of paying $1,500-$2,500/year per seat for cloud legal tools, ContractGuard gives ${firmName} a 5-attorney lifetime license for a single $299 payment.

It runs 100% locally in RAM (zero cloud uploads), audits closing drafts in seconds, and exports partner-ready Word (.docx) riders and PDF certificates.

No-signup test sandbox: nexus-os.store/demo

Open to trying it on a redacted draft?

Best,
${signatureWithSite}
(Not relevant? Reply "pass" anytime.)`;
      }
    } else if (angle === 'orig_15sec') {
      // ORIGINAL ANGLE 1: 15-SECOND CLOSING AUDIT (Restored alongside)
      if (isAttorney) {
        subject = `quick question re: hidden liability shifts in closing drafts`;
        body = `Hi ${firstName},

When an opposing counsel subtly slips a unilateral indemnity expansion or an uncarved consequential damages waiver into a 45-page closing revision at 11 PM, traditional redlines often bury it.

We built ContractGuard to catch what human eyes miss under closing fatigue: an air-gapped forensic engine that flags cross-clause liability shifts, broken citations, and exhibit mismatches in 15 seconds.

100% Local in your workstation RAM — zero cloud telemetry, strictly engineered for ABA Model Rule 1.6 confidentiality. No client data ever touches an external server or LLM.

Instead of recurring $1,800/yr enterprise subscriptions, we offer a single lifetime perpetual license ($199).

Test a sample agreement in our zero-network sandbox (no signup or card needed):
nexus-os.store/demo

Would you be opposed to a 30-second run before your next closing?

Best regards,
${signatureWithSite}
ABA Model Rule 1.6 Aligned | 100% Local In-RAM`;
      } else {
        subject = `subpoena-proof agreement audits & associate redline risks at ${firmName}`;
        body = `Hi ${firstName},

State bar ethics panels nationwide are actively scrutinizing client confidentiality leaks caused by associates pasting sensitive draft agreements into cloud-hosted tools.

At the same time, manual review of complex commercial indemnities and cross-default clauses remains one of the largest unbilled cost centers for transactional teams.

We engineered ContractGuard Enterprise as an on-premise, air-gapped audit engine for boutique practices:
- 15-Second Forensic Diligence: Scans 50-page agreements for hidden cross-clause liability transfers and missing schedules.
- Absolute Privilege Shield: Executes 100% in browser RAM. Zero network traffic, zero third-party subpoena risk.
- Court-Ready Deliverables: 1-click Word (.docx) amendment riders + partner diligence certificates.

We replace $2,000/yr per-seat subscriptions with a 5-Attorney Firm Suite for a one-time $299 lifetime license.

Run a test audit in our instant sandbox (no registration):
nexus-os.store/demo

Open to a 1-minute test to see how it shields ${firmName}'s deal velocity?

Best regards,
${signatureWithSite}
ABA Model Rule 1.6 Aligned | Zero Network Transmission`;
      }
    } else if (angle === 'orig_aba') {
      // ORIGINAL ANGLE 2: ABA MODEL RULE 1.6 (Restored alongside)
      if (isAttorney) {
        subject = `state bar cloud AI warning & ${firmName}`;
        body = `Hi ${firstName},

With state bar ethics committees nationwide issuing formal warnings regarding client data leaks into public cloud AI, transactional counsel face an exhausting dilemma:

Either spend late nights manually cross-referencing multi-version indemnification clauses and defined terms, or risk privileged client exposure on third-party cloud servers.

We engineered ContractGuard to eliminate this ABA Model Rule 1.6 conflict entirely: an air-gapped forensic audit engine that runs 100% locally in your browser RAM with zero network transmission. No client data ever touches an external server, remote API, or LLM.

It audits 40-page agreements in 15 seconds across 4 forensic engines, catches numerical mismatches and broken cross-references, and exports court-ready Word (.docx) amendment riders and signed Pre-Signing Diligence Certificates (.pdf).

Instead of recurring $1,800/year subscriptions, we offer a single lifetime perpetual license ($199) with all upcoming feature releases included forever.

Test a sample agreement in our zero-network sandbox (no signup or card needed):
nexus-os.store/demo

Would you be opposed to a 60-second test to see how it flags cross-clause shifts before your next closing?

Best regards,
${signatureWithSite}
ABA Model Rule 1.6 Aligned | 100% Local In-RAM`;
      } else {
        subject = `firm-wide ABA Model Rule 1.6 compliance & review efficiency at ${firmName}`;
        body = `Hi ${firstName},

Ensuring that associates review complex commercial agreements under strict ABA Model Rule 1.6 confidentiality has become a critical liability priority at ${firmName}.

With state bar advisories nationwide warning firms about third-party subpoena risks and cloud LLM data retention, associates who quietly paste client drafts into web tools create severe malpractice and privilege waiver exposure.

We engineered ContractGuard specifically for boutique transactional practices: an on-premise, zero-network forensic audit engine. It empowers your transactional team to catch broken citations, missing exhibits, and hidden liability shifts in 15 seconds — running 100% locally in workstation RAM with zero external server connection.

Unlike legacy enterprise platforms that charge $1,800/year per seat, we provide a 5-Attorney Law Firm Suite for a single one-time payment of $299, with all upcoming engine updates and statutory codex upgrades included forever.

Every audit generates an AmLaw 100 Pre-Signing Diligence Certificate (.pdf) and an editable Word (.docx) amendment rider for partner sign-off.

Your team can test our live offline sandbox with any redacted agreement (no signup or card required):
nexus-os.store/demo

Would you be open to seeing how our air-gapped forensic radar protects ${firmName}'s client privilege while accelerating review speed?

Best regards,
${signatureWithSite}
ABA Model Rule 1.6 Aligned | Zero Network Transmission`;
      }
    } else if (angle === 'orig_roi') {
      // ORIGINAL ANGLE 3: ANTI-SAAS $199/$299 ROI (Restored alongside)
      if (isAttorney) {
        subject = `eliminating $1,800/yr contract software fees for ${firmName}`;
        body = `Hi ${firstName},

Most legal tech vendors charge transactional solo attorneys $150 to $200 every single month ($1,800+/year) — only to route your confidential client drafts through third-party cloud servers with annual price hikes.

We built ContractGuard with an anti-SaaS philosophy: a one-time perpetual lifetime license ($199) that runs 100% locally in your workstation RAM with zero cloud telemetry.

What you get:
- 15-Second Forensic Diligence: Audits 40-page agreements for broken cross-references, missing exhibits, and numerical discrepancies.
- Court-Ready Deliverables: Instant 1-click Microsoft Word (.docx) amendment rider export + signed Pre-Signing Diligence Certificate (.pdf) for client closing binders.
- Continuous Evolution Included: All future statutory rules, engine upgrades, and feature releases are included forever with zero monthly renewals.
- 100% Air-Gapped Security: Engineered to support ABA Model Rule 1.6 confidentiality standards nationwide.

Take the 15-second test drive right now (zero friction, no account, no credit card):
nexus-os.store/demo

Worth a quick test to see if it can replace your recurring contract review tools?

Best regards,
${signatureWithSite}
ABA Model Rule 1.6 Aligned | 100% Local In-RAM`;
      } else {
        subject = `eliminating recurring transactional software seat costs at ${firmName}`;
        body = `Hi ${firstName},

Between Lexis, Thomson Reuters, and emerging cloud AI vendors charging $1,500-$2,500 per attorney annually, boutique firm transactional software budgets have gotten out of hand.

ContractGuard provides an enterprise-grade alternative: a 5-Attorney Law Firm Suite for a single one-time payment of $299. No subscriptions, no per-seat annual renewals, and continuous engine evolution with all future feature releases included forever.

How it protects ${firmName}:
1. 100% Air-Gapped: Runs in local workstation RAM. Zero network transmission means strong support for ABA Model Rule 1.6 and zero cloud discovery subpoena risk.
2. 15-Second Forensic QC: Audits complex agreements for broken cross-references, undefined capitalized terms, and hidden cross-clause liability shifts before partner sign-off.
3. Partner-Ready Deliverables: Instant 1-click Microsoft Word (.docx) amendment rider export + signed Pre-Signing Diligence Certificates (.pdf) for client closing binders.

Your transactional team can run a live 15-second test drive right now (zero signup, zero card):
nexus-os.store/demo

Open to seeing how ${firmName} can eliminate recurring contract review fees while upgrading turnaround speed?

Best regards,
${signatureWithSite}
ABA Model Rule 1.6 Aligned | Zero Network Transmission`;
      }
    } else if (angle === 'teardown') {
      // FRAMEWORK B: FREE ANONYMIZED CLOSING-DRAFT TEARDOWN (Zero Links on Email 1)
      subject = `${firmName} — quick contract QA idea`;
      body = `Hi ${firstName},

${firmLeadLine}

I am testing a local, zero-cloud contract QA checker engineered to support ABA Model Rule 1.6 confidentiality. It flags deterministic closing defects in under a second — like a $50k aggregate cap quietly overriding a $5M indemnity, UCC 3-114 word-vs-number typos, and missing exhibits — without uploading files to any server or LLM.

If you have an old redacted/anonymized agreement, I would be glad to send you a 1-page sample defect checklist or a no-signup test link you can run offline yourself. Worth a quick look?

Best,
${signatureBlock}
(Not relevant? Reply "pass" anytime and I will not follow up.)`;
    } else {
      // FRAMEWORK A (DEFAULT): THE 45-SECOND WI-FI-OFF TEST (Zero Links on Email 1)
      subject = `offline contract check (no cloud)`;
      body = `Hi ${firstName},

Quick question — with state bars scrutinizing cloud AI under Rule 1.6, how are you handling last-minute sanity checks on closing drafts (mismatched dollar figures, liability caps that quietly override indemnities, broken section refs)?

I built a small deterministic tool that runs 100% inside browser RAM — you can literally flip Wi-Fi OFF before dropping a .docx and watch 0 bytes leave your machine.

Mind if I send a 45-second screen recording of it catching a $5M indemnity / $50k cap conflict offline?

Best,
${signatureBlock}
(Not relevant? Just reply "pass" and I will not follow up.)`;
    }

    return { name: fullName, firstName, firmName, email, subject, body };
  };

  // Normalized email set across BOTH contactedMap and permanent sentLedger (prevents duplicates across all tabs)
  const contactedEmailSet = useMemo(() => {
    const set = new Set(Object.keys(sentLedger.emails || {}));
    Object.values(contactedMap).forEach((rec) => {
      if (rec?.email) set.add(String(rec.email).trim().toLowerCase());
    });
    const allLists = [...leadsData.attorneys, ...leadsData.firms, ...leadsData.creators];
    for (const row of allLists) {
      if (contactedMap[row.id] && row.email) {
        set.add(String(row.email).trim().toLowerCase());
      }
    }
    return set;
  }, [contactedMap, sentLedger, leadsData]);

  // Permanently record a sent email + firm domain to prevent duplicate sending forever
  const recordSentEmail = (leadId, rawEmail, subject = '') => {
    const cleanEmail = String(rawEmail || '').trim().toLowerCase();
    if (!cleanEmail) return;
    const domain = cleanEmail.includes('@') ? cleanEmail.split('@')[1] : '';
    setSentLedger((prev) => {
      const next = {
        emails: {
          ...(prev.emails || {}),
          [cleanEmail]: { sentAt: new Date().toISOString(), leadId, subject: String(subject).slice(0, 120) }
        },
        domains: {
          ...(prev.domains || {}),
          ...(domain ? { [domain]: cleanEmail } : {})
        }
      };
      saveSentLedger(next);
      return next;
    });
    toggleContacted(leadId, true);
  };

  // 1-Click Direct Auto-Send Action (via Built-In Site SMTP with Permanent Deduplication)
  const handleDirectAutoSend = async (lead, type, overrideAngle) => {
    const cleanEmail = String(lead.email || '').trim().toLowerCase();
    if (contactedEmailSet.has(cleanEmail) || sentLedger.emails?.[cleanEmail]) {
      showToast(`Duplicate blocked: ${cleanEmail} was already emailed previously.`);
      return;
    }
    if (!isAutoSendConfigured(autoSendConfig)) {
      showToast('Enter your Email & App Password in the Built-In Auto-Sender box above first.');
      return;
    }
    const activeAngle = overrideAngle || selectedAngle;
    const { name, email, subject, body } = generateEmailData(lead, type, activeAngle);
    setSendingLeadId(lead.id);
    const res = await sendEmailViaRelay(autoSendConfig, {
      action: 'send',
      to: cleanEmail,
      toName: name,
      subject,
      body
    });
    setSendingLeadId(null);
    if (res.ok) {
      recordSentEmail(lead.id, cleanEmail, subject);
      showToast(`Sent to ${name} <${cleanEmail}> from ${res.sender}!`);
    } else {
      showToast(`Send failed (${cleanEmail}): ${res.error}`);
    }
  };

  // 1-Click Gmail Action (Plain text compose, no Unicode LRM markers)
  const handleOpenGmail = (lead, type, overrideAngle) => {
    const activeAngle = overrideAngle || selectedAngle;
    const { name, email, subject, body } = generateEmailData(lead, type, activeAngle);
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&tf=1&hl=en&to=${encodeURIComponent(email)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(gmailUrl, '_blank');
    toggleContacted(lead.id, true);
    showToast(`Opened plain-text Gmail draft for ${name} & marked Contacted.`);
  };

  const handleOpenMailto = (lead, type, overrideAngle) => {
    const activeAngle = overrideAngle || selectedAngle;
    const { name, email, subject, body } = generateEmailData(lead, type, activeAngle);
    const mailtoUrl = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailtoUrl;
    toggleContacted(lead.id, true);
    showToast(`Opened mail client for ${name}.`);
  };

  const handleCopyTemplate = (lead, type, overrideAngle) => {
    const activeAngle = overrideAngle || selectedAngle;
    const { subject, body } = generateEmailData(lead, type, activeAngle);
    navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
    showToast(`Copied plain-text subject + body for ${lead.name || lead.managingPartner}.`);
  };

  // Base Dataset for Active Tab (respects Clean Boutique Filter)
  const activeDataset = useMemo(() => {
    if (activeTab === 'creators') {
      if (creatorWaveFilter === 'ALL') return leadsData.creators;
      if (creatorWaveFilter === 'ACTIVE') return leadsData.creators.filter((c) => c.wave !== 'skip_paid');
      return leadsData.creators.filter((c) => c.wave === creatorWaveFilter);
    }
    if (activeTab === 'attorneys') {
      return cleanBoutiqueOnly ? cleanAttorneysSlice : leadsData.attorneys;
    }
    return cleanBoutiqueOnly ? cleanFirmsSlice : leadsData.firms;
  }, [activeTab, cleanBoutiqueOnly, cleanAttorneysSlice, cleanFirmsSlice, leadsData, creatorWaveFilter]);

  // Locations Extract (Adaptive to selected Time Zone)
  const locationsList = useMemo(() => {
    let states = Array.from(new Set(activeDataset.map((d) => d.state || 'Other'))).sort();
    if (selectedTimeZone !== 'ALL' && US_TIME_ZONES[selectedTimeZone]) {
      const allowed = new Set(US_TIME_ZONES[selectedTimeZone].states);
      states = states.filter((s) => allowed.has(s));
    }
    return ['ALL', ...states];
  }, [activeDataset, selectedTimeZone]);

  // Filtered Leads
  const filteredLeads = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    return activeDataset.filter((item) => {
      const matchesSearch = !q || (
        (item.name && item.name.toLowerCase().includes(q)) ||
        (item.firm && item.firm.toLowerCase().includes(q)) ||
        (item.platform && item.platform.toLowerCase().includes(q)) ||
        (item.managingPartner && item.managingPartner.toLowerCase().includes(q)) ||
        (item.email && item.email.toLowerCase().includes(q)) ||
        (item.city && item.city.toLowerCase().includes(q)) ||
        (item.specialty && item.specialty.toLowerCase().includes(q)) ||
        (item.title && item.title.toLowerCase().includes(q))
      );

      const matchesTimeZone = selectedTimeZone === 'ALL' || (
        Boolean(US_TIME_ZONES[selectedTimeZone]?.states.includes(item.state))
      );

      const matchesLoc = selectedLocation === 'ALL' || item.state === selectedLocation;

      const isContacted = Boolean(contactedMap[item.id]) || contactedEmailSet.has(String(item.email || '').trim().toLowerCase());
      const isStarred = starredSet.has(item.id);

      let matchesStatus = true;
      if (statusFilter === 'CONTACTED') matchesStatus = isContacted;
      if (statusFilter === 'PENDING') matchesStatus = !isContacted;
      if (statusFilter === 'STARRED') matchesStatus = isStarred;

      return matchesSearch && matchesTimeZone && matchesLoc && matchesStatus;
    });
  }, [activeDataset, searchQuery, selectedTimeZone, selectedLocation, statusFilter, contactedMap, starredSet]);

  // Pagination Slice
  const totalPages = Math.ceil(filteredLeads.length / pageSize) || 1;
  const paginatedLeads = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLeads.slice(start, start + pageSize);
  }, [filteredLeads, currentPage, pageSize]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedTimeZone, selectedLocation, statusFilter, activeTab, cleanBoutiqueOnly, creatorWaveFilter]);

  // Export CSV (Exports currently active filtered/clean slice)
  const handleExportCSV = () => {
    const dataset = filteredLeads;
    const headers = activeTab === 'attorneys'
      ? ['ID', 'Name', 'Title', 'Firm', 'Email', 'City', 'State', 'Specialty', 'Status', 'ContactedAt', 'Website']
      : activeTab === 'creators'
        ? ['ID', 'Creator Name', 'Role', 'Channel / Outlet', 'Wave', 'Platform', 'Email', 'City', 'State', 'Focus', 'Status', 'ContactedAt', 'Website']
        : ['ID', 'Firm Name', 'Contact Name', 'Title', 'Email', 'City', 'State', 'Specialty', 'Status', 'ContactedAt', 'Website'];

    const rows = dataset.map((item) => {
      const isContacted = contactedMap[item.id];
      const status = isContacted ? 'Contacted' : 'Pending';
      const contactedAt = isContacted ? isContacted.contactedAt : '';

      if (activeTab === 'attorneys') {
        return [
          item.id,
          `"${item.name || ''}"`,
          `"${item.title || ''}"`,
          `"${item.firm || ''}"`,
          item.email,
          `"${item.city || ''}"`,
          item.state,
          `"${item.specialty || ''}"`,
          status,
          contactedAt,
          item.website
        ].join(',');
      } else if (activeTab === 'creators') {
        return [
          item.id,
          `"${item.name || ''}"`,
          `"${item.title || ''}"`,
          `"${item.firm || ''}"`,
          item.wave || '',
          `"${item.platform || ''}"`,
          item.email,
          `"${item.city || ''}"`,
          item.state,
          `"${item.specialty || ''}"`,
          status,
          contactedAt,
          item.website
        ].join(',');
      } else {
        return [
          item.id,
          `"${item.name || ''}"`,
          `"${item.managingPartner || ''}"`,
          `"${item.title || ''}"`,
          item.email,
          `"${item.city || ''}"`,
          item.state,
          `"${item.specialty || ''}"`,
          status,
          contactedAt,
          item.website
        ].join(',');
      }
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `nexus_outreach_${activeTab}_${cleanBoutiqueOnly ? 'clean_1perdomain' : 'raw'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported ${dataset.length} contacts to CSV.`);
  };

  // Real Dynamic Stats derived from live loaded datasets
  const totalDirectoryCount = leadsData.attorneys.length + leadsData.firms.length + leadsData.creators.length;
  const cleanSprintDenominator = combinedCleanBoutiqueCount + activeCreatorsCount;
  const progressDenominator = cleanBoutiqueOnly && cleanSprintDenominator > 0
    ? cleanSprintDenominator
    : (totalDirectoryCount || 1);
  const totalContactsCount = Object.keys(contactedMap).length;
  const progressPercent = Math.min(100, (totalContactsCount / progressDenominator) * 100);
  const remainingCount = Math.max(0, progressDenominator - totalContactsCount);
  const todayCount = Object.values(contactedMap).filter((c) => {
    const d = new Date(c.contactedAt);
    const now = new Date();
    return d.toDateString() === now.toDateString();
  }).length;

  // ----------------------------------------------------
  // LOCK SCREEN IF NOT AUTHENTICATED
  // ----------------------------------------------------
  if (!isAuthenticated) {
    return (
      <div dir="ltr" className="min-h-screen bg-[#030712] text-white flex items-center justify-center p-6 relative overflow-hidden font-sans">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-10 right-10 w-80 h-80 bg-cyan-500/10 rounded-full blur-[100px] pointer-events-none" />

        <div className="max-w-md w-full bg-[#0a0f1d]/90 backdrop-blur-2xl border border-white/10 rounded-3xl p-8 shadow-2xl relative z-10 text-center">
          <div className="w-16 h-16 mx-auto mb-6 rounded-2xl bg-gradient-to-tr from-emerald-500/20 to-cyan-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Shield className="w-8 h-8" />
          </div>

          <span className="inline-block px-3 py-1 rounded-full text-xs font-mono tracking-widest uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mb-3">
            Confidential Directive
          </span>

          <h1 className="text-2xl font-bold tracking-tight text-white mb-2">
            Nexus Executive War Room
          </h1>
          <p className="text-sm text-slate-400 mb-8 leading-relaxed">
            Deliverability-Safe Outreach Terminal for Nexus ContractGuard. Enter clearance PIN to proceed.
          </p>

          <form onSubmit={handlePinSubmit} className="space-y-4">
            <div className="relative">
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter Clearance PIN (Hint: 2026)"
                className="w-full bg-[#030712]/80 border border-white/15 focus:border-emerald-400 rounded-xl px-4 py-3 text-center text-lg tracking-widest text-emerald-300 placeholder:text-slate-600 focus:outline-none transition-all"
                autoFocus
              />
            </div>

            {authError && (
              <p className="text-xs text-rose-400 flex items-center justify-center gap-1.5 animate-pulse">
                <AlertCircle className="w-4 h-4" />
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-semibold tracking-wide shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Unlock className="w-4 h-4" />
              Unlock War Room
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-white/5 text-[11px] text-slate-500 font-mono">
            OPERATOR CLEARANCE ID: MOHAMMED-CHIEF-EXEC
          </div>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // LOADING STATE WHILE PARSING LEADS IN RAM
  // ----------------------------------------------------
  if (isLeadsLoading) {
    return (
      <div dir="ltr" className="min-h-screen bg-[#030712] text-white flex flex-col items-center justify-center p-6 relative overflow-hidden font-sans">
        <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-4 animate-pulse">
          <Loader2 className="w-8 h-8 animate-spin" />
        </div>
        <h2 className="text-xl font-bold tracking-tight text-white mb-2">Loading War Room Directory</h2>
        <p className="text-sm text-slate-400 font-mono">Loading verified U.S. Attorney, Law Firm &amp; Creator records into Local Memory...</p>
      </div>
    );
  }

  // ----------------------------------------------------
  // AUTHENTICATED WAR ROOM INTERFACE
  // ----------------------------------------------------
  return (
    <div dir="ltr" className="min-h-screen bg-[#030712] text-slate-100 font-sans selection:bg-emerald-500/30 selection:text-emerald-200">

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#0c1322] border border-emerald-500/40 text-emerald-300 px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 backdrop-blur-xl animate-in fade-in slide-in-from-bottom-4 duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* Top Mission Control Bar */}
      <header className="border-b border-white/10 bg-[#060a14]/80 backdrop-blur-xl sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4">

          {/* Brand & Real Counts */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-slate-950 font-bold shadow-md shadow-emerald-500/20">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold tracking-tight text-white">
                  Nexus Outreach War Room
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  Deliverability-Safe Mode
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {totalDirectoryCount.toLocaleString()} Total ({leadsData.attorneys.length.toLocaleString()} Attorneys · {leadsData.firms.length.toLocaleString()} Firms · {leadsData.creators.length} Creators) · {combinedCleanBoutiqueCount} Clean Boutique Firms (1/Domain)
              </p>
            </div>
          </div>

          {/* Quick HUD Metrics */}
          <div className="flex items-center gap-2 sm:gap-4 text-xs font-mono">
            {/* Daily Cap */}
            <div className={`border rounded-xl px-3 py-1.5 flex items-center gap-2.5 ${
              todayCount >= DAILY_TARGET
                ? 'bg-amber-950/50 border-amber-500/50'
                : 'bg-emerald-950/40 border-emerald-500/30'
            }`}>
              <Flame className="w-4 h-4 text-amber-400" />
              <div>
                <span className="text-slate-400 text-[10px] block">SAFE DAILY CAP</span>
                <span className={`font-bold ${todayCount >= DAILY_TARGET ? 'text-amber-300' : 'text-emerald-300'}`}>
                  {todayCount} / {DAILY_TARGET}
                </span>
              </div>
            </div>

            {/* Total Contacted */}
            <div className="bg-[#0b1324] border border-white/10 rounded-xl px-3 py-1.5 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <div>
                <span className="text-slate-400 text-[10px] block">
                  {cleanBoutiqueOnly ? 'CLEAN SPRINT TARGET' : 'TOTAL DIRECTORY'}
                </span>
                <span className="font-bold text-white">
                  {totalContactsCount.toLocaleString()} / {progressDenominator.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Export CSV */}
            <button
              onClick={handleExportCSV}
              className="bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-slate-200 px-3 py-2 rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
              title="Download CSV of currently filtered contacts"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>

            {/* Logout */}
            <button
              onClick={handleLogout}
              className="p-2 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
              title="Lock Session"
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* Deliverability & Reply-First Playbook Banner */}
        <div className="bg-gradient-to-r from-emerald-950/40 via-[#0a1220] to-cyan-950/30 border border-emerald-500/20 rounded-3xl p-6 relative overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" />
                War Room Outbound Command Center
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                {leadsData.attorneys.length.toLocaleString()} Attorneys · {leadsData.firms.length.toLocaleString()} Law Firms · {leadsData.creators.length} Creators
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Showing your full leads directory by default (<strong className="text-emerald-300">{(leadsData.attorneys.length + leadsData.firms.length + leadsData.creators.length).toLocaleString()} total contacts</strong>). You can optionally toggle <strong className="text-cyan-300">Clean Boutique Filter</strong> below anytime to narrow down to <strong className="text-emerald-300">{combinedCleanBoutiqueCount} clean transactional decision-makers (1 per firm)</strong>.
              </p>

              {/* Optional Footer Mailing Address Input */}
              <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-2">
                <label htmlFor="canspam-address" className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
                  Optional Footer Address:
                </label>
                <input
                  id="canspam-address"
                  type="text"
                  value={mailingAddress}
                  onChange={(e) => handleAddressChange(e.target.value)}
                  placeholder="Optional business/PO address (left blank = omitted cleanly from signature)"
                  className="flex-1 bg-[#030712]/80 border border-white/15 focus:border-emerald-400 rounded-lg px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Quick Progress Bar (Real Denominator) */}
            <div className="bg-[#030712]/70 border border-white/10 rounded-2xl p-4 min-w-[250px] space-y-3">
              <div className="flex justify-between items-center text-xs font-mono">
                <span className="text-slate-400">
                  {cleanBoutiqueOnly ? 'Clean Sprint Progress' : 'Directory Progress'}
                </span>
                <span className="text-emerald-400 font-bold">
                  {progressPercent.toFixed(1)}%
                </span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-emerald-500 to-teal-400 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                <span>{totalContactsCount.toLocaleString()} Sent</span>
                <span>{remainingCount.toLocaleString()} Remaining</span>
              </div>
            </div>
          </div>
        </div>

        {/* Built-In Auto-Sender (1 Email Account · Inside War Room) */}
        <WarRoomAutoSender
          filteredLeads={filteredLeads}
          activeTab={activeTab}
          selectedAngle={selectedAngle}
          contactedMap={contactedMap}
          contactedEmailSet={contactedEmailSet}
          sentLedger={sentLedger}
          todayCount={todayCount}
          generateEmailData={generateEmailData}
          onRecordSentEmail={recordSentEmail}
          onShowToast={showToast}
          config={autoSendConfig}
          onConfigChange={handleAutoSendConfigChange}
        />

        {/* Outreach Framework Selector */}
        <div className="p-3.5 rounded-2xl bg-[#081224] border border-emerald-500/30 shadow-lg space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse ml-1" />
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                Active Email Template:
              </span>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Signature Email: <span className="text-emerald-300">{(autoSendConfig?.replyTo || autoSendConfig?.smtpEmail || 'support@nexus-os.store').trim()}</span>
            </span>
          </div>

          {activeTab === 'creators' ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  setSelectedAngle('wifioff');
                  showToast('Creator Wave Auto-Routing Active (Wave 2 Press gets zero affiliate mention).');
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  selectedAngle === 'wifioff' || selectedAngle === 'teardown'
                    ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/30'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                Auto-Routed Pitch (By Wave)
              </button>
              <button
                onClick={() => {
                  setSelectedAngle('short_trap');
                  showToast('Switched to Short Creator Pitch (~65 words).');
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  selectedAngle.startsWith('short_')
                    ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/30'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                Short Creator Pitch
              </button>
              <button
                onClick={() => {
                  setSelectedAngle('orig_15sec');
                  showToast('Switched to Original Creator Partnership Proposal.');
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  selectedAngle.startsWith('orig_')
                    ? 'bg-indigo-400 text-slate-950 shadow-md shadow-indigo-400/30'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                Original Partnership Proposal
              </button>
              <button
                onClick={() => {
                  setSelectedAngle('followup_d3');
                  showToast('Switched to Creator Follow-Up.');
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  selectedAngle.startsWith('followup_')
                    ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/30'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                Day 5 Follow-Up
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* Row 1: Zero-Link Reply-First + Follow-Ups */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400/90 w-28 shrink-0">
                  Zero-Link &amp; Seq:
                </span>
                <button
                  onClick={() => {
                    setSelectedAngle('wifioff');
                    showToast('Framework A: 45-Second Wi-Fi-Off Test (Default · Clean Signature + Email)');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    selectedAngle === 'wifioff'
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/30'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  45s Wi-Fi-Off Test (Default)
                </button>
                <button
                  onClick={() => {
                    setSelectedAngle('teardown');
                    showToast('Framework B: Free Anonymized Closing-Draft Teardown');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    selectedAngle === 'teardown'
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/30'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Free Anonymized Teardown
                </button>
                <button
                  onClick={() => {
                    setSelectedAngle('followup_d3');
                    showToast('Switched to Day 3 Short Bump');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    selectedAngle === 'followup_d3'
                      ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/30'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Day 3 Bump
                </button>
                <button
                  onClick={() => {
                    setSelectedAngle('followup_d7');
                    showToast('Switched to Day 7 Proof Note');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    selectedAngle === 'followup_d7'
                      ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/30'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Day 7 Proof
                </button>
                <button
                  onClick={() => {
                    setSelectedAngle('followup_d14');
                    showToast('Switched to Day 14 Polite Breakup');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    selectedAngle === 'followup_d14'
                      ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/30'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Day 14 Breakup
                </button>
              </div>

              {/* Row 2: Short Marketing Cold Emails (Fast-Read) */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-400/90 w-28 shrink-0">
                  Short Emails:
                </span>
                <button
                  onClick={() => {
                    setSelectedAngle('short_trap');
                    showToast('Short Cold Email: Liability Cap Trap (~65 words)');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    selectedAngle === 'short_trap'
                      ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/30'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Short: Liability Trap
                </button>
                <button
                  onClick={() => {
                    setSelectedAngle('short_aba');
                    showToast('Short Cold Email: Zero-Cloud Rule 1.6 (~62 words)');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    selectedAngle === 'short_aba'
                      ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/30'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Short: Zero-Cloud Rule 1.6
                </button>
                <button
                  onClick={() => {
                    setSelectedAngle('short_roi');
                    showToast('Short Cold Email: $199/$299 Lifetime vs SaaS (~62 words)');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    selectedAngle === 'short_roi'
                      ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/30'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Short: $199 Lifetime vs SaaS
                </button>
              </div>

              {/* Row 3: Original Templates (Kept Alongside) */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-300/90 w-28 shrink-0">
                  Original Full:
                </span>
                <button
                  onClick={() => {
                    setSelectedAngle('orig_15sec');
                    showToast('Original Template: 15-Second Closing Audit');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    selectedAngle === 'orig_15sec'
                      ? 'bg-indigo-400 text-slate-950 shadow-md shadow-indigo-400/30'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Original: 15-Sec Audit
                </button>
                <button
                  onClick={() => {
                    setSelectedAngle('orig_aba');
                    showToast('Original Template: ABA Model Rule 1.6');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    selectedAngle === 'orig_aba'
                      ? 'bg-indigo-400 text-slate-950 shadow-md shadow-indigo-400/30'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Original: ABA Rule 1.6
                </button>
                <button
                  onClick={() => {
                    setSelectedAngle('orig_roi');
                    showToast('Original Template: Anti-SaaS Lifetime ROI');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    selectedAngle === 'orig_roi'
                      ? 'bg-indigo-400 text-slate-950 shadow-md shadow-indigo-400/30'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Original: Anti-SaaS ROI
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Navigation Tabs & Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex flex-wrap items-center gap-2 p-1 bg-white/5 border border-white/10 rounded-2xl">
            <button
              onClick={() => setActiveTab('creators')}
              className={`px-4 py-2.5 rounded-xl text-xs font-medium transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'creators'
                  ? 'bg-amber-400 text-slate-950 font-semibold shadow-md shadow-amber-400/20'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              Legal Creators &amp; Press
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                activeTab === 'creators' ? 'bg-slate-950/20 text-slate-950' : 'bg-amber-500/20 text-amber-300'
              }`}>
                {activeCreatorsCount} active / {leadsData.creators.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('attorneys')}
              className={`px-4 py-2.5 rounded-xl text-xs font-medium transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'attorneys'
                  ? 'bg-emerald-500 text-slate-950 font-semibold shadow-md shadow-emerald-500/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-4 h-4" />
              Attorneys Directory
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                activeTab === 'attorneys' ? 'bg-slate-950/20 text-slate-950' : 'bg-white/10 text-slate-300'
              }`}>
                {cleanBoutiqueOnly ? `${cleanAttorneysSlice.length} clean` : leadsData.attorneys.length.toLocaleString()}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('firms')}
              className={`px-4 py-2.5 rounded-xl text-xs font-medium transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'firms'
                  ? 'bg-emerald-500 text-slate-950 font-semibold shadow-md shadow-emerald-500/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Building2 className="w-4 h-4" />
              Law Firms Directory
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                activeTab === 'firms' ? 'bg-slate-950/20 text-slate-950' : 'bg-white/10 text-slate-300'
              }`}>
                {cleanBoutiqueOnly ? `${cleanFirmsSlice.length} clean` : leadsData.firms.length.toLocaleString()}
              </span>
            </button>
          </div>

          {/* Quick Filters */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Clean Boutique Filter Toggle (1 / Domain) for Attorneys & Firms */}
            {activeTab !== 'creators' ? (
              <button
                type="button"
                onClick={() => {
                  const next = !cleanBoutiqueOnly;
                  setCleanBoutiqueOnly(next);
                  showToast(
                    next
                      ? 'Clean Boutique Filter ON: 1 clean transactional decision-maker per non-BigLaw domain.'
                      : 'Clean Boutique Filter OFF: Showing full raw directory (watch out for duplicates & BigLaw).'
                  );
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-2 cursor-pointer ${
                  cleanBoutiqueOnly
                    ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300 shadow-sm shadow-emerald-500/10'
                    : 'bg-amber-500/10 border-amber-400/40 text-amber-300 hover:bg-amber-500/20'
                }`}
                title="Excludes 54 BigLaw domains, litigators, non-buyers, role emails, non-U.S. URLs, and name-email mismatches; deduplicates to max 1 contact per firm domain"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Clean Boutique Filter (1 / Domain): {cleanBoutiqueOnly ? 'ON' : 'OFF'}</span>
              </button>
            ) : (
              <select
                value={creatorWaveFilter}
                onChange={(e) => setCreatorWaveFilter(e.target.value)}
                className="bg-[#0b1324] border border-amber-500/30 text-amber-200 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-amber-400 cursor-pointer"
              >
                <option value="ACTIVE">Active $0 Sprint Waves (16)</option>
                <option value="wave1_partner">Wave 1 · Solo/Contract Partners (10)</option>
                <option value="wave2_editorial">Wave 2 · Editorial Press — No Affiliate (2)</option>
                <option value="wave3_community">Wave 3 · Communities &amp; Teardowns (4)</option>
                <option value="skip_paid">Skipped · Paid/Enterprise Desks (6)</option>
                <option value="ALL">All Creators &amp; Media (22)</option>
              </select>
            )}

            {/* Status Filter */}
            <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-xl p-1 text-xs">
              <button
                onClick={() => setStatusFilter('ALL')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                  statusFilter === 'ALL' ? 'bg-white/15 text-white font-medium' : 'text-slate-400 hover:text-white'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setStatusFilter('PENDING')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                  statusFilter === 'PENDING' ? 'bg-amber-500/20 text-amber-300 font-medium' : 'text-slate-400 hover:text-white'
                }`}
              >
                Pending
              </button>
              <button
                onClick={() => setStatusFilter('CONTACTED')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                  statusFilter === 'CONTACTED' ? 'bg-emerald-500/20 text-emerald-300 font-medium' : 'text-slate-400 hover:text-white'
                }`}
              >
                Contacted
              </button>
              <button
                onClick={() => setStatusFilter('STARRED')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                  statusFilter === 'STARRED' ? 'bg-yellow-500/20 text-yellow-300 font-medium' : 'text-slate-400 hover:text-white'
                }`}
              >
                Starred
              </button>
            </div>

            {/* Time Zone / Sending Windows (includes DE in EST) */}
            <select
              value={selectedTimeZone}
              onChange={(e) => {
                setSelectedTimeZone(e.target.value);
                setSelectedLocation('ALL');
              }}
              className="bg-[#0b1324] border border-white/15 text-slate-200 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-400 cursor-pointer"
            >
              <option value="ALL">All Time Zones / Windows</option>
              <option value="EST">
                EST · 3:30 - 5:00 PM (NY, DE, PA, FL...){activePalestineWindow === 'EST' ? ' [ACTIVE]' : ''}
              </option>
              <option value="CST">
                CST · 4:30 - 6:00 PM (TX, IL, MN...){activePalestineWindow === 'CST' ? ' [ACTIVE]' : ''}
              </option>
              <option value="MST">
                MST · 5:30 - 7:00 PM (CO, AZ, UT...){activePalestineWindow === 'MST' ? ' [ACTIVE]' : ''}
              </option>
              <option value="PST">
                PST · 6:30 - 8:00 PM (CA, WA, OR...){activePalestineWindow === 'PST' ? ' [ACTIVE]' : ''}
              </option>
            </select>

            {/* Location Select */}
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="bg-[#0b1324] border border-white/15 text-slate-200 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-400 cursor-pointer"
            >
              <option value="ALL">All Jurisdictions ({Math.max(0, locationsList.length - 1)})</option>
              {locationsList.filter((l) => l !== 'ALL').map((loc) => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Raw Directory Warning when Clean Filter is toggled OFF */}
        {activeTab !== 'creators' && !cleanBoutiqueOnly && (
          <div className="rounded-2xl bg-amber-950/30 border border-amber-500/30 px-4 py-3 text-xs text-amber-200 flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
            <span>
              Raw Directory Mode is active. Never email multiple people at the same firm domain or BigLaw/AmLaw firms — toggle <strong>Clean Boutique Filter (1 / Domain)</strong> back ON before sending.
            </span>
          </div>
        )}

        {/* Search Bar & Result Summary */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${activeTab === 'attorneys' ? 'attorneys' : activeTab === 'creators' ? 'legal creators & press' : 'law firms'} by name, firm, email, city...`}
              className="w-full bg-[#0a0f1d] border border-white/10 focus:border-emerald-500/50 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500 hover:text-slate-300"
              >
                ✕
              </button>
            )}
          </div>

          <div className="text-xs text-slate-400 font-mono w-full sm:w-auto text-right">
            Showing <span className="text-white font-bold">{paginatedLeads.length}</span> of{' '}
            <span className="text-white font-bold">{filteredLeads.length}</span> matches
          </div>
        </div>

        {/* ---------------------------------------------------- */}
        {/* LEADS TABLE                                          */}
        {/* ---------------------------------------------------- */}
        <div className="border border-white/10 rounded-2xl bg-[#080d1a]/80 backdrop-blur-xl overflow-hidden shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.02] text-slate-400 font-mono text-[11px] uppercase tracking-wider">
                  <th className="py-3.5 px-4 w-12 text-center">Status</th>
                  <th className="py-3.5 px-4">
                    {activeTab === 'attorneys' ? 'Attorney / Title' : activeTab === 'creators' ? 'Creator / Wave' : 'Law Firm / Specialty'}
                  </th>
                  <th className="py-3.5 px-4">
                    {activeTab === 'attorneys' ? 'Firm & Specialty' : activeTab === 'creators' ? 'Channel / Focus' : 'Decision-Maker & Title'}
                  </th>
                  <th className="py-3.5 px-4">Direct Email</th>
                  <th className="py-3.5 px-4">Location</th>
                  <th className="py-3.5 px-4 text-center">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {paginatedLeads.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      No matching records found. Try adjusting your search query or filters.
                    </td>
                  </tr>
                ) : (
                  paginatedLeads.map((item) => {
                    const isContacted = Boolean(contactedMap[item.id]) || contactedEmailSet.has(String(item.email || '').trim().toLowerCase());
                    const isStarred = starredSet.has(item.id);
                    const contactRecord = contactedMap[item.id];
                    const waveMeta = item.wave ? CREATOR_WAVE_META[item.wave] : null;

                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-white/[0.03] transition-colors ${
                          isContacted ? 'bg-emerald-950/[0.08]' : ''
                        }`}
                      >
                        {/* Status / Star / Checkbox */}
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => toggleStar(item.id)}
                              className={`p-1 rounded hover:bg-white/10 transition-colors cursor-pointer ${
                                isStarred ? 'text-amber-400' : 'text-slate-600 hover:text-slate-400'
                              }`}
                              title={isStarred ? 'Unstar' : 'Star high priority'}
                            >
                              <Star className={`w-3.5 h-3.5 ${isStarred ? 'fill-amber-400' : ''}`} />
                            </button>

                            <button
                              onClick={() => toggleContacted(item.id, false)}
                              className="cursor-pointer"
                              title={isContacted ? `Contacted on ${contactRecord?.dateFormatted || ''} - Click to toggle` : 'Mark as contacted'}
                            >
                              {isContacted ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                              ) : (
                                <div className="w-3.5 h-3.5 rounded-full border border-slate-600 hover:border-emerald-400 transition-colors" />
                              )}
                            </button>
                          </div>
                        </td>

                        {/* Name / Title or Firm Name */}
                        <td className="py-3.5 px-4">
                          {activeTab === 'attorneys' || activeTab === 'creators' ? (
                            <div>
                              <div className="font-medium text-white flex items-center gap-1.5 flex-wrap">
                                {item.name}
                                <a
                                  href={item.website}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-slate-500 hover:text-emerald-400"
                                  title="Open profile"
                                >
                                  <ExternalLink className="w-3 h-3 inline" />
                                </a>
                                {item._cleanTier === 1 && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                    Tier 1 DM
                                  </span>
                                )}
                                {item._cleanTier === 2 && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                                    Tier 2 Partner
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-slate-400 block">{item.title}</span>
                              {waveMeta && (
                                <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-mono border ${waveMeta.badgeClass}`}>
                                  {waveMeta.label}
                                </span>
                              )}
                            </div>
                          ) : (
                            <div>
                              <div className="font-medium text-white flex items-center gap-1.5 flex-wrap">
                                {item.name}
                                <a
                                  href={item.website}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-slate-500 hover:text-emerald-400"
                                  title="Open website"
                                >
                                  <ExternalLink className="w-3 h-3 inline" />
                                </a>
                                {item._cleanTier === 1 && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                    Tier 1 DM
                                  </span>
                                )}
                                {item._cleanTier === 2 && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                                    Tier 2 Partner
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-emerald-400/80 block">{item.specialty}</span>
                            </div>
                          )}
                        </td>

                        {/* Firm & Specialty or Decision-Maker */}
                        <td className="py-3.5 px-4">
                          {activeTab === 'creators' ? (
                            <div>
                              <span className="text-amber-300 block font-medium">{item.firm}</span>
                              <span className="text-[11px] text-slate-400 block">{item.platform} · {item.specialty}</span>
                            </div>
                          ) : activeTab === 'attorneys' ? (
                            <div>
                              <span className="text-slate-300 block">{item.firm}</span>
                              <span className="text-[11px] text-slate-400 block">{item.specialty}</span>
                            </div>
                          ) : (
                            <div>
                              <span className="text-white block font-medium">{item.managingPartner || 'Counsel'}</span>
                              <span className="text-[11px] text-slate-400 block">{item.title || 'Partner'}</span>
                            </div>
                          )}
                        </td>

                        {/* Email */}
                        <td className="py-3.5 px-4 font-mono text-[11px] text-slate-300">
                          <div className="flex items-center gap-1.5">
                            <span className="select-all">{item.email}</span>
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(item.email);
                                showToast(`Copied ${item.email}`);
                              }}
                              className="text-slate-500 hover:text-white p-0.5 rounded cursor-pointer"
                              title="Copy email address"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                        </td>

                        {/* Location */}
                        <td className="py-3.5 px-4 text-slate-400">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-white text-xs">{item.city || item.state}</span>
                            {item.state && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-white/5 border border-white/10 text-emerald-400 font-semibold">
                                {item.state}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Action Buttons */}
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDirectAutoSend(item, activeTab)}
                              disabled={sendingLeadId === item.id}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs tracking-wide shadow-md shadow-emerald-500/15 transition-all flex items-center gap-1 cursor-pointer"
                              title="Send automatically right now via Autopilot Relay"
                            >
                              {sendingLeadId === item.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Zap className="w-3 h-3" />
                              )}
                              <span>Auto</span>
                            </button>

                            <button
                              onClick={() => handleOpenGmail(item, activeTab)}
                              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-slate-200 font-semibold text-xs tracking-wide transition-all flex items-center gap-1 cursor-pointer"
                              title="Open manual plain-text Gmail compose tab"
                            >
                              <Send className="w-3 h-3 text-emerald-400" />
                              <span>Gmail</span>
                            </button>

                            <button
                              onClick={() => handleOpenMailto(item, activeTab)}
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                              title="Open in default mail client"
                            >
                              <Mail className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => handleCopyTemplate(item, activeTab)}
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                              title="Copy plain-text subject & body"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => setPreviewModalLead({ lead: item, type: activeTab })}
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                              title="Preview plain-text email draft"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          <div className="border-t border-white/10 px-4 py-3 flex items-center justify-between text-xs text-slate-400 bg-white/[0.01]">
            <div>
              Page <span className="text-white font-medium">{currentPage}</span> of{' '}
              <span className="text-white font-medium">{totalPages}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-white/10 hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-white/10 hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

      </main>

      {/* ---------------------------------------------------- */}
      {/* EMAIL PREVIEW MODAL                                  */}
      {/* ---------------------------------------------------- */}
      {previewModalLead && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0b1324] border border-white/15 rounded-3xl max-w-2xl w-full p-6 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-400">
                  Plain-Text Email Inspector (Zero Links · Zero Unicode Tricks)
                </span>
                <h3 className="text-lg font-bold text-white">
                  {previewModalLead.lead.name} ({previewModalLead.lead.firm || 'Law Firm'})
                </h3>
              </div>
              <button
                onClick={() => setPreviewModalLead(null)}
                className="text-slate-400 hover:text-white text-xl p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Angle Switcher inside Modal */}
            <div className="p-2.5 rounded-2xl bg-black/40 border border-white/10 mb-4 text-xs space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono text-slate-400 uppercase font-bold px-1">
                  Template:
                </span>
                {previewModalLead.type === 'creators' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setSelectedAngle('wifioff')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                        selectedAngle === 'wifioff' || selectedAngle === 'teardown'
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      Auto-Routed Pitch
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedAngle('short_trap')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                        selectedAngle.startsWith('short_')
                          ? 'bg-cyan-400 text-slate-950'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      Short Pitch
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedAngle('orig_15sec')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                        selectedAngle.startsWith('orig_')
                          ? 'bg-indigo-400 text-slate-950'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      Original Proposal
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedAngle('followup_d3')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                        selectedAngle.startsWith('followup_')
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      Day 5 Follow-Up
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setSelectedAngle('wifioff')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                        selectedAngle === 'wifioff'
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      45s Wi-Fi-Off
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedAngle('teardown')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                        selectedAngle === 'teardown'
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      Teardown
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedAngle('short_trap')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                        selectedAngle === 'short_trap'
                          ? 'bg-cyan-400 text-slate-950'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      Short: Trap
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedAngle('short_aba')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                        selectedAngle === 'short_aba'
                          ? 'bg-cyan-400 text-slate-950'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      Short: 1.6
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedAngle('short_roi')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                        selectedAngle === 'short_roi'
                          ? 'bg-cyan-400 text-slate-950'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      Short: ROI
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedAngle('orig_15sec')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                        selectedAngle === 'orig_15sec'
                          ? 'bg-indigo-400 text-slate-950'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      Orig: 15s
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedAngle('orig_aba')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                        selectedAngle === 'orig_aba'
                          ? 'bg-indigo-400 text-slate-950'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      Orig: 1.6
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedAngle('orig_roi')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                        selectedAngle === 'orig_roi'
                          ? 'bg-indigo-400 text-slate-950'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      Orig: ROI
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedAngle('followup_d3')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                        selectedAngle === 'followup_d3'
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      Day 3
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedAngle('followup_d7')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                        selectedAngle === 'followup_d7'
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      Day 7
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedAngle('followup_d14')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                        selectedAngle === 'followup_d14'
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      Day 14
                    </button>
                  </>
                )}
              </div>
            </div>

            {(() => {
              const { email, subject, body, wave } = generateEmailData(previewModalLead.lead, previewModalLead.type);
              const waveMeta = wave ? CREATOR_WAVE_META[wave] : null;
              return (
                <div className="space-y-4 text-xs">
                  {waveMeta && (
                    <div className={`p-2.5 rounded-xl border text-[11px] ${waveMeta.badgeClass}`}>
                      <strong>{waveMeta.label}:</strong> {waveMeta.pitchSummary}
                    </div>
                  )}

                  <div>
                    <span className="text-slate-400 block font-mono text-[11px] mb-1">TO:</span>
                    <div className="p-2.5 rounded-xl bg-[#030712] border border-white/10 font-mono text-emerald-300">
                      {email}
                    </div>
                  </div>

                  <div>
                    <span className="text-slate-400 block font-mono text-[11px] mb-1">SUBJECT:</span>
                    <div className="p-2.5 rounded-xl bg-[#030712] border border-white/10 font-medium text-white">
                      {subject}
                    </div>
                  </div>

                  <div>
                    <span className="text-slate-400 block font-mono text-[11px] mb-1">PLAIN-TEXT BODY:</span>
                    <pre className="p-4 rounded-xl bg-[#030712] border border-white/10 font-sans text-slate-200 text-xs leading-relaxed whitespace-pre-wrap max-h-60 overflow-y-auto">
                      {body}
                    </pre>
                  </div>

                  {/* Deliverability & Signature Hygiene Strip */}
                  <div className="p-3 rounded-xl bg-slate-900/90 border border-emerald-500/20 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-emerald-300">
                    <span className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      Plain-Text SMTP Safe
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      0 Hidden Unicode Chars
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      Signature + Email Ready
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      Permanent Duplicate Shield
                    </span>
                  </div>

                  <div className="flex justify-end gap-3 pt-3 border-t border-white/10">
                    <button
                      onClick={() => handleCopyTemplate(previewModalLead.lead, previewModalLead.type)}
                      className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white font-medium flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy Plain Text
                    </button>

                    <button
                      onClick={() => {
                        handleOpenGmail(previewModalLead.lead, previewModalLead.type);
                        setPreviewModalLead(null);
                      }}
                      className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Launch in Gmail
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

    </div>
  );
}
