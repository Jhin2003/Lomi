export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export type AccountCardType = 'BANK' | 'DEBIT' | 'CREDIT';
export type AssetCategory =
  | 'CASH'
  | 'GOLD_JEWELRY'
  | 'WATCHES'
  | 'VEHICLES'
  | 'REAL_ESTATE'
  | 'EQUIPMENT'
  | 'OTHER';
export type InvestmentType = 'STOCKS' | 'CRYPTO' | 'ETF' | 'FUNDS' | 'BONDS' | 'OTHER';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type GoalPeriod = 'DAILY' | 'WEEKLY';

export interface AccountCard {
  id: string;
  nickname: string;
  bankName: string;
  type: AccountCardType;
  lastFour: string | null;
  creditLimit: number | null;
  balance: number;
  createdAt: string;
  updatedAt: string;
}

export interface PhysicalAsset {
  id: string;
  name: string;
  category: AssetCategory;
  purchaseValue: number;
  currentValue: number;
  notes: string | null;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Investment {
  id: string;
  platform: string;
  assetName: string;
  ticker: string | null;
  assetType: InvestmentType;
  quantity: number;
  averageCost: number;
  currentValue: number;
  createdAt: string;
  updatedAt: string;
}

export interface FinanceSummary {
  totalNetWorth: number;
  accountsCards: {
    subtotal: number;
    bankBalance: number;
    debitBalance: number;
    creditBalance: number;
    creditLimitTotal: number;
    count: number;
  };
  physicalAssets: {
    subtotal: number;
    purchaseTotal: number;
    count: number;
  };
  investments: {
    subtotal: number;
    costBasisTotal: number;
    byPlatform: { platform: string; subtotal: number; count: number }[];
    count: number;
  };
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string | null;
  startTime: string;
  endTime: string;
  category: string;
  color: string;
  allDay: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  dueDate: string | null;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Goal {
  id: string;
  title: string;
  period: GoalPeriod;
  targetCount: number;
  currentCount: number;
  unit: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Note {
  id: string;
  title: string;
  body: string;
  folder: string;
  tags: string[];
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export type GraphEdgeType = 'explicit' | 'tag' | 'suggested';

export interface NoteGraphNode {
  id: string;
  title: string;
  folder: string;
  tags: string[];
  pinned: boolean;
  excerpt: string;
  connectionCount: number;
  outgoingIds: string[];
  incomingIds: string[];
  updatedAt: string;
}

export interface NoteGraphEdge {
  id: string;
  source: string;
  target: string;
  type: GraphEdgeType;
  weight: number;
  label?: string;
}

export interface NoteGraphPayload {
  nodes: NoteGraphNode[];
  edges: NoteGraphEdge[];
  folders: string[];
  tags: string[];
}

export interface Habit {
  id: string;
  name: string;
  description: string | null;
  color: string;
  targetPerWeek: number;
  completedToday: boolean;
  streak: number;
  longestStreak: number;
  recentDates: string[];
}

export interface DailyCheckIn {
  id: string;
  date: string;
  mood: number;
  energy: number;
  sleepHours: number;
  reflection: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardOverview {
  finance: FinanceSummary;
  tasks: {
    items: Task[];
    completedCount: number;
    totalCount: number;
  };
  goals: Goal[];
  upcomingEvents: CalendarEvent[];
  lifestyle: {
    habits: Habit[];
    completedTodayCount: number;
    totalHabitsCount: number;
    latestCheckIn: DailyCheckIn | null;
  };
  recentNotes: Note[];
}

export interface RagRetrievedNote {
  id: string;
  title: string;
  folder: string;
  tags: string[];
  excerpt: string;
  score: number;
  role: 'seed' | 'graph-neighbor';
  hop: number;
  via?: string;
}

export interface RagRelationship {
  sourceId: string;
  sourceTitle: string;
  targetId: string;
  targetTitle: string;
  type: GraphEdgeType;
  label: string;
}

export interface AiTalkRagContext {
  enabled: boolean;
  graphEnabled: boolean;
  seedNotes: RagRetrievedNote[];
  graphNotes: RagRetrievedNote[];
  relationships: RagRelationship[];
  citedNoteIds: string[];
}

export interface AiChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  ragContext?: AiTalkRagContext;
}

export interface AiTalkStatus {
  reachable: boolean;
  model: string;
  modelReady: boolean;
  availableModels?: string[];
  message: string;
}
