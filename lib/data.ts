import { addDays } from "./format";
import type {
  AppState,
  Category,
  Department,
  Expense,
  ExpenseStatus,
  HistoryEvent,
  Settings,
  User,
} from "./types";

/** The demo world's "today". Seed data and relative periods hang off this. */
export const TODAY = "2026-12-15";
export const CURRENT_MONTH = TODAY.slice(0, 7);

export const DEMO_ACCOUNTS = [
  { id: "u1", blurb: "Sees the whole company, final approver, manages team & policy." },
  { id: "u2", blurb: "Approves the Engineering team's expenses and tracks its budget." },
  { id: "u5", blurb: "Submits expenses and follows them through approval." },
] as const;

export const SEED_USERS: User[] = [
  { id: "u1", name: "Amara Okafor", email: "amara@northwind.example", role: "owner", title: "Founder & CEO", department: "Operations", status: "active", joinedAt: "2023-02-01" },
  { id: "u2", name: "Daniel Reyes", email: "daniel@northwind.example", role: "manager", title: "Engineering Manager", department: "Engineering", managerId: "u1", status: "active", joinedAt: "2023-05-15" },
  { id: "u3", name: "Sofia Lindqvist", email: "sofia@northwind.example", role: "manager", title: "Head of Sales", department: "Sales", managerId: "u1", status: "active", joinedAt: "2023-06-01" },
  { id: "u4", name: "Kenji Watanabe", email: "kenji@northwind.example", role: "manager", title: "Marketing Lead", department: "Marketing", managerId: "u1", status: "active", joinedAt: "2024-01-08" },
  { id: "u5", name: "Priya Shah", email: "priya@northwind.example", role: "employee", title: "Senior Engineer", department: "Engineering", managerId: "u2", status: "active", joinedAt: "2024-03-11" },
  { id: "u6", name: "Marcus Bell", email: "marcus@northwind.example", role: "employee", title: "Frontend Engineer", department: "Engineering", managerId: "u2", status: "active", joinedAt: "2024-07-22" },
  { id: "u7", name: "Lena Novak", email: "lena@northwind.example", role: "employee", title: "Account Executive", department: "Sales", managerId: "u3", status: "active", joinedAt: "2024-02-19" },
  { id: "u8", name: "Tomás Ortega", email: "tomas@northwind.example", role: "employee", title: "Sales Development Rep", department: "Sales", managerId: "u3", status: "active", joinedAt: "2025-01-06" },
  { id: "u9", name: "Grace Kim", email: "grace@northwind.example", role: "employee", title: "Content Strategist", department: "Marketing", managerId: "u4", status: "active", joinedAt: "2024-09-02" },
  { id: "u10", name: "Ibrahim Diallo", email: "ibrahim@northwind.example", role: "employee", title: "Operations Analyst", department: "Operations", managerId: "u1", status: "active", joinedAt: "2024-04-15" },
  { id: "u11", name: "Hannah Weiss", email: "hannah@northwind.example", role: "employee", title: "Backend Engineer", department: "Engineering", managerId: "u2", status: "invited", joinedAt: "2026-12-10" },
];

export const SEED_SETTINGS: Settings = {
  companyName: "Northwind Labs",
  approvalThreshold: 1000,
  receiptRequiredOver: 75,
  monthlyBudgets: { Engineering: 3500, Sales: 2500, Marketing: 1500, Operations: 1000 },
  notifyOnSubmit: true,
  notifyOnDecision: true,
  weeklyDigest: false,
};

const MERCHANTS: Record<Category, string[]> = {
  Travel: ["SkyBridge Airlines", "Harbor View Hotel", "CityRide", "Northline Rail", "Alpine Car Rental", "Metro Taxi"],
  Meals: ["Blue Fern Bistro", "Corner Grind Coffee", "Saffron Table", "Little Harbor Deli", "Ember & Oak"],
  Software: ["CloudForge", "Pixelboard", "DataNest", "Formly", "TaskPilot"],
  Equipment: ["Circuit Supply", "Monitor Depot", "KeyCraft", "Desk & Dock"],
  Office: ["PaperTrail Supplies", "Stackwise Office", "Inkwell Co."],
  Training: ["LearnLoop", "Summit Conferences", "CodeCamp Academy"],
  Other: ["Parcel Express", "City Parking", "Gift Garden", "PrintHouse"],
};

const DESCRIPTIONS: Record<Category, string[]> = {
  Travel: ["Client visit — flight", "Conference travel", "Hotel for onsite workshop", "Airport transfer", "Train to regional office"],
  Meals: ["Team lunch", "Client dinner", "Coffee with candidate", "Working lunch during offsite", "Customer breakfast meeting"],
  Software: ["Monthly subscription", "Annual license renewal", "Design tool seat", "API usage overage", "Team plan upgrade"],
  Equipment: ["External monitor", "Mechanical keyboard", "Laptop dock", "Noise-cancelling headset", "Standing desk converter"],
  Office: ["Printer paper & toner", "Whiteboard supplies", "Notebooks and pens", "Kitchen supplies"],
  Training: ["Online course", "Conference ticket", "Certification exam fee", "Workshop registration"],
  Other: ["Courier for contracts", "Parking at client site", "Client thank-you gift", "Event banner printing"],
};

const RANGES: Record<Category, [number, number]> = {
  Travel: [90, 1450],
  Meals: [14, 180],
  Software: [12, 620],
  Equipment: [70, 1900],
  Office: [10, 220],
  Training: [120, 1500],
  Other: [9, 160],
};

const WEIGHTS: Record<Department, Partial<Record<Category, number>>> = {
  Engineering: { Software: 4, Equipment: 3, Training: 2, Meals: 2, Travel: 1, Office: 1, Other: 1 },
  Sales: { Travel: 5, Meals: 5, Software: 1, Office: 1, Other: 2 },
  Marketing: { Software: 3, Meals: 2, Travel: 2, Other: 3, Training: 1, Office: 1 },
  Operations: { Office: 4, Software: 2, Equipment: 2, Travel: 1, Meals: 1, Other: 1 },
};

const REJECTIONS = [
  "Missing an itemized receipt — please attach and resubmit.",
  "Personal expense; not covered by policy.",
  "Looks like a duplicate of an earlier submission.",
  "Over the per-person meal limit.",
];

// Deterministic PRNG so the server and browser build the same seed.
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildExpenses(): Expense[] {
  const rand = mulberry32(20261215);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
  const between = (lo: number, hi: number) => lo + rand() * (hi - lo);
  const months = ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"];
  const out: Expense[] = [];
  let n = 1000;
  let e = 1;
  const ev = (actorId: string, action: HistoryEvent["action"], at: string, comment?: string): HistoryEvent => ({
    id: `ev${e++}`,
    actorId,
    action,
    at: at > TODAY ? TODAY : at,
    comment,
  });

  for (const user of SEED_USERS) {
    if (user.status !== "active") continue;
    const weights = Object.entries(WEIGHTS[user.department]) as [Category, number][];
    const total = weights.reduce((s, [, w]) => s + w, 0);
    for (const month of months) {
      const isCurrent = month === "2026-12";
      const count = user.role === "owner" ? 1 : 2 + Math.floor(rand() * (isCurrent ? 3 : 4));
      for (let i = 0; i < count; i++) {
        let r = rand() * total;
        const category = weights.find(([, w]) => (r -= w) < 0)?.[0] ?? "Other";
        const [lo, hi] = RANGES[category];
        // Skew toward the low end of each range; big tickets are rarer.
        const amount = Math.round(between(lo, lo + (hi - lo) * rand() ** 1.6) * 100) / 100;
        const day = 1 + Math.floor(rand() * (isCurrent ? 14 : 28));
        const date = `${month}-${String(day).padStart(2, "0")}`;
        const id = `EXP-${n++}`;
        const approverId = user.managerId ?? "u1";
        const needsOwner = amount > SEED_SETTINGS.approvalThreshold && approverId !== "u1";

        const roll = rand();
        let status: ExpenseStatus;
        if (user.role === "owner") status = isCurrent ? "approved" : "reimbursed";
        else if (month <= "2026-09") status = roll < 0.9 ? "reimbursed" : "rejected";
        else if (month === "2026-10") status = roll < 0.82 ? "reimbursed" : roll < 0.92 ? "approved" : "rejected";
        else if (month === "2026-11") status = roll < 0.35 ? "reimbursed" : roll < 0.78 ? "approved" : roll < 0.88 ? "rejected" : "pending";
        else status = roll < 0.12 ? "draft" : roll < 0.68 ? "pending" : roll < 0.92 ? "approved" : "rejected";

        const history: HistoryEvent[] = [];
        let stage: Expense["stage"];
        if (status !== "draft") {
          const submitted = addDays(date, Math.floor(rand() * 2));
          history.push(ev(user.id, "submitted", submitted));
          const decided = addDays(submitted, 1 + Math.floor(rand() * 3));
          if (status === "pending") {
            if (needsOwner && rand() < 0.6) {
              history.push(ev(approverId, "escalated", decided, "Approved at team level — over threshold, needs owner sign-off."));
              stage = "owner";
            } else stage = "manager";
          } else if (status === "rejected") {
            history.push(ev(approverId, "rejected", decided, pick(REJECTIONS)));
          } else if (user.role !== "owner") {
            if (needsOwner) {
              history.push(ev(approverId, "escalated", decided));
              history.push(ev("u1", "approved", addDays(decided, 1)));
            } else history.push(ev(approverId, "approved", decided));
            if (status === "reimbursed") history.push(ev("u1", "reimbursed", addDays(decided, 4 + Math.floor(rand() * 4))));
          } else {
            history.push(ev("u1", "approved", submitted, "Auto-approved (owner)."));
            if (status === "reimbursed") history.push(ev("u1", "reimbursed", addDays(submitted, 3)));
          }
        }

        const receiptChance = amount > SEED_SETTINGS.receiptRequiredOver ? 0.94 : 0.55;
        out.push({
          id,
          userId: user.id,
          merchant: pick(MERCHANTS[category]),
          amount,
          category,
          date,
          description: pick(DESCRIPTIONS[category]),
          status,
          stage,
          receipt: rand() < receiptChance ? `receipt-${id.toLowerCase()}.pdf` : undefined,
          history,
        });
      }
    }
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function createSeedState(): AppState {
  return {
    users: SEED_USERS,
    expenses: buildExpenses(),
    settings: SEED_SETTINGS,
    currentUserId: "u1",
  };
}
