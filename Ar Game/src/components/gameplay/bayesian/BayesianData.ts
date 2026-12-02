// Case Data and Mathematical Verification for Room 5: Bayesian Probability Vault Challenge

export interface BayesianCaseRow {
  caseType: string
  totalCases: number
  alarmAlerts: number
  noAlert: number
  typeColor: string
}

export interface BayesianChallengeData {
  title: string
  subtitle: string
  problemText: string
  tableHeaders: string[]
  tableRows: BayesianCaseRow[]
  tableTotal: BayesianCaseRow
  correctAnswerFraction: string
  correctAnswerDecimal: number
  equivalentAnswers: string[]
  hints: string[]
  workedExplanation: {
    formula: string
    substitution: string
    simplifiedFraction: string
    percentage: string
    paradoxInsight: string
  }
}

export const BAYESIAN_CHALLENGE: BayesianChallengeData = {
  title: 'CHAMBER V — THE MASTER BEDCHAMBER & VAULT',
  subtitle: 'FINAL BAYESIAN CONDITIONAL PROBABILITY CHALLENGE',
  problemText:
    'Out of 1,000 cases, 10 involve real danger. The alarm detects 9 of those 10 dangerous cases, but also falsely alerts in 99 of the 990 harmless cases. Given that the alarm alerts, what is the probability of real danger?',
  tableHeaders: ['Case Type', 'Total Cases', 'Alarm Alerts', 'No Alert'],
  tableRows: [
    {
      caseType: 'Real Danger',
      totalCases: 10,
      alarmAlerts: 9,
      noAlert: 1,
      typeColor: '#f87171', // Red
    },
    {
      caseType: 'Harmless',
      totalCases: 990,
      alarmAlerts: 99,
      noAlert: 891,
      typeColor: '#94a3b8', // Slate
    },
  ],
  tableTotal: {
    caseType: 'Total Population',
    totalCases: 1000,
    alarmAlerts: 108,
    noAlert: 892,
    typeColor: '#34d399', // Emerald
  },
  correctAnswerFraction: '1/12',
  correctAnswerDecimal: 1 / 12, // ~0.0833333333
  equivalentAnswers: ['1/12', '9/108', '3/36'],
  hints: [
    'The alarm can alert for two different reasons: actual danger or a false alarm.',
    'Calculate the total number of alarm alerts before calculating the conditional probability.',
    'Divide the number of true danger alerts (9) by all alerts (9 + 99 = 108).',
  ],
  workedExplanation: {
    formula: 'P(Danger | Alert) = True Danger Alerts / Total Alarm Alerts',
    substitution: '= 9 / (9 + 99)',
    simplifiedFraction: '= 9 / 108 = 1 / 12',
    percentage: '≈ 8.33%',
    paradoxInsight:
      'The False Positive Paradox: Even with high accuracy, harmless false alerts (99) vastly outnumber true danger alerts (9). Real danger given an alarm is only 1 in 12 (8.33%).',
  },
}

/**
 * Validates whether the user's fraction or number is mathematically equivalent to 1/12
 */
export function evaluateBayesianAnswer(input: string): {
  isValid: boolean
  isCorrect: boolean
  numericValue: number
  message?: string
} {
  const clean = input.trim()
  if (!clean) {
    return { isValid: false, isCorrect: false, numericValue: 0, message: 'BUFFER EMPTY' }
  }

  // Fraction format: "9/108" or "1/12"
  const fracMatch = clean.match(/^(\d+)\s*\/\s*(\d+)$/)
  if (fracMatch) {
    const num = parseInt(fracMatch[1], 10)
    const den = parseInt(fracMatch[2], 10)
    if (den === 0) {
      return { isValid: false, isCorrect: false, numericValue: 0, message: 'ERROR: DIVISION BY ZERO' }
    }
    const val = num / den
    const target = 1 / 12
    const isCorrect = Math.abs(val - target) < 0.001
    return { isValid: true, isCorrect, numericValue: val }
  }

  // Percentage format: "8.33%"
  const pctMatch = clean.match(/^(\d+(?:\.\d+)?)\s*%$/)
  if (pctMatch) {
    const val = parseFloat(pctMatch[1]) / 100
    const target = 1 / 12
    const isCorrect = Math.abs(val - target) < 0.002
    return { isValid: true, isCorrect, numericValue: val }
  }

  // Decimal format: "0.0833"
  const decMatch = clean.match(/^0?\.\d+$/)
  if (decMatch) {
    const val = parseFloat(clean)
    const target = 1 / 12
    const isCorrect = Math.abs(val - target) < 0.005
    return { isValid: true, isCorrect, numericValue: val }
  }

  return {
    isValid: false,
    isCorrect: false,
    numericValue: 0,
    message: 'INVALID FORMAT: ENTER A FRACTION (e.g. 1/12)',
  }
}

