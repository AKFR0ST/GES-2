export type CounterMetrics = {
  rawEntrances: number | null
  missedEntryShareP: number | null
  correctedEstimate: number | null
  sensitivityLow: number | null
  sensitivityHigh: number | null
  correctionApplied: boolean
  demoCorrection: boolean
  note: string
  intervalOverlapDetected: boolean
  sourceCount: number
  multiSourceUnmerged: boolean
  intervalsAttributedOutsidePeriod: number
}

export type DigitalVisitMetrics = {
  /** Excludes DEMO_SIMULATED (operational / real-presence KPIs). */
  observedVisits: number
  uniqueObservedProfiles: number
  repeatProfilesShare: number | null
  evidenceBreakdown: Record<string, number>
  /** Jury simulations — not physical presence. */
  demoSimulatedVisits: number
  note: string
}

export type SegmentMetric = {
  code: string
  name: string
  sizeUniqueProfiles: number
  crmReachable: number
  potentialHypothesis: string
  eventTags: string[]
  proposals: string[]
  note: string
  typicalInterests: string[]
  marketingAction: string
  recommendedEvents: string[]
  overlapNote: string
}

export type InsightTemplate = {
  id: string
  title: string
  observation: string
  numericBasis: string
  dataLimitation: string
  proposedAction: string
  hypothesisCheck: string | null
}

export type AnalyticsResponse = {
  from: string
  to: string
  timezone: string
  counter: CounterMetrics
  digitalVisits: DigitalVisitMetrics
  uniquePhysicalVisitors: {
    estimate: number | null
    avgVisitFrequencyUsed: number | null
    status: string
    note: string
  }
  digitalCoverage: {
    ratio: number | null
    status: string
    anomalyOver100: boolean
    note: string
    periodCoverageQuality: string
    comparableObservedVisits: number | null
    comparableEstimatedFlow: number | null
  }
  goals: {
    distributionAmongObservedVisits: Record<string, number>
    knownGoals: number
    unknownGoals: number
    shareOfEstimatedFlow: number | null
    demoVocabulary: boolean
    note: string
    leisureShareAmongObserved: number | null
    unknownShareAmongObserved: number | null
    shareDenominatorObservedVisits: number
  }
  tickets: Array<{
    eventId: string
    registered: number
    purchased: number
    validated: number
    cancelled: number
    note: string
  }>
  interest: {
    eventViews: number
    artworkScans: number
    qrAttributedViews: number
    note: string
  }
  dwell: {
    averageSeconds: number | null
    sampleSize: number
    status: string
    note: string
  }
  dailySeries: Array<{
    date: string
    observedVisits: number
    rawEntrances: number | null
  }>
  popularEvents: Array<{
    eventId: string
    title: string
    views: number
    favorites: number
    registrations: number
    purchases: number
    attended: number
    note: string
  }>
  quality: {
    sources: string[]
    lastSensorImportAt: string | null
    lastTicketImportAt: string | null
    daysWithCounterCoverage: number
    daysInPeriod: number
    knownGoals: number
    unknownGoals: number
    demoAssumptions: string[]
    caveats: string[]
    periodCoverageQuality: string
    attributionRule: string
  }
  insights: InsightTemplate[]
  segments: SegmentMetric[]
  familiarity?: {
    amongLinked: Record<string, number>
    linkedProfiles: number
    note: string
  }
  linkFunnel?: {
    temporaryProfiles: number
    linkedProfiles: number
    activatedInPeriod: number
    linkedInPeriod: number
    linkRateAmongActivatedInPeriod: number | null
    note: string
  }
}

export type RecommendationsResponse = {
  generatedAt: string
  requested: number
  returned: number
  sparseData: boolean
  sparseReason: string | null
  items: Array<{
    eventId: string
    title: string
    startsAt: string
    tags: string[]
    score: number
    explanation: string
  }>
}
