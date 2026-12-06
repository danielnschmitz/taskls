import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Timer,
  Users,
  UserCheck,
  CheckCircle2,
  Calendar,
  Filter,
  Search,
  Download,
  RefreshCw,
  ExternalLink,
  AlertCircle,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  BarChart3,
  Layers,
  Eye,
  EyeOff,
} from 'lucide-react';
import { JiraLeadTimeIssue, JiraLeadTimeResponse } from '../../types';
import { ExportChartButton } from '../ExportChartButton';

interface JiraNeoLeadTimeDashboardProps {
  onShowToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type DatePreset = 'all' | '12m' | 'ytd' | '90d' | 'custom';
type UserScopeFilter = 'sysmiddle' | 'all';
type SortField =
  | 'key'
  | 'summary'
  | 'canal'
  | 'status'
  | 'dt_producao'
  | 'sysmiddleDays'
  | 'neogridDays'
  | 'allUsersDays'
  | 'leadTimeCard';

interface ProductionCard extends JiraLeadTimeIssue {
  dt_producao: string;
  mes_ano_producao: string;
  sysmiddleDays: number;
  neogridDays: number;
  allUsersDays: number;
  leadTimeCard: number | null;
}

interface MonthlyPoint {
  monthKey: string;
  label: string;
  cardCount: number;
  avgSysMiddle: number;
  avgNeogrid: number;
  avgAllUsers: number;
  avgCardLeadTime: number;
  sysmiddlePct: number;
}

const MONTH_NAMES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function isProductionIssue(issue: JiraLeadTimeIssue): boolean {
  const norm = normalizeText(issue.status || '');
  if (!norm || norm === 'cancelado' || norm === 'desativado') return false;
  if (issue.dt_deploy_prd) return true;
  return (
    norm === 'em producao' ||
    norm === 'concluido' ||
    norm === 'finalizado' ||
    norm === 'resolvido' ||
    norm.includes('producao')
  );
}

function formatDateBr(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('pt-BR');
}

function formatMonthLabel(monthKey: string): string {
  const [yr, mo] = monthKey.split('-');
  const idx = parseInt(mo, 10) - 1;
  return `${MONTH_NAMES[idx] || mo}/${yr.substring(2)}`;
}

export const JiraNeoLeadTimeDashboard: React.FC<JiraNeoLeadTimeDashboardProps> = ({ onShowToast }) => {
  const [data, setData] = useState<JiraLeadTimeResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Filtros
  const [userScope, setUserScope] = useState<UserScopeFilter>('sysmiddle');
  const [showComparisonLine, setShowComparisonLine] = useState<boolean>(true);
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [selectedCanal, setSelectedCanal] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [hoveredMonthIndex, setHoveredMonthIndex] = useState<number | null>(null);

  // Ordenação da tabela de cards
  const [sortField, setSortField] = useState<SortField>('dt_producao');
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  const fetchData = useCallback(
    async (isForceRefresh: boolean = false) => {
      if (isForceRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setFetchError(null);

      try {
        const params = new URLSearchParams({
          project: 'NEO',
          issuetype: 'Ativação',
        });
        if (isForceRefresh) {
          params.set('refresh', 'true');
        }

        const res = await fetch(`/api/dashboards/jira-lead-time?${params.toString()}`);
        const json = await res.json();

        if (!res.ok) {
          throw new Error(json.error || 'Erro ao carregar dados do Jira');
        }

        setData(json);
        if (isForceRefresh) {
          onShowToast('Dados atualizados diretamente do Jira!', 'success');
        }
      } catch (err: any) {
        console.error(err);
        setFetchError(err.message || 'Erro ao comunicar com a API do Jira');
        onShowToast(err.message || 'Erro ao carregar lead time de produção', 'error');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [onShowToast]
  );

  useEffect(() => {
    fetchData(false);
  }, [fetchData]);

  // Cards que entraram em produção na Neogrid
  const productionCards = useMemo<ProductionCard[]>(() => {
    if (!data?.issues) return [];

    const result: ProductionCard[] = [];
    for (const issue of data.issues) {
      if (!isProductionIssue(issue)) continue;
      const dtProducao = issue.dt_deploy_prd || issue.dt_finalizado;
      if (!dtProducao) continue;

      const parsedDate = new Date(dtProducao);
      if (Number.isNaN(parsedDate.getTime())) continue;

      const mesAno = parsedDate.toISOString().substring(0, 7);

      let sysmiddleDays = 0;
      let neogridDays = 0;
      for (const entry of issue.user_status_times || []) {
        if (!entry.user || entry.days <= 0) continue;
        if (entry.user.toLowerCase().includes('neogrid')) {
          neogridDays += entry.days;
        } else {
          sysmiddleDays += entry.days;
        }
      }

      sysmiddleDays = parseFloat(sysmiddleDays.toFixed(1));
      neogridDays = parseFloat(neogridDays.toFixed(1));
      const allUsersDays = parseFloat((sysmiddleDays + neogridDays).toFixed(1));

      result.push({
        ...issue,
        dt_producao: dtProducao,
        mes_ano_producao: mesAno,
        sysmiddleDays,
        neogridDays,
        allUsersDays,
        leadTimeCard: issue.lead_time_bruto,
      });
    }

    return result;
  }, [data]);

  const availableCanais = useMemo(() => {
    const set = new Set<string>();
    for (const c of productionCards) {
      if (c.canal && c.canal !== 'Não Definido' && c.canal.trim() !== '') {
        set.add(c.canal);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [productionCards]);

  // Cards filtrados por período, canal e busca
  const filteredCards = useMemo(() => {
    const now = new Date();
    let filterStart: Date | null = null;
    let filterEnd: Date | null = null;

    if (datePreset === '90d') {
      filterStart = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      filterEnd = now;
    } else if (datePreset === 'ytd') {
      filterStart = new Date(now.getFullYear(), 0, 1);
      filterEnd = now;
    } else if (datePreset === '12m') {
      filterStart = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
      filterEnd = now;
    } else if (datePreset === 'custom') {
      if (customStartDate) filterStart = new Date(`${customStartDate}T00:00:00`);
      if (customEndDate) filterEnd = new Date(`${customEndDate}T23:59:59`);
    }

    const q = searchQuery.toLowerCase().trim();

    return productionCards.filter((card) => {
      if (selectedCanal !== 'all' && card.canal !== selectedCanal) {
        return false;
      }

      if (filterStart || filterEnd) {
        const d = new Date(card.dt_producao);
        if (filterStart && d < filterStart) return false;
        if (filterEnd && d > filterEnd) return false;
      }

      if (q) {
        const matchesKey = card.key.toLowerCase().includes(q);
        const matchesSummary = card.summary.toLowerCase().includes(q);
        const matchesCanal = Boolean(card.canal && card.canal.toLowerCase().includes(q));
        if (!matchesKey && !matchesSummary && !matchesCanal) {
          return false;
        }
      }

      return true;
    });
  }, [productionCards, datePreset, customStartDate, customEndDate, selectedCanal, searchQuery]);

  // Agregações mensais e KPIs globais
  const analytics = useMemo(() => {
    const monthlyMap = new Map<
      string,
      {
        cardCount: number;
        sumSysMiddle: number;
        sumNeogrid: number;
        sumAllUsers: number;
        sumCardLeadTime: number;
        cardLeadTimeCount: number;
      }
    >();

    let totalSysMiddle = 0;
    let totalNeogrid = 0;
    let totalAllUsers = 0;
    let totalCardLeadTime = 0;
    let cardLeadTimeCount = 0;

    for (const card of filteredCards) {
      totalSysMiddle += card.sysmiddleDays;
      totalNeogrid += card.neogridDays;
      totalAllUsers += card.allUsersDays;
      if (card.leadTimeCard !== null && card.leadTimeCard !== undefined) {
        totalCardLeadTime += card.leadTimeCard;
        cardLeadTimeCount++;
      }

      const mKey = card.mes_ano_producao;
      const curr = monthlyMap.get(mKey) || {
        cardCount: 0,
        sumSysMiddle: 0,
        sumNeogrid: 0,
        sumAllUsers: 0,
        sumCardLeadTime: 0,
        cardLeadTimeCount: 0,
      };
      curr.cardCount++;
      curr.sumSysMiddle += card.sysmiddleDays;
      curr.sumNeogrid += card.neogridDays;
      curr.sumAllUsers += card.allUsersDays;
      if (card.leadTimeCard !== null && card.leadTimeCard !== undefined) {
        curr.sumCardLeadTime += card.leadTimeCard;
        curr.cardLeadTimeCount++;
      }
      monthlyMap.set(mKey, curr);
    }

    const totalCards = filteredCards.length;
    const avgSysMiddle = totalCards > 0 ? parseFloat((totalSysMiddle / totalCards).toFixed(1)) : 0;
    const avgNeogrid = totalCards > 0 ? parseFloat((totalNeogrid / totalCards).toFixed(1)) : 0;
    const avgAllUsers = totalCards > 0 ? parseFloat((totalAllUsers / totalCards).toFixed(1)) : 0;
    const avgCardLeadTime = cardLeadTimeCount > 0 ? parseFloat((totalCardLeadTime / cardLeadTimeCount).toFixed(1)) : 0;
    const sysmiddleSharePct = totalAllUsers > 0 ? Math.round((totalSysMiddle / totalAllUsers) * 100) : 0;

    const byMonth: MonthlyPoint[] = Array.from(monthlyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([monthKey, m]) => {
        const mAvgSys = parseFloat((m.sumSysMiddle / m.cardCount).toFixed(1));
        const mAvgNeo = parseFloat((m.sumNeogrid / m.cardCount).toFixed(1));
        const mAvgAll = parseFloat((m.sumAllUsers / m.cardCount).toFixed(1));
        const mAvgCard = m.cardLeadTimeCount > 0 ? parseFloat((m.sumCardLeadTime / m.cardLeadTimeCount).toFixed(1)) : 0;
        const pct = m.sumAllUsers > 0 ? Math.round((m.sumSysMiddle / m.sumAllUsers) * 100) : 0;
        return {
          monthKey,
          label: formatMonthLabel(monthKey),
          cardCount: m.cardCount,
          avgSysMiddle: mAvgSys,
          avgNeogrid: mAvgNeo,
          avgAllUsers: mAvgAll,
          avgCardLeadTime: mAvgCard,
          sysmiddlePct: pct,
        };
      });

    const activeAvg = userScope === 'sysmiddle' ? avgSysMiddle : avgAllUsers;

    // Melhor mês e último mês para KPI de tendência
    let bestMonth: { label: string; value: number } | null = null;
    for (const m of byMonth) {
      const val = userScope === 'sysmiddle' ? m.avgSysMiddle : m.avgAllUsers;
      if (!bestMonth || val < bestMonth.value) {
        bestMonth = { label: m.label, value: val };
      }
    }

    const lastMonth = byMonth.length > 0 ? byMonth[byMonth.length - 1] : null;
    const prevMonth = byMonth.length > 1 ? byMonth[byMonth.length - 2] : null;
    const lastVal = lastMonth ? (userScope === 'sysmiddle' ? lastMonth.avgSysMiddle : lastMonth.avgAllUsers) : 0;
    const prevVal = prevMonth ? (userScope === 'sysmiddle' ? prevMonth.avgSysMiddle : prevMonth.avgAllUsers) : 0;
    const monthDelta = lastMonth && prevMonth ? parseFloat((lastVal - prevVal).toFixed(1)) : null;

    return {
      totalCards,
      avgSysMiddle,
      avgNeogrid,
      avgAllUsers,
      avgCardLeadTime,
      sysmiddleSharePct,
      activeAvg,
      byMonth,
      bestMonth,
      lastMonth,
      lastVal,
      monthDelta,
    };
  }, [filteredCards, userScope]);

  // Ordenação da tabela
  const sortedCards = useMemo(() => {
    const copy = [...filteredCards];
    copy.sort((a, b) => {
      let va: string | number = '';
      let vb: string | number = '';

      switch (sortField) {
        case 'key':
          va = a.key;
          vb = b.key;
          break;
        case 'summary':
          va = a.summary;
          vb = b.summary;
          break;
        case 'canal':
          va = a.canal || '';
          vb = b.canal || '';
          break;
        case 'status':
          va = a.status;
          vb = b.status;
          break;
        case 'dt_producao':
          va = new Date(a.dt_producao).getTime();
          vb = new Date(b.dt_producao).getTime();
          break;
        case 'sysmiddleDays':
          va = a.sysmiddleDays;
          vb = b.sysmiddleDays;
          break;
        case 'neogridDays':
          va = a.neogridDays;
          vb = b.neogridDays;
          break;
        case 'allUsersDays':
          va = a.allUsersDays;
          vb = b.allUsersDays;
          break;
        case 'leadTimeCard':
          va = a.leadTimeCard ?? -1;
          vb = b.leadTimeCard ?? -1;
          break;
      }

      if (typeof va === 'number' && typeof vb === 'number') {
        return sortAsc ? va - vb : vb - va;
      }
      return sortAsc
        ? String(va).localeCompare(String(vb))
        : String(vb).localeCompare(String(va));
    });
    return copy;
  }, [filteredCards, sortField, sortAsc]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === 'key' || field === 'summary');
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) return <ArrowUpDown className="w-3 h-3 opacity-40" />;
    return sortAsc ? <ArrowUp className="w-3 h-3 text-indigo-500" /> : <ArrowDown className="w-3 h-3 text-indigo-500" />;
  };

  const handleExportCsv = () => {
    if (sortedCards.length === 0) {
      onShowToast('Não há dados para exportar.', 'info');
      return;
    }

    const escapeCsv = (val: unknown) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers = [
      'Chave',
      'Resumo',
      'Canal',
      'Status',
      'Data Produção',
      'Mês Produção',
      'Tempo SysMiddle (dias)',
      'Tempo Neogrid (dias)',
      'Tempo Todos Usuários (dias)',
      'Lead Time Total Card (dias)',
      'URL',
    ];

    const rows = sortedCards.map((c) =>
      [
        escapeCsv(c.key),
        escapeCsv(c.summary),
        escapeCsv(c.canal || '-'),
        escapeCsv(c.status),
        escapeCsv(formatDateBr(c.dt_producao)),
        escapeCsv(c.mes_ano_producao),
        escapeCsv(c.sysmiddleDays),
        escapeCsv(c.neogridDays),
        escapeCsv(c.allUsersDays),
        escapeCsv(c.leadTimeCard ?? ''),
        escapeCsv(c.url),
      ].join(',')
    );

    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lead-time-producao-neogrid-${new Date().toISOString().substring(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast('CSV exportado com sucesso!', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Barra de Controles e Filtros */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1628]/90 border border-slate-200 dark:border-slate-800 shadow-lg space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Filtro Principal: SysMiddle vs Todos os Usuários */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-indigo-500" />
              Responsável no Card:
            </span>
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setUserScope('sysmiddle')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  userScope === 'sysmiddle'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                title="Considera apenas o tempo em que usuários SysMiddle (diferentes de Neogrid) ficaram responsáveis pelo card"
              >
                <UserCheck className="w-3.5 h-3.5" />
                Apenas SysMiddle
              </button>
              <button
                type="button"
                onClick={() => setUserScope('all')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  userScope === 'all'
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                title="Considera o tempo de todos os usuários responsáveis (SysMiddle + Neogrid)"
              >
                <Users className="w-3.5 h-3.5" />
                Todos os Usuários
              </button>
            </div>
          </div>

          {/* Ações */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={isLoading || sortedCards.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar CSV
            </button>
            <button
              type="button"
              onClick={() => fetchData(true)}
              disabled={isLoading || isRefreshing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              {isRefreshing ? 'Atualizando...' : 'Atualizar Jira'}
            </button>
          </div>
        </div>

        {/* Filtros Secundários: Período, Canal e Busca */}
        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
          {/* Período */}
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={datePreset}
              onChange={(e) => setDatePreset(e.target.value as DatePreset)}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            >
              <option value="all">Todo o Histórico</option>
              <option value="12m">Últimos 12 meses</option>
              <option value="ytd">Este Ano (YTD)</option>
              <option value="90d">Últimos 90 dias</option>
              <option value="custom">Período Personalizado</option>
            </select>
          </div>

          {datePreset === 'custom' && (
            <div className="flex items-center gap-1.5 text-xs">
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              />
              <span className="text-slate-400">até</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {/* Canal */}
          {availableCanais.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={selectedCanal}
                onChange={(e) => setSelectedCanal(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              >
                <option value="all">Todos os Canais</option>
                {availableCanais.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Busca */}
          <div className="relative flex-1 min-w-[200px] max-w-xs ml-auto">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar card (NEO-...) ou resumo..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
          </div>
        </div>
      </div>

      {/* Estado de Erro */}
      {fetchError && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 flex items-center gap-3 text-rose-700 dark:text-rose-300 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{fetchError}</span>
        </div>
      )}

      {/* Estado de Loading */}
      {isLoading ? (
        <div className="p-16 rounded-2xl bg-white dark:bg-[#0e1628]/90 border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center gap-3">
          <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin" />
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
            Carregando histórico de produção e responsáveis da Neogrid...
          </p>
        </div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* KPI 1: Lead Time Médio (Filtro Atual) */}
            <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1628]/90 border border-slate-200 dark:border-slate-800 shadow-lg">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Lead Time Médio
                </span>
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                    userScope === 'sysmiddle'
                      ? 'bg-indigo-500/10 text-indigo-500'
                      : 'bg-cyan-500/10 text-cyan-500'
                  }`}
                >
                  <Timer className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-slate-900 dark:text-white">
                  {analytics.activeAvg}d
                </span>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                    userScope === 'sysmiddle'
                      ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                      : 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400'
                  }`}
                >
                  {userScope === 'sysmiddle' ? 'Apenas SysMiddle' : 'Todos Usuários'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                {userScope === 'sysmiddle'
                  ? `Todos os usuários: ${analytics.avgAllUsers}d • Card total: ${analytics.avgCardLeadTime}d`
                  : `Apenas SysMiddle: ${analytics.avgSysMiddle}d • Card total: ${analytics.avgCardLeadTime}d`}
              </p>
            </div>

            {/* KPI 2: Cards em Produção */}
            <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1628]/90 border border-slate-200 dark:border-slate-800 shadow-lg">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Cards em Produção
                </span>
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-slate-900 dark:text-white">
                  {analytics.totalCards}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  em {analytics.byMonth.length} {analytics.byMonth.length === 1 ? 'mês' : 'meses'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                Média de{' '}
                <strong className="text-slate-700 dark:text-slate-300">
                  {analytics.byMonth.length > 0
                    ? (analytics.totalCards / analytics.byMonth.length).toFixed(1)
                    : 0}
                </strong>{' '}
                cards/mês
              </p>
            </div>

            {/* KPI 3: Distribuição SysMiddle vs Neogrid */}
            <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1628]/90 border border-slate-200 dark:border-slate-800 shadow-lg">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  SysMiddle vs Neogrid
                </span>
                <div className="w-8 h-8 rounded-xl bg-violet-500/10 text-violet-500 flex items-center justify-center">
                  <Layers className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-slate-900 dark:text-white">
                  {analytics.sysmiddleSharePct}%
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  tempo SysMiddle
                </span>
              </div>
              <div className="mt-2 w-full h-1.5 rounded-full bg-amber-400/30 overflow-hidden">
                <div
                  className="h-full bg-indigo-500 rounded-full transition-all"
                  style={{ width: `${analytics.sysmiddleSharePct}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                SysMiddle: <strong>{analytics.avgSysMiddle}d</strong> &bull; Neogrid:{' '}
                <strong>{analytics.avgNeogrid}d</strong>
              </p>
            </div>

            {/* KPI 4: Último Mês & Tendência */}
            <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1628]/90 border border-slate-200 dark:border-slate-800 shadow-lg">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Último Mês
                </span>
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                  {analytics.monthDelta !== null && analytics.monthDelta <= 0 ? (
                    <TrendingDown className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <TrendingUp className="w-4 h-4 text-amber-500" />
                  )}
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-slate-900 dark:text-white">
                  {analytics.lastMonth ? `${analytics.lastVal}d` : '-'}
                </span>
                {analytics.lastMonth && (
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    ({analytics.lastMonth.label})
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                {analytics.monthDelta !== null ? (
                  <span
                    className={
                      analytics.monthDelta <= 0
                        ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                        : 'text-rose-600 dark:text-rose-400 font-semibold'
                    }
                  >
                    {analytics.monthDelta > 0 ? `+${analytics.monthDelta}d` : `${analytics.monthDelta}d`} vs mês anterior
                  </span>
                ) : (
                  'Sem mês anterior para comparar'
                )}
                {analytics.bestMonth && ` • Melhor: ${analytics.bestMonth.label} (${analytics.bestMonth.value}d)`}
              </p>
            </div>
          </div>

          {/* Gráfico Principal: Evolução Mês a Mês */}
          <div
            id="chart-neo-lead-time-monthly"
            className="p-5 rounded-2xl bg-white dark:bg-[#0e1628]/90 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-indigo-500" />
                  Evolução Mensal do Lead Time Médio em Produção (Neogrid)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Filtro ativo:{' '}
                  <strong className="text-slate-700 dark:text-slate-200">
                    {userScope === 'sysmiddle'
                      ? 'Apenas usuários SysMiddle (≠ Neogrid)'
                      : 'Todos os usuários (SysMiddle + Neogrid)'}
                  </strong>{' '}
                  &bull; Agrupado pelo mês de entrada em produção
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowComparisonLine(!showComparisonLine)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    showComparisonLine
                      ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                  }`}
                  title="Exibir ou ocultar a linha comparativa"
                >
                  {showComparisonLine ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  Comparar {userScope === 'sysmiddle' ? 'Todos' : 'SysMiddle'}
                </button>

                <ExportChartButton
                  targetId="chart-neo-lead-time-monthly"
                  fileName="lead-time-producao-neogrid-mensal"
                  onShowToast={onShowToast}
                />
              </div>
            </div>

            {/* Legenda */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                  <span
                    className={`w-3 h-1.5 rounded-full ${
                      userScope === 'sysmiddle' ? 'bg-indigo-500' : 'bg-cyan-500'
                    }`}
                  />
                  <span>
                    {userScope === 'sysmiddle' ? 'Lead Time SysMiddle (dias)' : 'Lead Time Todos Usuários (dias)'}
                  </span>
                </div>
                {showComparisonLine && (
                  <div className="flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-400">
                    <span className="w-3 h-0.5 border-t-2 border-dashed border-amber-500" />
                    <span>
                      {userScope === 'sysmiddle' ? 'Todos Usuários (comparativo)' : 'Apenas SysMiddle (comparativo)'}
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-400">
                  <span className="w-3 h-0.5 border-t border-dashed border-emerald-500" />
                  <span>Média do Período ({analytics.activeAvg}d)</span>
                </div>
              </div>
            </div>

            {/* SVG Chart */}
            <div className="relative pt-2">
              {analytics.byMonth.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-14 text-center">
                  Nenhum card em produção encontrado para os filtros aplicados.
                </p>
              ) : (
                (() => {
                  const dataPoints = analytics.byMonth;
                  const svgW = 760;
                  const svgH = 270;
                  const padLeft = 48;
                  const padRight = 32;
                  const padTop = 28;
                  const padBottom = 40;
                  const plotW = svgW - padLeft - padRight;
                  const plotH = svgH - padTop - padBottom;

                  const allValues = dataPoints.flatMap((d) =>
                    showComparisonLine
                      ? [d.avgSysMiddle, d.avgAllUsers]
                      : [userScope === 'sysmiddle' ? d.avgSysMiddle : d.avgAllUsers]
                  );
                  const rawMax = Math.max(...allValues, analytics.activeAvg, 5);
                  const scaleMax =
                    rawMax <= 10
                      ? 10
                      : rawMax <= 20
                      ? 20
                      : rawMax <= 50
                      ? Math.ceil(rawMax / 10) * 10
                      : Math.ceil(rawMax / 20) * 20;

                  const yTicks = [
                    0,
                    Math.round(scaleMax * 0.25),
                    Math.round(scaleMax * 0.5),
                    Math.round(scaleMax * 0.75),
                    scaleMax,
                  ];

                  const points = dataPoints.map((d, i) => {
                    const x =
                      dataPoints.length > 1
                        ? padLeft + (i / (dataPoints.length - 1)) * plotW
                        : padLeft + plotW / 2;
                    const primaryVal = userScope === 'sysmiddle' ? d.avgSysMiddle : d.avgAllUsers;
                    const compVal = userScope === 'sysmiddle' ? d.avgAllUsers : d.avgSysMiddle;
                    const y = padTop + plotH - (primaryVal / scaleMax) * plotH;
                    const yComp = padTop + plotH - (compVal / scaleMax) * plotH;
                    return { ...d, index: i, x, y, yComp, primaryVal, compVal };
                  });

                  const createSmoothPath = (pts: { x: number; y: number }[]) => {
                    if (pts.length === 0) return '';
                    if (pts.length === 1) return `M ${pts[0].x},${pts[0].y}`;
                    let path = `M ${pts[0].x},${pts[0].y}`;
                    for (let i = 0; i < pts.length - 1; i++) {
                      const p0 = pts[i];
                      const p1 = pts[i + 1];
                      const cpX = (p0.x + p1.x) / 2;
                      path += ` C ${cpX},${p0.y} ${cpX},${p1.y} ${p1.x},${p1.y}`;
                    }
                    return path;
                  };

                  const primaryPath = createSmoothPath(points.map((p) => ({ x: p.x, y: p.y })));
                  const compPath = createSmoothPath(points.map((p) => ({ x: p.x, y: p.yComp })));
                  const areaPath =
                    points.length > 0
                      ? `${primaryPath} L ${points[points.length - 1].x},${padTop + plotH} L ${points[0].x},${padTop + plotH} Z`
                      : '';
                  const avgY = padTop + plotH - (analytics.activeAvg / scaleMax) * plotH;
                  const primaryColor = userScope === 'sysmiddle' ? '#6366f1' : '#06b6d4';

                  const hovered = hoveredMonthIndex !== null ? points[hoveredMonthIndex] : null;

                  return (
                    <div className="relative">
                      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto overflow-visible select-none">
                        <defs>
                          <linearGradient id="neoLtAreaGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={primaryColor} stopOpacity="0.30" />
                            <stop offset="100%" stopColor={primaryColor} stopOpacity="0.0" />
                          </linearGradient>
                        </defs>

                        {/* Grid Y */}
                        {yTicks.map((val) => {
                          const y = padTop + plotH - (val / scaleMax) * plotH;
                          return (
                            <g key={val}>
                              <line
                                x1={padLeft}
                                y1={y}
                                x2={svgW - padRight}
                                y2={y}
                                stroke="currentColor"
                                className="text-slate-200 dark:text-slate-800"
                                strokeWidth="1"
                                strokeDasharray="3 3"
                              />
                              <text
                                x={padLeft - 8}
                                y={y + 3}
                                textAnchor="end"
                                className="fill-slate-400 dark:fill-slate-500 text-[10px] font-medium"
                              >
                                {val}d
                              </text>
                            </g>
                          );
                        })}

                        {/* Linha de Média Geral */}
                        <line
                          x1={padLeft}
                          y1={avgY}
                          x2={svgW - padRight}
                          y2={avgY}
                          stroke="#10b981"
                          strokeWidth="1.2"
                          strokeDasharray="5 4"
                          opacity="0.8"
                        />

                        {/* Área sombreada */}
                        {areaPath && <path d={areaPath} fill="url(#neoLtAreaGrad)" />}

                        {/* Linha comparativa */}
                        {showComparisonLine && compPath && (
                          <path
                            d={compPath}
                            fill="none"
                            stroke="#f59e0b"
                            strokeWidth="2"
                            strokeDasharray="5 4"
                            opacity="0.85"
                          />
                        )}

                        {/* Linha principal */}
                        {primaryPath && (
                          <path
                            d={primaryPath}
                            fill="none"
                            stroke={primaryColor}
                            strokeWidth="2.8"
                            strokeLinecap="round"
                          />
                        )}

                        {/* Pontos e labels */}
                        {points.map((p) => {
                          const isHovered = hoveredMonthIndex === p.index;
                          const showLabel = points.length <= 16 || isHovered;
                          return (
                            <g
                              key={p.monthKey}
                              onMouseEnter={() => setHoveredMonthIndex(p.index)}
                              onMouseLeave={() => setHoveredMonthIndex(null)}
                              className="cursor-pointer"
                            >
                              {/* Área invisível maior para hover */}
                              <rect
                                x={p.x - 16}
                                y={padTop}
                                width={32}
                                height={plotH + padBottom}
                                fill="transparent"
                              />

                              {showComparisonLine && (
                                <circle
                                  cx={p.x}
                                  cy={p.yComp}
                                  r={isHovered ? 4 : 2.5}
                                  fill="#f59e0b"
                                  stroke="white"
                                  strokeWidth="1"
                                />
                              )}

                              <circle
                                cx={p.x}
                                cy={p.y}
                                r={isHovered ? 6 : 4}
                                fill={primaryColor}
                                stroke="white"
                                strokeWidth="1.8"
                              />

                              {showLabel && (
                                <text
                                  x={p.x}
                                  y={p.y - 10}
                                  textAnchor="middle"
                                  className="fill-slate-700 dark:fill-slate-200 text-[10px] font-bold"
                                >
                                  {p.primaryVal}d
                                </text>
                              )}

                              {/* Label Eixo X */}
                              <text
                                x={p.x}
                                y={padTop + plotH + 18}
                                textAnchor="middle"
                                className={`text-[10px] font-semibold ${
                                  isHovered
                                    ? 'fill-indigo-600 dark:fill-indigo-400'
                                    : 'fill-slate-500 dark:fill-slate-400'
                                }`}
                              >
                                {p.label}
                              </text>
                              <text
                                x={p.x}
                                y={padTop + plotH + 31}
                                textAnchor="middle"
                                className="fill-slate-400 dark:fill-slate-500 text-[9px]"
                              >
                                ({p.cardCount})
                              </text>
                            </g>
                          );
                        })}
                      </svg>

                      {/* Tooltip */}
                      {hovered && (
                        <div
                          className="pointer-events-none absolute z-20 px-3 py-2 rounded-xl bg-slate-900/95 text-white text-xs shadow-xl border border-slate-700 space-y-1 min-w-[190px]"
                          style={{
                            left: `${Math.min(Math.max((hovered.x / svgW) * 100, 12), 75)}%`,
                            top: '8px',
                          }}
                        >
                          <div className="font-bold text-indigo-300 border-b border-slate-700 pb-1 flex items-center justify-between">
                            <span>{hovered.label}</span>
                            <span className="text-slate-300 font-normal">{hovered.cardCount} cards</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-300">SysMiddle:</span>
                            <span className="font-bold text-indigo-300">{hovered.avgSysMiddle}d ({hovered.sysmiddlePct}%)</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-300">Neogrid:</span>
                            <span className="font-bold text-amber-300">{hovered.avgNeogrid}d</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-300">Todos Usuários:</span>
                            <span className="font-bold text-cyan-300">{hovered.avgAllUsers}d</span>
                          </div>
                          <div className="flex justify-between gap-4 pt-0.5 border-t border-slate-800 text-[11px]">
                            <span className="text-slate-400">Lead Time Card:</span>
                            <span className="text-slate-200">{hovered.avgCardLeadTime}d</span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()
              )}
            </div>
          </div>

          {/* Tabela Resumo Mensal */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1628]/90 border border-slate-200 dark:border-slate-800 shadow-xl space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-indigo-500" />
              Consolidado Mês a Mês
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase text-[10px]">
                    <th className="py-2.5 px-3">Mês</th>
                    <th className="py-2.5 px-3 text-right">Cards em PRD</th>
                    <th className="py-2.5 px-3 text-right">Média SysMiddle</th>
                    <th className="py-2.5 px-3 text-right">Média Neogrid</th>
                    <th className="py-2.5 px-3 text-right">Média Todos Usuários</th>
                    <th className="py-2.5 px-3 text-right">% SysMiddle</th>
                    <th className="py-2.5 px-3 text-right">Lead Time Card</th>
                    <th className="py-2.5 px-3 text-right">Tendência</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {analytics.byMonth.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500 italic">
                        Nenhum dado mensal disponível.
                      </td>
                    </tr>
                  ) : (
                    analytics.byMonth.map((m, idx) => {
                      const prev = idx > 0 ? analytics.byMonth[idx - 1] : null;
                      const currVal = userScope === 'sysmiddle' ? m.avgSysMiddle : m.avgAllUsers;
                      const prevVal = prev ? (userScope === 'sysmiddle' ? prev.avgSysMiddle : prev.avgAllUsers) : null;
                      const diff = prevVal !== null ? parseFloat((currVal - prevVal).toFixed(1)) : null;

                      return (
                        <tr
                          key={m.monthKey}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-200">
                            {m.label}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-slate-700 dark:text-slate-300">
                            {m.cardCount}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-bold ${
                              userScope === 'sysmiddle'
                                ? 'text-indigo-600 dark:text-indigo-400'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {m.avgSysMiddle}d
                          </td>
                          <td className="py-2.5 px-3 text-right text-amber-600 dark:text-amber-400 font-medium">
                            {m.avgNeogrid}d
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-bold ${
                              userScope === 'all'
                                ? 'text-cyan-600 dark:text-cyan-400'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {m.avgAllUsers}d
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-400">
                            {m.sysmiddlePct}%
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-500 dark:text-slate-400">
                            {m.avgCardLeadTime}d
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {diff === null ? (
                              <span className="text-slate-400">-</span>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-0.5 font-bold ${
                                  diff <= 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {diff > 0 ? `+${diff}d` : `${diff}d`}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tabela Detalhada de Cards */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1628]/90 border border-slate-200 dark:border-slate-800 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Detalhamento dos Cards em Produção ({sortedCards.length})
              </h3>
            </div>
            <div className="overflow-x-auto max-h-[460px]">
              <table className="w-full text-xs text-left">
                <thead className="sticky top-0 bg-white dark:bg-[#0e1628] z-10">
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase text-[10px]">
                    <th className="py-2.5 px-3 cursor-pointer" onClick={() => handleSort('key')}>
                      <span className="inline-flex items-center gap-1">Chave {renderSortIcon('key')}</span>
                    </th>
                    <th className="py-2.5 px-3 cursor-pointer" onClick={() => handleSort('summary')}>
                      <span className="inline-flex items-center gap-1">Resumo {renderSortIcon('summary')}</span>
                    </th>
                    <th className="py-2.5 px-3 cursor-pointer" onClick={() => handleSort('canal')}>
                      <span className="inline-flex items-center gap-1">Canal {renderSortIcon('canal')}</span>
                    </th>
                    <th className="py-2.5 px-3 cursor-pointer" onClick={() => handleSort('status')}>
                      <span className="inline-flex items-center gap-1">Status {renderSortIcon('status')}</span>
                    </th>
                    <th className="py-2.5 px-3 cursor-pointer" onClick={() => handleSort('dt_producao')}>
                      <span className="inline-flex items-center gap-1">Produção {renderSortIcon('dt_producao')}</span>
                    </th>
                    <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => handleSort('sysmiddleDays')}>
                      <span className="inline-flex items-center gap-1 justify-end">
                        SysMiddle {renderSortIcon('sysmiddleDays')}
                      </span>
                    </th>
                    <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => handleSort('neogridDays')}>
                      <span className="inline-flex items-center gap-1 justify-end">
                        Neogrid {renderSortIcon('neogridDays')}
                      </span>
                    </th>
                    <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => handleSort('allUsersDays')}>
                      <span className="inline-flex items-center gap-1 justify-end">
                        Todos {renderSortIcon('allUsersDays')}
                      </span>
                    </th>
                    <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => handleSort('leadTimeCard')}>
                      <span className="inline-flex items-center gap-1 justify-end">
                        Card Total {renderSortIcon('leadTimeCard')}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {sortedCards.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-500 italic">
                        Nenhum card encontrado.
                      </td>
                    </tr>
                  ) : (
                    sortedCards.map((card) => (
                      <tr
                        key={card.key}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-2.5 px-3 font-bold whitespace-nowrap">
                          <a
                            href={card.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline"
                          >
                            {card.key}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 max-w-xs truncate" title={card.summary}>
                          {card.summary}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {card.canal || '-'}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            {card.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {formatDateBr(card.dt_producao)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-bold ${
                            userScope === 'sysmiddle'
                              ? 'text-indigo-600 dark:text-indigo-400'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {card.sysmiddleDays}d
                        </td>
                        <td className="py-2.5 px-3 text-right text-amber-600 dark:text-amber-400 font-medium">
                          {card.neogridDays}d
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-bold ${
                            userScope === 'all'
                              ? 'text-cyan-600 dark:text-cyan-400'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {card.allUsersDays}d
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-500 dark:text-slate-400">
                          {card.leadTimeCard !== null ? `${card.leadTimeCard}d` : '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
