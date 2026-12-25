import type { ComponentType } from 'react';
import {
  Activity,
  BarChart3,
  Bookmark,
  Bot,
  Brain,
  Calendar,
  CandlestickChart,
  CreditCard,
  FileText,
  GraduationCap,
  LayoutDashboard,
  MessageCircle,
  Radar,
  Radio,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Signal,
  Sparkles,
  Target,
  User,
  Users,
  Wand2,
} from 'lucide-react';
import type { SkeletonVariant } from './TabSkeleton';

export type TabCategory = 'core' | 'trading' | 'analytics' | 'commercial' | 'chat';

export interface WorkspaceTabDef {
  id: string;
  label: string;
  shortLabel?: string;
  category: TabCategory;
  skeleton: SkeletonVariant;
  Icon: ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  hasFilter?: boolean;
  hasRefresh?: boolean;
  description: string;
}

/**
 * Mobile bottom bar: EXACTLY 5 primary icons (Apple HIG 44x44px+ targets)
 */
export const PRIMARY_NAV_TABS: WorkspaceTabDef[] = [
  {
    id: 'prezentare',
    label: 'Dashboard',
    shortLabel: 'Dashboard',
    category: 'core',
    skeleton: 'default',
    Icon: LayoutDashboard,
    hasRefresh: true,
    hasFilter: true,
    description: 'Prezentare generală Plan G4 & KPI',
  },
  {
    id: 'trading',
    label: 'Trading',
    shortLabel: 'Trading',
    category: 'trading',
    skeleton: 'trading',
    Icon: CandlestickChart,
    hasRefresh: true,
    hasFilter: true,
    description: 'Grafic GC=F, Order Book și comenzi',
  },
  {
    id: 'strategic',
    label: 'Plan G4',
    shortLabel: 'Plan G4',
    category: 'core',
    skeleton: 'default',
    Icon: Target,
    hasRefresh: true,
    hasFilter: false,
    description: 'Strategie 90 zile, WikiFX și decizii',
  },
  {
    id: 'hermes',
    label: 'Hermes',
    shortLabel: 'Hermes',
    category: 'chat',
    skeleton: 'chat',
    Icon: Bot,
    hasRefresh: true,
    hasFilter: false,
    description: 'Orchestrator Telegram & comenzi plan',
  },
  {
    id: 'profile',
    label: 'Profile',
    shortLabel: 'Profile',
    category: 'commercial',
    skeleton: 'commercial',
    Icon: User,
    hasRefresh: false,
    hasFilter: false,
    description: 'Cont, rol și preferințe aplicație',
  },
];

/**
 * "More" drawer tabs: remaining workspace tabs + existing AMX Team tabs
 * so ZERO elements disappear on mobile.
 */
export const MORE_DRAWER_TABS: WorkspaceTabDef[] = [
  // Trading category
  {
    id: 'signals',
    label: 'Signals',
    category: 'trading',
    skeleton: 'trading',
    Icon: Signal,
    hasRefresh: true,
    hasFilter: true,
    description: 'Semnale active și alerte de piață',
  },
  {
    id: 'copy-trading',
    label: 'Copy Trading',
    category: 'trading',
    skeleton: 'trading',
    Icon: Users,
    hasRefresh: true,
    hasFilter: true,
    description: 'Urmărire strategii și alocare risc',
  },
  {
    id: 'whale-radar',
    label: 'Whale Radar',
    category: 'trading',
    skeleton: 'trading',
    Icon: Radar,
    hasRefresh: true,
    hasFilter: true,
    description: 'Detectare ordine mari instituționale',
  },
  // Analytics category
  {
    id: 'analytics',
    label: 'Analytics',
    category: 'analytics',
    skeleton: 'analytics',
    Icon: BarChart3,
    hasRefresh: true,
    hasFilter: true,
    description: 'Metrici de performanță și drawdown',
  },
  {
    id: 'ai-analysis',
    label: 'AI Analysis',
    category: 'analytics',
    skeleton: 'analytics',
    Icon: Brain,
    hasRefresh: true,
    hasFilter: true,
    description: 'Analiză tehnică și rezumate structurale',
  },
  {
    id: 'ai-insights',
    label: 'AI Insights',
    category: 'analytics',
    skeleton: 'analytics',
    Icon: Sparkles,
    hasRefresh: true,
    hasFilter: true,
    description: 'Observații de risc și tipare detectate',
  },
  {
    id: 'risk-lab',
    label: 'Risk Lab',
    category: 'analytics',
    skeleton: 'analytics',
    Icon: Activity,
    hasRefresh: true,
    hasFilter: true,
    description: 'Reguli Anti-Martingale și Anti-Moonshot',
  },
  {
    id: 'backtester',
    label: 'Backtester',
    category: 'analytics',
    skeleton: 'analytics',
    Icon: Wand2,
    hasRefresh: false,
    hasFilter: false,
    description: 'Wizard step-by-step pentru testare strategii',
  },
  {
    id: 'saved-configs',
    label: 'Saved Configs',
    category: 'analytics',
    skeleton: 'analytics',
    Icon: Bookmark,
    hasRefresh: false,
    hasFilter: true,
    description: 'Listă verticală cu swipe-to-delete',
  },
  // Commercial category
  {
    id: 'live-stream',
    label: 'Live Stream',
    category: 'commercial',
    skeleton: 'commercial',
    Icon: Radio,
    hasRefresh: true,
    hasFilter: false,
    description: 'Player full-width cu chat dedesubt',
  },
  {
    id: 'billing',
    label: 'Plans & Billing',
    category: 'commercial',
    skeleton: 'commercial',
    Icon: CreditCard,
    hasRefresh: false,
    hasFilter: false,
    description: 'Planuri challenge și facturare',
  },
  {
    id: 'courses',
    label: 'Courses',
    category: 'commercial',
    skeleton: 'commercial',
    Icon: GraduationCap,
    hasRefresh: false,
    hasFilter: true,
    description: 'Module educaționale cu progres',
  },
  {
    id: 'indicators',
    label: 'Indicators',
    category: 'commercial',
    skeleton: 'commercial',
    Icon: Target,
    hasRefresh: false,
    hasFilter: true,
    description: 'Indicatori tehnici cTrader',
  },
  {
    id: 'merch-store',
    label: 'Merch Store',
    category: 'commercial',
    skeleton: 'commercial',
    Icon: ShoppingBag,
    hasRefresh: false,
    hasFilter: true,
    description: 'Grid 2-col mobil / 4-col desktop',
  },
  {
    id: 'settings',
    label: 'Settings',
    category: 'commercial',
    skeleton: 'commercial',
    Icon: Settings,
    hasRefresh: false,
    hasFilter: false,
    description: 'Setări grupate stil iOS',
  },
  // Chat
  {
    id: 'trading-chat',
    label: 'Trading Chat',
    category: 'chat',
    skeleton: 'chat',
    Icon: MessageCircle,
    hasRefresh: false,
    hasFilter: false,
    description: 'Chat full-screen stil WhatsApp',
  },
  // Existing AMX Team Plan 90 tabs (kept 100% accessible)
  {
    id: 'etape',
    label: 'Etape 90z',
    category: 'core',
    skeleton: 'default',
    Icon: Calendar,
    hasRefresh: true,
    hasFilter: true,
    description: 'Progres zile lucrătoare pe etape',
  },
  {
    id: 'raportare',
    label: 'Raportare',
    category: 'core',
    skeleton: 'default',
    Icon: FileText,
    hasRefresh: true,
    hasFilter: true,
    description: 'Raport zilnic și arhivă email',
  },
  {
    id: 'audit',
    label: 'Audit',
    category: 'core',
    skeleton: 'default',
    Icon: ShieldAlert,
    hasRefresh: true,
    hasFilter: true,
    description: 'Jurnal conformitate și alerte',
  },
];

export const ALL_WORKSPACE_TABS: WorkspaceTabDef[] = [...PRIMARY_NAV_TABS, ...MORE_DRAWER_TABS];

export const DRAWER_CATEGORY_GROUPS: Array<{
  key: TabCategory;
  title: string;
}> = [
  { key: 'trading', title: 'Trading' },
  { key: 'analytics', title: 'Analiză & Risc' },
  { key: 'commercial', title: 'Comercial & Cont' },
  { key: 'chat', title: 'Comunicare' },
  { key: 'core', title: 'AMX Plan G4' },
];

export function getTabDefinition(tabId: string): WorkspaceTabDef {
  return ALL_WORKSPACE_TABS.find((t) => t.id === tabId) ?? PRIMARY_NAV_TABS[0];
}
