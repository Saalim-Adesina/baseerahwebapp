export const PRODUCT_CATALOG = [
  {
    slug: "angels-basic",
    title: "Basic",
    segment: "Angels",
    monthlyPrice: 149,
    pilotFee: 99,
    target: "solo angels",
    limits: "1 seat, up to 150 submissions/month",
    features: [
      "intake forms",
      "startup profiles",
      "screening score",
      "screening evidence",
      "timeline",
      "notes",
    ],
  },
  {
    slug: "angels-syndicates",
    title: "Syndicates",
    segment: "Angels",
    monthlyPrice: 549,
    pilotFee: 349,
    target: "angel groups and SPV leads",
    limits: "up to 6 seats, up to 1,000 submissions/month",
    features: [
      "assignment workflow",
      "analyst queues",
      "decision-email workflow",
      "Zoho sync",
      "audit export",
    ],
  },
  {
    slug: "angels-enterprise",
    title: "Enterprise",
    segment: "Angels",
    monthlyPrice: 1750,
    pilotFee: 1200,
    target: "angel networks and larger coordinated investor groups",
    limits: "up to 20 seats, up to 3,000 submissions/month",
    features: [
      "SSO",
      "custom retention settings",
      "storage-region options",
      "API access",
      "priority support SLA",
      "dedicated success support",
    ],
  },
  {
    slug: "accelerators-cohort-starter",
    title: "Cohort Starter",
    segment: "Accelerators",
    monthlyPrice: 899,
    pilotFee: 600,
    target: "single-program accelerators",
    limits: "up to 12 seats, up to 2 active cohorts, up to 1,000 submissions/month",
    features: [
      "cohort intake forms",
      "screening triage",
      "reviewer assignment",
      "internal notes",
      "activity timeline",
    ],
  },
  {
    slug: "accelerators-program-pro",
    title: "Program Pro",
    segment: "Accelerators",
    monthlyPrice: 2400,
    pilotFee: 1600,
    target: "multi-program accelerators",
    limits: "up to 30 seats, up to 6 active cohorts, up to 2,000 submissions/month",
    features: [
      "rubric/lens selection",
      "bulk review workflows",
      "integration error visibility",
      "custom branded portals",
    ],
  },
  {
    slug: "accelerators-network-enterprise",
    title: "Network Enterprise",
    segment: "Accelerators",
    monthlyPrice: 5500,
    pilotFee: 3900,
    target: "accelerator networks and platform teams",
    limits: "50+ seats, unlimited active cohorts, up to 5,000 submissions/month",
    features: [
      "multi-entity tenancy",
      "advanced governance controls",
      "custom exports",
      "premium support",
    ],
  },
  {
    slug: "vcs-firms-fund-starter",
    title: "Fund Starter",
    segment: "VCs/Firms",
    monthlyPrice: 1250,
    pilotFee: 850,
    target: "emerging managers",
    limits: "up to 6 seats, up to 167 submissions/month",
    features: [
      "deal intake workspace",
      "screening packet",
      "screening evidence",
      "assignment-delay tracking",
      "analyst timeline",
      "core integrations",
    ],
  },
  {
    slug: "vcs-firms-growth-fund",
    title: "Growth Fund",
    segment: "VCs/Firms",
    monthlyPrice: 3800,
    pilotFee: 2600,
    target: "established seed and Series A firms",
    limits: "up to 20 seats, up to 834 submissions/month",
    features: [
      "custom scoring lenses",
      "AI budget caps",
      "budget override queue",
      "audit redaction/export controls",
      "API/webhooks",
    ],
  },
  {
    slug: "vcs-firms-platform-enterprise",
    title: "Platform Enterprise",
    segment: "VCs/Firms",
    monthlyPrice: 9500,
    pilotFee: 7000,
    target: "multi-fund and global firms",
    limits: "50+ seats, high-volume fair-use submissions, contract-defined submission capacity",
    features: [
      "SSO/SCIM",
      "compliance-oriented controls",
      "private deployment options",
      "dedicated TAM",
      "enterprise SLA",
    ],
  },
];

export function getCatalogPlan(slug) {
  const normalized = String(slug || "").trim();
  if (!normalized) return null;
  return PRODUCT_CATALOG.find((plan) => plan.slug === normalized) || null;
}

export function getCatalogPlanTitle(slug) {
  const plan = getCatalogPlan(slug);
  if (!plan) return "";
  return `${plan.segment} - ${plan.title}`;
}
