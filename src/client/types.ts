export type TaskType = 'weekly' | 'once' | 'monthly' | 'none';
export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type MonthlyType = 'day_of_month' | 'pattern';
export type MonthlyPattern = 'first' | 'second' | 'third' | 'fourth' | 'last';

export interface SubtaskItem {
  id: string;
  title: string;
  completed: boolean;
}

export interface CategoryInfo {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export interface DndStatus {
  enabled: boolean;
  until: string | null;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  type: TaskType;
  priority: Priority;
  category: string;
  due_date: string | null;
  weekly_days: number[] | null;
  monthly_type: MonthlyType | null;
  monthly_day: number | null;
  monthly_pattern: MonthlyPattern | null;
  monthly_weekday: number | null;
  notification_times: string[];
  is_completed: boolean;
  completed_at: string | null;
  subtasks?: SubtaskItem[];
  snoozed_until?: string | null;
  created_at: string;
  updated_at: string;
  // Dynamic fields from dashboard
  occurrence_date?: string;
  is_completed_for_date?: boolean;
  next_occurrence?: string | null;
}

export interface DayData {
  date: string; // 'YYYY-MM-DD'
  dayOfWeek: number; // 0-6
  dayName: string; // 'Segunda-feira'
  dayNumber: number; // 1-31
  monthName: string; // 'set'
  isToday: boolean;
  tasks: Task[];
}

export interface WeekData {
  startDate: string;
  endDate: string;
  days: DayData[];
}

export interface DashboardData {
  week: WeekData;
  upcoming: Task[];
  backlog: Task[];
  categories?: CategoryInfo[];
  dnd?: DndStatus;
}

export interface TaskFormData {
  id?: string;
  title: string;
  description: string;
  type: TaskType;
  priority: Priority;
  category: string;
  due_date: string;
  weekly_days: number[];
  monthly_type: MonthlyType;
  monthly_day: number;
  monthly_pattern: MonthlyPattern;
  monthly_weekday: number;
  notification_times: string[];
  subtasks: SubtaskItem[];
}

export interface JiraDemand {
  id: string;
  key: string;
  summary: string;
  duedate: string; // 'YYYY-MM-DD'
  project: {
    key: string;
    name: string;
  };
  rawStatus: string;
  displayStatus: string;
  assignee: {
    displayName: string;
    avatarUrl?: string;
  } | null;
  epic: {
    key: string;
    summary?: string;
  } | null;
  industry: string | null;
  layout: string | null;
  canal?: string | null;
  analistaResponsavel?: string | null;
  isBlocked?: boolean;
  blockedReason?: string | null;
  url: string;
}

export interface JiraDayGroup {
  date: string; // 'YYYY-MM-DD'
  dayOfWeek: number; // 1-5 (Segunda a Sexta)
  dayName: string;
  dayNumber: number;
  monthName: string;
  isToday: boolean;
  demands: JiraDemand[];
}

export interface JiraTimelineSection {
  demands: JiraDemand[];
  total: number;
}

export interface JiraWeekResponse {
  startDate: string;
  endDate: string;
  days: JiraDayGroup[];
  totalDemands: number;
  lastUpdated: string;
  overdue?: JiraTimelineSection;
  future?: JiraTimelineSection;
}

export interface JiraConfig {
  domain: string;
  email: string;
  api_token?: string;
  projects: string[];
  statuses: string[];
  custom_fields?: {
    industry: string;
    layout: string;
  };
  ignored_fields?: string[];
  defaultIgnoredFields?: string[];
  ignored_users?: string[];
  recentAuthors?: string[];
  hasApiToken?: boolean;
  allPossibleStatuses?: string[];
}

export type ModuleType = 'tasks' | 'cards' | 'health' | 'dashboards' | 'projects' | 'settings';

export interface CardTemplate {
  id: string;
  userId?: string;
  title: string;
  description?: string | null;
  category: string;
  content: string;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SavedCard {
  id: string;
  userId: string;
  templateId?: string | null;
  templateTitle?: string;
  title: string;
  macroValues: Record<string, string>;
  contentMarkdown: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CardMacro {
  name: string;
  label: string;
  isMultiline: boolean;
}

export type JiraEventType =
  | 'status_changed'
  | 'flagged_changed'
  | 'comment_added'
  | 'issue_created'
  | 'assignee_changed'
  | 'field_updated';

export interface JiraEventDiff {
  field: string;
  label: string;
  from?: string | null;
  to?: string | null;
  text?: string;
  isBlocked?: boolean;
  [key: string]: any;
}

export interface JiraReviewEvent {
  id: number;
  eventId: string;
  issueKey: string;
  issueId?: string;
  projectKey: string;
  summary: string;
  eventType: JiraEventType;
  authorName: string;
  authorAvatar?: string | null;
  eventTime: string;
  diff: JiraEventDiff;
  cardData: JiraDemand;
  isReviewed: boolean;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  createdAt: string;
}

export interface JiraEventsResponse {
  events: JiraReviewEvent[];
  totalPending: number;
  totalReviewed: number;
  total: number;
  availableProjects?: string[];
}

export interface JiraReviewGroup {
  groupId: string;
  issueKey: string;
  issueId?: string;
  projectKey: string;
  summary: string;
  authorName: string;
  authorAvatar?: string | null;
  eventTime: string;
  cardData: JiraDemand;
  isReviewed: boolean;
  events: JiraReviewEvent[];
}

// Módulo de Monitoramento de Integrações (Google Chat / Webhook)
export interface IntegrationErrorItem {
  id?: string;
  type?: string; // 'Distribuidor' | 'Empresa' | 'Item'
  erp?: string; // 'Protheus_NovaIndy' | 'Sankhya_v3' | 'Omie_v3' | 'W3ERP' | 'Consinco' | 'Carrefour' | etc
  message: string;
}

export interface IntegrationWidget {
  type: 'text' | 'keyValue' | 'decoratedText';
  label?: string;
  value: string;
  bottomLabel?: string;
}

export interface IntegrationSection {
  header?: string;
  widgets: IntegrationWidget[];
}

export interface IntegrationParsedData {
  items: IntegrationErrorItem[];
  details: Record<string, string>;
  sections: IntegrationSection[];
  severity: 'error' | 'warning' | 'info';
  category?: string;
  httpCode?: string;
  operation?: string;
  campaign?: string;
  rawText?: string;
}

export interface IntegrationReviewEvent {
  id: number;
  messageId: string;
  spaceId: string;
  spaceName?: string;
  senderName: string;
  senderAvatar?: string | null;
  headerTitle?: string;
  headerSubtitle?: string;
  summary: string;
  rawMessage: any;
  parsedData: IntegrationParsedData;
  eventTime: string;
  isReviewed: boolean;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  createdAt: string;
}

export interface IntegrationEventsResponse {
  events: IntegrationReviewEvent[];
  totalPending: number;
  totalReviewed: number;
  total: number;
  availableSenders: string[];
  availableSpaces: Array<{ id: string; name: string }>;
}

export interface GoogleChatSpaceConfig {
  id: string; // ex: 'spaces/AAAA12345'
  name: string; // Friendly name ex: 'Erros de Integração Neogrid'
}

export interface GoogleChatConfig {
  hasServiceAccount: boolean;
  serviceAccountEmail?: string;
  spaces: GoogleChatSpaceConfig[];
  pollIntervalMinutes: number;
  autoSyncEnabled: boolean;
  filterMode: 'all' | 'errors_only';
  filterKeywords: string[];
  ignoredKeywords: string[];
  ignoredSenders: string[];
  webhookUrl?: string;
}

// Módulo de Saúde & Peso
export interface WeightLog {
  id: string;
  weight: number;
  loggedAt: string;
  notes?: string | null;
  source: 'web' | 'telegram';
  diffFromPrevious?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface HealthGoal {
  targetWeight: number;
  initialWeight?: number | null;
  progressPercentage?: number;
  remainingKg?: number;
}

export interface HealthSummary {
  totalEntries: number;
  currentWeight: number | null;
  currentLoggedAt: string | null;
  previousWeight: number | null;
  recentDiff: number;
  initialWeight: number | null;
  totalDiff: number;
  minWeight: number | null;
  maxWeight: number | null;
  goal: HealthGoal | null;
}

export interface TelegramConfigStatus {
  hasToken: boolean;
  isBotActive: boolean;
  botUsername: string | null;
  isLinked: boolean;
  chatId: string | null;
}

export type BodyMeasureType = 'cintura' | 'abdomen';

export interface BodyMeasureLog {
  id: string;
  measureType: BodyMeasureType;
  value: number;
  loggedAt: string;
  notes?: string | null;
  source?: string;
  diffFromPrevious?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface MeasureTypeSummary {
  totalEntries: number;
  current: number | null;
  currentLoggedAt: string | null;
  previous: number | null;
  recentDiff: number;
  initial: number | null;
  totalDiff: number;
  min: number | null;
  max: number | null;
}

export interface MeasuresSummary {
  cintura: MeasureTypeSummary;
  abdomen: MeasureTypeSummary;
}

// ==========================================
// Módulo de Dashboards Analíticos
// ==========================================
export type DashboardId = 'lead-time-jira' | 'ativacoes-neo' | 'lead-time-neo';

export interface DashboardMetaItem {
  id: DashboardId;
  title: string;
  description: string;
  category: string;
  icon: string;
}

export interface JiraUserStatusTime {
  user: string;
  status: string;
  days: number;
}

export interface JiraLeadTimeIssue {
  key: string;
  summary: string;
  status: string;
  assignee?: string | null;
  issuetype: string;
  canal: string | null;
  isDone: boolean;
  created: string;
  dt_priorizado: string | null;
  dt_dev: string | null;
  dt_deploy_hml: string | null;
  dt_validacao: string | null;
  dt_deploy_prd: string | null;
  dt_finalizado: string | null;
  dias_bloqueado: number;
  dias_triagem: number | null;
  dias_pronto: number | null;
  dias_dev: number | null;
  dias_uat: number | null;
  dias_deploy: number | null;
  lead_time_bruto: number | null;
  lead_time_liquido: number | null;
  cycle_time_tecnico: number | null;
  cycle_time_liquido: number | null;
  user_status_times?: JiraUserStatusTime[];
  url: string;
}

export interface JiraLeadTimeResponse {
  project: string;
  availableProjects: string[];
  availableIssueTypes: string[];
  selectedIssueType: string;
  hasCanal?: boolean;
  totalIssues: number;
  lastUpdated: string;
  issues: JiraLeadTimeIssue[];
}

export interface StatusWorkflowStage {
  id: string;
  name: string;
  mappedStage: string;
  rank: number;
  color: string;
}

export interface NeoActivationConfig {
  mode: 'threshold' | 'custom';
  thresholdStatus: string;
  customStatuses?: string[];
}

export interface JiraNeoActivationIssue {
  key: string;
  summary: string;
  status: string;
  issuetype: string;
  quantidade_ativacoes: number;
  erp: string;
  industria: string;
  canal: string | null;
  tipo_integracao: string | null;
  tipo_ativacao: string | null;
  layout: string | null;
  setor: string | null;
  analista_responsavel: string | null;
  isEmProducao: boolean;
  dt_deploy_prd: string | null;
  dt_finalizado: string | null;
  dt_producao: string | null;
  mes_ano_producao: string | null;
  isAtivado?: boolean;
  dt_ativacao?: string | null;
  mes_ano_ativacao?: string | null;
  statusRank?: number;
  created: string;
  url: string;
}

export interface JiraNeoActivationsResponse {
  project: string;
  totalCards: number;
  totalAtivacoes: number;
  totalEmProducaoAtivacoes: number;
  totalEmProducaoCards: number;
  totalAtivadosAtivacoes?: number;
  totalAtivadosCards?: number;
  activationConfig?: NeoActivationConfig;
  workflowStages?: StatusWorkflowStage[];
  lastUpdated: string;
  issues: JiraNeoActivationIssue[];
  availableErps: string[];
  availableIndustrias: string[];
  availableStatuses: string[];
  availableCanais: string[];
  availableTiposIntegracao: string[];
}

export interface ProjectHoliday {
  date: string; // 'YYYY-MM-DD'
  name: string;
}

export interface ProjectSettings {
  delivered_users: string[];
  work_hours_per_day: number;
  plan_start_date: string;
  holidays: ProjectHoliday[];
  global_assignees?: string[];
  client_hours_markup_percent?: number;
  client_delivery_buffer_days?: number;
  issue_types?: string[];
}

export interface ProjectRecord {
  id: string;
  key: string;
  name: string;
  description?: string | null;
  jira_project_key?: string;
  settings?: ProjectSettings;
  created_at?: string;
  updated_at?: string;
}

export interface PlanItemInput {
  id?: string;
  issue_key: string;
  summary: string;
  status?: string;
  assignee_name: string;
  estimate_hours: number;
  sort_order: number;
  fixed_start_date?: string | null; // 'YYYY-MM-DD'
  metadata?: any;
}

export interface ScheduledPlanItem extends PlanItemInput {
  id: string;
  start_date: string; // 'YYYY-MM-DD'
  end_date: string;   // 'YYYY-MM-DD'
  working_days: number;
  fixed_start_date?: string | null; // 'YYYY-MM-DD'
}

export interface ProjectChangeLog {
  id?: number | string;
  project_key: string;
  event_type: 'order_changed' | 'date_changed';
  issue_key: string;
  summary: string;
  assignee_name?: string;
  old_value?: any;
  new_value?: any;
  description: string;
  created_at: string;
}

export interface ProjectBacklogIssue extends JiraDemand {
  status: string;
  issuetype: string;
  priority: string;
  created: string;
}

export interface ProjectBacklogGroup {
  status: string;
  count: number;
  issues: ProjectBacklogIssue[];
}

export interface ProjectBacklogResponse {
  project: string;
  totalBacklog: number;
  totalPlanned: number;
  availableAssignees: string[];
  groups: ProjectBacklogGroup[];
  lastUpdated: string;
}

export interface ProjectPlanResponse {
  project: string;
  items: ScheduledPlanItem[];
  settings: ProjectSettings;
  totalItems: number;
  totalHours: number;
}

export interface WahaConfig {
  baseUrl: string;
  apiKey: string;
  hasApiKey?: boolean;
  session: string;
  defaultGroupId: string;
  defaultGroupName?: string;
  jiraAuthorName: string;
}

export interface WahaTemplate {
  id: string;
  name: string;
  content: string;
  isDefault?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface WahaGroup {
  id: string;
  name: string;
}
