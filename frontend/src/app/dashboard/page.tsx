'use client';

import React, { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import Sidebar from '../../components/Sidebar';
import IssueModal, { Issue } from '../../components/IssueModal';
import {
  Plus, Search, Filter, ChevronUp, ChevronDown, ChevronsUpDown,
  AlertCircle, Clock, CheckCircle2, XCircle, Trash2, Pencil, ExternalLink,
  MessageSquare, Tag, User as UserIcon, LayoutList, RefreshCw
} from 'lucide-react';
import Link from 'next/link';

// ─── Types ──────────────────────────────────────────────────────────────────

interface IssueMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

interface IssuesResponse {
  issues: Issue[];
  meta: IssueMeta;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.FC<any>; bg: string }> = {
  OPEN:        { label: 'Open',        icon: AlertCircle,   color: 'text-sky-400',     bg: 'bg-sky-950/40 border-sky-500/20' },
  IN_PROGRESS: { label: 'In Progress', icon: Clock,         color: 'text-amber-400',   bg: 'bg-amber-950/40 border-amber-500/20' },
  COMPLETED:   { label: 'Completed',   icon: CheckCircle2,  color: 'text-emerald-400', bg: 'bg-emerald-950/40 border-emerald-500/20' },
  CLOSED:      { label: 'Closed',      icon: XCircle,       color: 'text-slate-400',   bg: 'bg-slate-800/40 border-slate-600/20' },
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string; dot: string }> = {
  LOW:    { label: 'Low',    color: 'text-slate-400', dot: 'bg-slate-400' },
  MEDIUM: { label: 'Medium', color: 'text-amber-400', dot: 'bg-amber-400' },
  HIGH:   { label: 'High',   color: 'text-rose-400',  dot: 'bg-rose-400'  },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG['OPEN'];
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${cfg.color} ${cfg.bg}`}>
      <Icon className="h-3.5 w-3.5" />
      {cfg.label}
    </span>
  );
}

function PriorityDot({ priority }: { priority: string }) {
  const cfg = PRIORITY_CONFIG[priority] ?? PRIORITY_CONFIG['MEDIUM'];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${cfg.color}`}>
      <span className={`h-2 w-2 rounded-full ${cfg.dot}`}></span>
      {cfg.label}
    </span>
  );
}

function SkeletonRow() {
  return (
    <tr className="border-b border-border">
      {[...Array(7)].map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 bg-slate-800 rounded-lg animate-pulse w-full"></div>
        </td>
      ))}
    </tr>
  );
}

// ─── Sort icon helper ─────────────────────────────────────────────────────────

function SortIcon({ field, sortBy, sortOrder }: { field: string; sortBy: string; sortOrder: string }) {
  if (sortBy !== field) return <ChevronsUpDown className="h-3.5 w-3.5 opacity-30" />;
  return sortOrder === 'asc'
    ? <ChevronUp className="h-3.5 w-3.5 text-primary" />
    : <ChevronDown className="h-3.5 w-3.5 text-primary" />;
}

// ─── Main Dashboard Component ─────────────────────────────────────────────────

export default function DashboardPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();

  // Filter & Pagination state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState<Issue | null>(null);

  // ── Fetch issues ────────────────────────────────────────────────────────────
  const { data, isLoading, isFetching } = useQuery<IssuesResponse>({
    queryKey: ['issues', page, search, statusFilter, priorityFilter, sortBy, sortOrder],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, limit: 10, sortBy, sortOrder };
      if (search)         params.search = search;
      if (statusFilter)   params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;
      const res = await api.get('/issues', { params });
      return res.data;
    },
    placeholderData: (prev) => prev,
  });

  // ── Delete mutation ─────────────────────────────────────────────────────────
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/issues/${id}`),
    onSuccess: () => {
      toast('Issue deleted', 'Issue removed from the tracker.', 'success');
      queryClient.invalidateQueries({ queryKey: ['issues'] });
    },
    onError: (err: any) => {
      toast('Delete failed', err.message || 'Could not delete issue.', 'error');
    },
  });

  // ── Sort toggle ─────────────────────────────────────────────────────────────
  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
    setPage(1);
  };

  // ── Debounced search ────────────────────────────────────────────────────────
  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setPage(1);
  }, []);

  const handleModalSuccess = () => {
    queryClient.invalidateQueries({ queryKey: ['issues'] });
  };

  const openEdit = (issue: Issue) => {
    setEditingIssue(issue);
    setIsModalOpen(true);
  };

  const openCreate = () => {
    setEditingIssue(null);
    setIsModalOpen(true);
  };

  const issues = data?.issues ?? [];
  const meta   = data?.meta;

  // ── Metrics (derived from current page data) ────────────────────────────────
  const openCount       = issues.filter(i => i.status === 'OPEN').length;
  const inProgressCount = issues.filter(i => i.status === 'IN_PROGRESS').length;
  const completedCount  = issues.filter(i => i.status === 'COMPLETED').length;

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />

      <main className="flex-1 overflow-y-auto">
        {/* Page Header */}
        <div className="sticky top-0 z-10 glass-panel h-16 flex items-center justify-between px-8 border-b border-border">
          <div className="flex items-center gap-3">
            <LayoutList className="h-5 w-5 text-primary" />
            <h1 className="font-bold text-white text-lg">Issue Tracker</h1>
            {isFetching && !isLoading && (
              <RefreshCw className="h-4 w-4 text-primary animate-spin" />
            )}
          </div>
          <button
            id="create-issue-btn"
            onClick={openCreate}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-primary hover:bg-primary/90 transition-all shadow-lg shadow-primary/20 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New Issue
          </button>
        </div>

        <div className="p-8 space-y-6">
          {/* ── Stats Row ── */}
          <div className="grid grid-cols-4 gap-4">
            {[
              { label: 'Total Issues', value: meta?.totalItems ?? '—', icon: LayoutList, gradient: 'from-violet-500/10 to-indigo-500/5', iconColor: 'text-violet-400', border: 'border-violet-500/10' },
              { label: 'Open',         value: openCount,               icon: AlertCircle,   gradient: 'from-sky-500/10 to-blue-500/5',    iconColor: 'text-sky-400',    border: 'border-sky-500/10'    },
              { label: 'In Progress',  value: inProgressCount,         icon: Clock,         gradient: 'from-amber-500/10 to-orange-500/5', iconColor: 'text-amber-400',  border: 'border-amber-500/10'  },
              { label: 'Completed',    value: completedCount,          icon: CheckCircle2,  gradient: 'from-emerald-500/10 to-green-500/5',iconColor: 'text-emerald-400',border: 'border-emerald-500/10'},
            ].map(({ label, value, icon: Icon, gradient, iconColor, border }) => (
              <div key={label} className={`glass-card rounded-2xl p-5 border ${border} bg-gradient-to-br ${gradient}`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{label}</span>
                  <Icon className={`h-5 w-5 ${iconColor}`} />
                </div>
                <p className="text-3xl font-bold text-white mt-2">{isLoading ? '—' : value}</p>
              </div>
            ))}
          </div>

          {/* ── Filters ── */}
          <div className="glass-panel rounded-2xl p-4 border border-border flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <input
                id="search-issues"
                type="text"
                value={search}
                onChange={handleSearchChange}
                placeholder="Search issues by title or description..."
                className="w-full pl-10 pr-3 py-2.5 bg-slate-950/30 border border-border rounded-xl text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-primary transition-all"
              />
            </div>
            <select
              id="status-filter"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="py-2.5 px-3 bg-slate-950/30 border border-border rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary transition-all"
            >
              <option value="">All Statuses</option>
              <option value="OPEN">Open</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="CLOSED">Closed</option>
            </select>
            <select
              id="priority-filter"
              value={priorityFilter}
              onChange={(e) => { setPriorityFilter(e.target.value); setPage(1); }}
              className="py-2.5 px-3 bg-slate-950/30 border border-border rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary transition-all"
            >
              <option value="">All Priorities</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
            {(search || statusFilter || priorityFilter) && (
              <button
                onClick={() => { setSearch(''); setStatusFilter(''); setPriorityFilter(''); setPage(1); }}
                className="py-2.5 px-3 text-xs font-semibold text-slate-400 hover:text-white bg-slate-800/50 hover:bg-slate-700/50 border border-border rounded-xl transition-all cursor-pointer"
              >
                Clear Filters
              </button>
            )}
          </div>

          {/* ── Issues Table ── */}
          <div className="glass-panel rounded-2xl border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-slate-950/40">
                    {[
                      { label: 'Issue',     field: 'title' },
                      { label: 'Status',    field: 'status' },
                      { label: 'Priority',  field: 'priority' },
                      { label: 'Assignee',  field: null },
                      { label: 'Tags',      field: null },
                      { label: 'Due Date',  field: 'dueDate' },
                      { label: 'Actions',   field: null },
                    ].map(({ label, field }) => (
                      <th
                        key={label}
                        onClick={() => field && handleSort(field)}
                        className={`px-4 py-3 text-left text-xs font-bold text-slate-400 uppercase tracking-wider ${field ? 'cursor-pointer hover:text-white select-none' : ''}`}
                      >
                        <div className="flex items-center gap-1.5">
                          {label}
                          {field && <SortIcon field={field} sortBy={sortBy} sortOrder={sortOrder} />}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    [...Array(5)].map((_, i) => <SkeletonRow key={i} />)
                  ) : issues.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-16 text-slate-500">
                        <LayoutList className="h-10 w-10 mx-auto mb-3 opacity-20" />
                        <p className="font-semibold">No issues found</p>
                        <p className="text-xs mt-1">Try adjusting your filters or create a new issue</p>
                      </td>
                    </tr>
                  ) : (
                    issues.map((issue) => (
                      <tr key={issue.id} className="border-b border-border hover:bg-slate-800/20 transition-colors group">
                        {/* Title */}
                        <td className="px-4 py-3 max-w-[280px]">
                          <Link href={`/issues/${issue.id}`} className="font-semibold text-white hover:text-primary transition-colors line-clamp-1">
                            {issue.title}
                          </Link>
                          <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                            <MessageSquare className="h-3 w-3" />
                            {(issue as any).commentsCount ?? 0} comments
                          </div>
                        </td>
                        {/* Status */}
                        <td className="px-4 py-3">
                          <StatusBadge status={issue.status} />
                        </td>
                        {/* Priority */}
                        <td className="px-4 py-3">
                          <PriorityDot priority={issue.priority} />
                        </td>
                        {/* Assignee */}
                        <td className="px-4 py-3">
                          {(issue as any).assignee ? (
                            <span className="flex items-center gap-2 text-xs text-slate-300">
                              <div className="h-6 w-6 rounded-lg bg-gradient-to-tr from-primary to-indigo-600 flex items-center justify-center text-[10px] font-bold text-white">
                                {(issue as any).assignee.username.substring(0, 2).toUpperCase()}
                              </div>
                              {(issue as any).assignee.username}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-600 flex items-center gap-1.5">
                              <UserIcon className="h-3.5 w-3.5" />
                              Unassigned
                            </span>
                          )}
                        </td>
                        {/* Tags */}
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {(issue as any).tags?.slice(0, 2).map((tag: any) => (
                              <span
                                key={tag.id}
                                style={{ backgroundColor: `${tag.color}20`, borderColor: `${tag.color}40`, color: tag.color }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold"
                              >
                                <Tag className="h-2.5 w-2.5" />
                                {tag.name}
                              </span>
                            ))}
                            {(issue as any).tags?.length > 2 && (
                              <span className="text-[10px] text-slate-500">+{(issue as any).tags.length - 2}</span>
                            )}
                          </div>
                        </td>
                        {/* Due Date */}
                        <td className="px-4 py-3 text-xs text-slate-400">
                          {issue.dueDate
                            ? new Date(issue.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                            : <span className="text-slate-600">No deadline</span>
                          }
                        </td>
                        {/* Actions */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Link
                              href={`/issues/${issue.id}`}
                              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition-all"
                              title="View Details"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Link>
                            <button
                              onClick={() => openEdit(issue)}
                              className="p-2 rounded-lg text-slate-400 hover:text-primary hover:bg-primary/10 transition-all cursor-pointer"
                              title="Edit Issue"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => { if (confirm('Delete this issue?')) deleteMutation.mutate(issue.id); }}
                              className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-all cursor-pointer"
                              title="Delete Issue"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* ── Pagination ── */}
            {meta && meta.totalPages > 1 && (
              <div className="px-6 py-4 border-t border-border flex items-center justify-between text-xs text-slate-400">
                <span>
                  Showing {((meta.page - 1) * meta.limit) + 1}–{Math.min(meta.page * meta.limit, meta.totalItems)} of {meta.totalItems} issues
                </span>
                <div className="flex gap-2">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="px-4 py-2 rounded-lg border border-border text-slate-300 hover:text-white hover:border-slate-500 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    disabled={page >= meta.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="px-4 py-2 rounded-lg border border-border text-slate-300 hover:text-white hover:border-slate-500 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <IssueModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingIssue(null); }}
        onSuccess={handleModalSuccess}
        issueToEdit={editingIssue}
      />
    </div>
  );
}
