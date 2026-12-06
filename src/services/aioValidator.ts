export type AioValidationStatus = 'Approved' | 'Needs Revision' | 'Flagged';
export type AioCheckSeverity = 'pass' | 'warn' | 'fail';

export interface AioPatternMatch {
  id: string;
  phrase: string;
  category: 'AI Cliché' | 'Boilerplate Transition' | 'Formulaic Structure' | 'Hedging & Passive';
  count: number;
  suggestion: string;
}

export interface AioValidationCheck {
  id: string;
  group: 'AI Patterns' | 'Human Readability' | 'Brand Alignment';
  label: string;
  status: AioCheckSeverity;
  detail: string;
}

export interface AioValidationMetrics {
  wordCount: number;
  sentenceCount: number;
  avgWordsPerSentence: number;
  sentenceLengthStdDev: number;
  fleschReadingEase: number;
  readabilityBand: string;
  emDashCount: number;
  aiPatternHits: number;
  attributionSignalCount: number;
  numericFactCount: number;
}

export interface AioValidationInput {
  headline: string;
  body: string;
  tone?: 'Objective' | 'Analytical' | 'Urgent' | string;
  newsType?: string;
  companyName?: string;
}

export interface AioValidationReport {
  status: AioValidationStatus;
  overallScore: number;
  humanReadabilityScore: number;
  brandAlignmentScore: number;
  aiPatternRisk: 'Low' | 'Moderate' | 'High';
  aiAuthenticityScore: number;
  metrics: AioValidationMetrics;
  flaggedPatterns: AioPatternMatch[];
  checks: AioValidationCheck[];
  recommendations: string[];
  validatedAt: string;
}

interface PatternRule {
  id: string;
  regex: RegExp;
  label: string;
  category: AioPatternMatch['category'];
  suggestion: string;
  autoReplacement?: string;
}

const AI_PATTERN_RULES: PatternRule[] = [
  {
    id: 'delve',
    regex: /\bdelv(?:e|es|ing|ed)\s+into\b/gi,
    label: 'delve into',
    category: 'AI Cliché',
    suggestion: 'Use a direct verb such as "examine", "review", or "investigate".',
    autoReplacement: 'examine',
  },
  {
    id: 'fast-paced',
    regex: /\bin\s+today['’]s\s+fast[- ]paced\b/gi,
    label: "in today's fast-paced",
    category: 'Boilerplate Transition',
    suggestion: 'Cut the filler opener and lead directly with the news development.',
    autoReplacement: 'In the current',
  },
  {
    id: 'tapestry',
    regex: /\b(?:rich\s+)?tapestry\b/gi,
    label: 'tapestry',
    category: 'AI Cliché',
    suggestion: 'Replace with concrete journalistic terms like "mix", "network", or "sector".',
    autoReplacement: 'network',
  },
  {
    id: 'ever-evolving',
    regex: /\bever[- ]evolving\s+(?:landscape|world|ecosystem)\b/gi,
    label: 'ever-evolving landscape',
    category: 'AI Cliché',
    suggestion: 'Specify what actually changed and when.',
    autoReplacement: 'shifting market',
  },
  {
    id: 'landscape',
    regex: /\b(?:digital|technological|regulatory|media|ai)\s+landscape\b/gi,
    label: '[topic] landscape',
    category: 'AI Cliché',
    suggestion: 'Name the actual industry, market, or regulatory framework instead.',
    autoReplacement: 'sector',
  },
  {
    id: 'game-changer',
    regex: /\bgame[- ]chang(?:er|ing)\b/gi,
    label: 'game-changer',
    category: 'AI Cliché',
    suggestion: 'Quantify the impact with data instead of promotional hype.',
    autoReplacement: 'significant shift',
  },
  {
    id: 'paradigm-shift',
    regex: /\bparadigm\s+shift\b/gi,
    label: 'paradigm shift',
    category: 'AI Cliché',
    suggestion: 'Describe the specific operational or policy change directly.',
    autoReplacement: 'structural change',
  },
  {
    id: 'testament-to',
    regex: /\b(?:a\s+)?testament\s+to\b/gi,
    label: 'testament to',
    category: 'AI Cliché',
    suggestion: 'State directly what the evidence demonstrates.',
    autoReplacement: 'evidence of',
  },
  {
    id: 'underscore',
    regex: /\bunderscor(?:e|es|ing|ed)\s+the\s+importance\b/gi,
    label: 'underscores the importance',
    category: 'Boilerplate Transition',
    suggestion: 'Replace with "shows why" or cite a specific consequence.',
    autoReplacement: 'highlights why',
  },
  {
    id: 'important-to-note',
    regex: /\bit\s+is\s+(?:important|crucial|worth)\s+to\s+note\s+that\b/gi,
    label: 'it is important to note that',
    category: 'Boilerplate Transition',
    suggestion: 'Delete this throat-clearing phrase and state the fact immediately.',
    autoReplacement: 'Notably,',
  },
  {
    id: 'in-conclusion',
    regex: /\b(?:in\s+conclusion|to\s+summarize|ultimately,\s+only\s+time\s+will\s+tell)\b/gi,
    label: 'in conclusion / summary opener',
    category: 'Boilerplate Transition',
    suggestion: 'News articles close with next steps, deadlines, or stakeholder quotes—not essay wrap-ups.',
    autoReplacement: 'Looking ahead,',
  },
  {
    id: 'unlock-potential',
    regex: /\bunlock(?:ing|s|ed)?\s+the\s+(?:full\s+)?potential\b/gi,
    label: 'unlock the potential',
    category: 'AI Cliché',
    suggestion: 'Explain the measurable capacity or output gained.',
    autoReplacement: 'expand capacity',
  },
  {
    id: 'navigate-complexities',
    regex: /\bnavigat(?:e|ing|es)\s+the\s+complexit(?:y|ies)\b/gi,
    label: 'navigate the complexities',
    category: 'AI Cliché',
    suggestion: 'Specify the exact obstacles or compliance requirements.',
    autoReplacement: 'manage the requirements',
  },
  {
    id: 'not-only-but-also',
    regex: /\bnot\s+only\b[^.!?]{3,80}\bbut\s+also\b/gi,
    label: 'not only ... but also',
    category: 'Formulaic Structure',
    suggestion: 'Split into two direct, varied journalistic clauses.',
  },
  {
    id: 'furthermore-moreover',
    regex: /\b(?:furthermore|moreover|additionally),\s/gi,
    label: 'Furthermore / Moreover / Additionally',
    category: 'Boilerplate Transition',
    suggestion: 'Use natural narrative transitions or concrete attributions instead of robotic adverbs.',
    autoReplacement: '',
  },
  {
    id: 'seamless-foster',
    regex: /\b(?:seamless(?:ly)?|foster(?:ing|s)?\s+innovation|spearhead(?:ing|s)?|poised\s+to\s+revolutionize)\b/gi,
    label: 'promotional LLM verb (seamless / foster / revolutionize)',
    category: 'AI Cliché',
    suggestion: 'Replace marketing phrasing with neutral newsroom reporting verbs.',
  },
  {
    id: 'hedging',
    regex: /\b(?:it\s+remains\s+to\s+be\s+seen|could\s+potentially|may\s+potentially|is\s+widely\s+believed\s+to\s+be)\b/gi,
    label: 'vague hedging phrase',
    category: 'Hedging & Passive',
    suggestion: 'Attribute uncertainty to named analysts, officials, or filings.',
  },
];

function countSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return 0;
  if (clean.length <= 3) return 1;
  const stripped = clean
    .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '')
    .replace(/^y/, '');
  const groups = stripped.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\n+/g, '. ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.replace(/[^a-zA-Z0-9]/g, '').length > 0);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function validateAioArticle(input: AioValidationInput): AioValidationReport {
  const headline = (input.headline || '').trim();
  const body = (input.body || '').trim();
  const tone = input.tone || 'Objective';
  const companyName = input.companyName || 'NewsPulse Media Group';
  const combined = `${headline}\n\n${body}`.trim();

  const words = combined.match(/[A-Za-z0-9'-]+/g) || [];
  const wordCount = words.length;
  const sentences = splitSentences(body || headline);
  const sentenceCount = Math.max(1, sentences.length);

  const sentenceLengths = sentences.map((s) => (s.match(/[A-Za-z0-9'-]+/g) || []).length);
  const avgWordsPerSentence =
    sentenceLengths.length > 0
      ? Number(
          (
            sentenceLengths.reduce((acc, n) => acc + n, 0) / sentenceLengths.length
          ).toFixed(1)
        )
      : 0;

  const variance =
    sentenceLengths.length > 1
      ? sentenceLengths.reduce((acc, n) => acc + Math.pow(n - avgWordsPerSentence, 2), 0) /
        sentenceLengths.length
      : 0;
  const sentenceLengthStdDev = Number(Math.sqrt(variance).toFixed(1));

  const totalSyllables = words.reduce((acc, w) => acc + countSyllables(w), 0);
  const syllablesPerWord = wordCount > 0 ? totalSyllables / wordCount : 1.5;
  const rawFlesch =
    wordCount > 0
      ? 206.835 - 1.015 * avgWordsPerSentence - 84.6 * syllablesPerWord
      : 0;
  const fleschReadingEase = Math.round(clamp(rawFlesch, 0, 100));

  let readabilityBand = 'Accessible Journalism';
  if (fleschReadingEase >= 60) readabilityBand = 'Clear & Accessible Journalism';
  else if (fleschReadingEase >= 42) readabilityBand = 'Analytical / Editorial';
  else if (fleschReadingEase >= 28) readabilityBand = 'Dense Technical / Policy';
  else readabilityBand = 'Overly Complex — Simplify';

  // 1. Scan common AI model patterns
  const flaggedPatterns: AioPatternMatch[] = [];
  let aiPatternHits = 0;

  for (const rule of AI_PATTERN_RULES) {
    const matches = combined.match(rule.regex);
    if (matches && matches.length > 0) {
      aiPatternHits += matches.length;
      flaggedPatterns.push({
        id: rule.id,
        phrase: rule.label,
        category: rule.category,
        count: matches.length,
        suggestion: rule.suggestion,
      });
    }
  }

  const emDashCount = (combined.match(/—|--/g) || []).length;
  const emDashRate = wordCount > 0 ? (emDashCount / wordCount) * 100 : 0;

  // Attribution & factual evidence signals
  const attributionMatches =
    body.match(
      /\b(?:according to|reported|confirmed|stated|filings?|data shows|survey|officials?|analysts?|ministry|commission|index|study|benchmark)\b/gi
    ) || [];
  const attributionSignalCount = attributionMatches.length;

  const numericFactMatches = body.match(/\b\d+(?:\.\d+)?(?:%|ms|GW|MW|km|bn|m|k|\s*(?:percent|million|billion|years?|months?|hours?|outlets?))?\b/gi) || [];
  const numericFactCount = numericFactMatches.length;

  // Clickbait / sensationalism check
  const hasClickbait =
    /!{2,}|\b(?:SHOCKING|UNBELIEVABLE|MIND-BLOWING|YOU WON'T BELIEVE|SECRET TRICK|CLICK HERE)\b/.test(
      combined
    );

  // First-person opinion check for Objective news
  const hasFirstPerson = /\b(?:I think|I believe|in my opinion|we believe|trust me)\b/i.test(body);

  // First paragraph AIO extractability check
  const firstParagraph = body.split(/\n\s*\n/)[0]?.trim() || '';
  const firstParaWords = (firstParagraph.match(/[A-Za-z0-9'-]+/g) || []).length;
  const startsWithFluff = /^(?:in today's|in an era|in the ever-evolving|as we delve)/i.test(
    firstParagraph
  );

  // Build structured checks
  const checks: AioValidationCheck[] = [];

  // AI Patterns group
  if (aiPatternHits === 0) {
    checks.push({
      id: 'ai-cliches',
      group: 'AI Patterns',
      label: 'LLM Cliché & Boilerplate Scan',
      status: 'pass',
      detail: 'Zero common AI model clichés or essay-style filler transitions detected.',
    });
  } else if (aiPatternHits <= 2) {
    checks.push({
      id: 'ai-cliches',
      group: 'AI Patterns',
      label: 'LLM Cliché & Boilerplate Scan',
      status: 'warn',
      detail: `${aiPatternHits} common AI pattern(s) found. Replace flagged phrases with specific reporting language.`,
    });
  } else {
    checks.push({
      id: 'ai-cliches',
      group: 'AI Patterns',
      label: 'LLM Cliché & Boilerplate Scan',
      status: 'fail',
      detail: `${aiPatternHits} repetitive AI phrasing signals detected across ${flaggedPatterns.length} categories.`,
    });
  }

  if (sentenceCount >= 3 && sentenceLengthStdDev < 3.2) {
    checks.push({
      id: 'burstiness',
      group: 'AI Patterns',
      label: 'Sentence Cadence (Burstiness)',
      status: 'warn',
      detail: `Uniform sentence rhythm (SD ${sentenceLengthStdDev} words). Mix concise punchy sentences with longer context.`,
    });
  } else {
    checks.push({
      id: 'burstiness',
      group: 'AI Patterns',
      label: 'Sentence Cadence (Burstiness)',
      status: 'pass',
      detail:
        sentenceCount < 3
          ? 'Short brief — expand to 3+ sentences for full cadence profiling.'
          : `Natural editorial cadence detected (sentence length SD ${sentenceLengthStdDev} words).`,
    });
  }

  if (emDashRate > 2.2 && emDashCount >= 3) {
    checks.push({
      id: 'em-dashes',
      group: 'AI Patterns',
      label: 'Punctuation Signature',
      status: 'warn',
      detail: `High em-dash frequency (${emDashCount} uses) — a common synthetic drafting artifact.`,
    });
  } else {
    checks.push({
      id: 'em-dashes',
      group: 'AI Patterns',
      label: 'Punctuation Signature',
      status: 'pass',
      detail: `Balanced punctuation cadence (${emDashCount} em-dash${emDashCount === 1 ? '' : 'es'}).`,
    });
  }

  // Human Readability group
  if (wordCount < 25) {
    checks.push({
      id: 'readability',
      group: 'Human Readability',
      label: 'Flesch Readability & Depth',
      status: 'fail',
      detail: `Draft is too short (${wordCount} words) for a publishable AIO news brief.`,
    });
  } else if (fleschReadingEase < 28 || avgWordsPerSentence > 28) {
    checks.push({
      id: 'readability',
      group: 'Human Readability',
      label: 'Flesch Readability & Depth',
      status: 'warn',
      detail: `Score ${fleschReadingEase}/100 (avg ${avgWordsPerSentence} words/sentence). Shorten complex clauses for faster scanning.`,
    });
  } else {
    checks.push({
      id: 'readability',
      group: 'Human Readability',
      label: 'Flesch Readability & Depth',
      status: 'pass',
      detail: `${readabilityBand} (Flesch ${fleschReadingEase}/100 · avg ${avgWordsPerSentence} words/sentence).`,
    });
  }

  if (startsWithFluff || firstParaWords < 14) {
    checks.push({
      id: 'aio-lead',
      group: 'Human Readability',
      label: 'AIO Lead Extractability',
      status: 'warn',
      detail: startsWithFluff
        ? 'Opening paragraph begins with a generic AI throat-clearing opener. Lead directly with who, what, and why.'
        : 'Lead paragraph is brief — provide a standalone 20–55 word factual summary for AI Overviews.',
    });
  } else {
    checks.push({
      id: 'aio-lead',
      group: 'Human Readability',
      label: 'AIO Lead Extractability',
      status: 'pass',
      detail: `Direct, self-contained opening lead (${firstParaWords} words) ready for AI Overview extraction.`,
    });
  }

  // Brand Alignment group
  if (hasClickbait) {
    checks.push({
      id: 'brand-voice',
      group: 'Brand Alignment',
      label: `${companyName} Editorial Voice`,
      status: 'fail',
      detail: 'Sensationalist/clickbait phrasing violates independent journalism brand guidelines.',
    });
  } else if (tone === 'Objective' && hasFirstPerson) {
    checks.push({
      id: 'brand-voice',
      group: 'Brand Alignment',
      label: `${companyName} Editorial Voice`,
      status: 'warn',
      detail: 'First-person opinion language detected under Objective tone setting.',
    });
  } else {
    checks.push({
      id: 'brand-voice',
      group: 'Brand Alignment',
      label: `${companyName} Editorial Voice`,
      status: 'pass',
      detail: `Clean ${tone} journalistic voice aligned with ${companyName} standards (zero clickbait).`,
    });
  }

  if (attributionSignalCount >= 1 && numericFactCount >= 1) {
    checks.push({
      id: 'evidence-grounding',
      group: 'Brand Alignment',
      label: 'Attribution & Verifiable Data',
      status: 'pass',
      detail: `Grounded with ${numericFactCount} quantitative figure(s) and ${attributionSignalCount} sourcing signal(s).`,
    });
  } else if (attributionSignalCount >= 1 || numericFactCount >= 1) {
    checks.push({
      id: 'evidence-grounding',
      group: 'Brand Alignment',
      label: 'Attribution & Verifiable Data',
      status: 'warn',
      detail:
        attributionSignalCount === 0
          ? 'Includes figures but lacks explicit source attribution (e.g., "according to filings" or named officials).'
          : 'Includes attribution but adding a concrete metric, date, or percentage strengthens AIO authority.',
    });
  } else {
    checks.push({
      id: 'evidence-grounding',
      group: 'Brand Alignment',
      label: 'Attribution & Verifiable Data',
      status: 'fail',
      detail: 'No concrete data points or primary source attributions detected in draft.',
    });
  }

  // Score calculation
  const aiAuthenticityScore = clamp(
    100 -
      aiPatternHits * 14 -
      (sentenceCount >= 3 && sentenceLengthStdDev < 3.2 ? 12 : 0) -
      (emDashRate > 2.2 && emDashCount >= 3 ? 10 : 0),
    15,
    100
  );

  const humanReadabilityScore = clamp(
    Math.round(
      (wordCount < 25 ? 42 : 70) +
        (fleschReadingEase >= 40 && fleschReadingEase <= 80 ? 22 : fleschReadingEase >= 28 ? 12 : 0) +
        (avgWordsPerSentence >= 11 && avgWordsPerSentence <= 23 ? 8 : 0) -
        (startsWithFluff ? 15 : 0)
    ),
    20,
    100
  );

  const brandAlignmentScore = clamp(
    100 -
      (hasClickbait ? 38 : 0) -
      (tone === 'Objective' && hasFirstPerson ? 18 : 0) -
      (attributionSignalCount === 0 ? 15 : 0) -
      (numericFactCount === 0 ? 10 : 0) -
      (headline.length < 15 || headline.length > 110 ? 8 : 0),
    20,
    100
  );

  const overallScore = Math.round(
    aiAuthenticityScore * 0.4 + humanReadabilityScore * 0.3 + brandAlignmentScore * 0.3
  );

  const failCount = checks.filter((c) => c.status === 'fail').length;
  const aiPatternRisk: AioValidationReport['aiPatternRisk'] =
    aiAuthenticityScore >= 82 ? 'Low' : aiAuthenticityScore >= 60 ? 'Moderate' : 'High';

  const status: AioValidationStatus =
    failCount > 0 || overallScore < 68
      ? 'Flagged'
      : overallScore < 85 || aiPatternHits > 0
      ? 'Needs Revision'
      : 'Approved';

  const recommendations: string[] = [];
  if (flaggedPatterns.length > 0) {
    recommendations.push(
      `Remove or replace ${aiPatternHits} AI-typical phrase(s): ${flaggedPatterns
        .slice(0, 3)
        .map((p) => `"${p.phrase}"`)
        .join(', ')}.`
    );
  }
  if (startsWithFluff) {
    recommendations.push('Rewrite the opening sentence to lead directly with the primary verified news fact.');
  }
  if (attributionSignalCount === 0) {
    recommendations.push('Cite at least one primary source, filing, or named spokesperson for AIO citation authority.');
  }
  if (avgWordsPerSentence > 24) {
    recommendations.push(`Break up long sentences (currently averaging ${avgWordsPerSentence} words) for faster reader scanning.`);
  }
  if (recommendations.length === 0) {
    recommendations.push('Article passes AIO human-readability, AI-pattern resistance, and brand alignment checks.');
  }

  return {
    status,
    overallScore,
    humanReadabilityScore,
    brandAlignmentScore,
    aiPatternRisk,
    aiAuthenticityScore,
    metrics: {
      wordCount,
      sentenceCount,
      avgWordsPerSentence,
      sentenceLengthStdDev,
      fleschReadingEase,
      readabilityBand,
      emDashCount,
      aiPatternHits,
      attributionSignalCount,
      numericFactCount,
    },
    flaggedPatterns,
    checks,
    recommendations,
    validatedAt: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
  };
}

export function autoCleanAiPatterns(text: string): { cleanedText: string; replacements: number } {
  let result = text;
  let replacements = 0;

  for (const rule of AI_PATTERN_RULES) {
    if (rule.autoReplacement === undefined) continue;
    const matches = result.match(rule.regex);
    if (matches && matches.length > 0) {
      replacements += matches.length;
      result = result.replace(rule.regex, rule.autoReplacement);
    }
  }

  // Clean up any double spaces created by removed boilerplate adverbs
  result = result.replace(/[ \t]{2,}/g, ' ').replace(/\n[ \t]+/g, '\n').trim();
  return { cleanedText: result, replacements };
}
