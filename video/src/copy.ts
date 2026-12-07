// All on-screen titles, zone signs and labels (English, Title Case).
// Labels that contain data values (counts, ratings, dates) are built from snapshot.json in the scenes.

export const COPY = {
  s1: {
    crate: "ETtoday Story",
    box: "AI Answer",
    site: "ETtoday",
    source: "Google AI Overviews; Meta link limits for unsubscribed Pages (in test)",
  },
  s2: {
    title: "Today Your Complementor. Tomorrow Your Biggest Rival.",
    centre: "ETtoday",
    customers: "Customers",
    customersSub: "Readers, Advertisers",
    suppliers: "Suppliers",
    suppliersSub: "Journalists, Creators, Tech",
    competitors: "Competitors",
    complementors: "Complementors",
  },
  s3: {
    title: "One Question for EMI",
    question: "Which Platforms Should ETtoday Partner With, and Which Should It Treat as Rivals?",
  },
  s4: {
    tagline: "Agents Draft. People Decide.",
    consoles: [
      { label: "EMI Senior Management", verb: "Decides", note: "Reads the summary in about 10 minutes" },
      { label: "ETtoday Strategy Team (Group 4)", verb: "Prepares", note: "Checks data and approves" },
      { label: "Function Owners", verb: "Act", note: "Partnerships, Newsroom, Product, Video, Legal" },
    ],
  },
  s5: {
    zones: {
      intake: "Intake",
      analyst: "Evidence Analyst (Sonnet)",
      h2: "H2 Data Check",
      synthesist: "Research Synthesist (Opus)",
      h3: "H3 Ratings Check",
      strategist: "Business Strategist (Opus)",
      h4: "H4 Publication Check",
      lighthouse: "ET Lighthouse",
    },
    pipes: ["Platform Newsrooms", "Rival Sites", "YouTube API", "App Stores", "Reuters Figures", "Team Records"],
    robotsOk: "robots.txt Check: Allowed",
    blockedPipe: "Blocked Site",
    dailyCollect: "Daily Collect",
    runNow: "Run Now",
    rejectedChute: "Rejected",
    offTopic: "Off Topic",
    verified: "Verified",
    verifiedData: "Verified Data",
    reason: "Reason Noted",
    example: "Example",
    sourcePage: "Source Page",
    drop: "Drop",
    approve1: "Approve 1 of 2",
    approve2: "Approve 2 of 2",
    requestChanges: "Request Changes",
    draft0: "Draft 0 of 2",
    readOnly: "Published Site Is Read-Only",
    proLimit: "Pro Limit Reached? The Line Stops Safely.",
    harborPanels: ["Headline", "Watch Tower", "Transponder", "Radio Satellite"],
  },
  s6: {
    c1Title: "Weekly Online Use and Trust, 2026",
    c1Callout: "Read More, Trusted Less",
    v1Title: "Platform Verdicts",
    v2Title: "Which Rivals to Watch",
    ytTitle: "Video Output, November 2026",
    v3Title: "Meta Terms to Put on Hold",
  },
  s7: {
    clockDay: "Monday",
    clockTime: "10 Minutes",
    screens: ["1 Headline", "2 Watch Tower", "3 Transponder", "4 Radio Satellite", "5 Weekly Watch", "6 Analytics (Only If Asked Why)"],
    loop: ["Decide", "Owners Act", "Triggers Reopen Cards"],
  },
  s8: {
    title: "ET Lighthouse",
    subtitle: "Agents Draft. People Decide.",
    footer: "Group 4 · CDPS · NCNU · Built on Public Data",
  },
} as const;

export const MODEL_BADGE = { analyst: "Sonnet", synthesist: "Opus", strategist: "Opus" } as const;
export const AGENT_NAMES = { analyst: "Evidence Analyst", synthesist: "Research Synthesist", strategist: "Business Strategist" } as const;
