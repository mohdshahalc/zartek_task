'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import api from '../../../services/api';
import { useToast } from '../../../context/ToastContext';
import { useAuth } from '../../../context/AuthContext';
import Sidebar from '../../../components/Sidebar';
import IssueModal, { Issue } from '../../../components/IssueModal';
import {
  ArrowLeft, Sparkles, Loader2, AlertCircle, Clock, CheckCircle2, XCircle,
  MessageSquare, Tag, User as UserIcon, Calendar, Activity, Send,
  AlertTriangle, Lightbulb, Pencil, Trash2, Shield, Hash,
} from 'lucide-react';
import Link from 'next/link';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.FC<any>; bg: string }> = {
  OPEN:        { label: 'Open',        icon: AlertCircle,  color: 'text-sky-400',     bg: 'bg-sky-950/40 border-sky-500/20' },
  IN_PROGRESS: { label: 'In Progress', icon: Clock,        color: 'text-amber-400',   bg: 'bg-amber-950/40 border-amber-500/20' },
  COMPLETED:   { label: 'Completed',   icon: CheckCircle2, color: 'text-emerald-400', bg: 'bg-emerald-950/40 border-emerald-500/20' },
  CLOSED:      { label: 'Closed',      icon: XCircle,      color: 'text-slate-400',   bg: 'bg-slate-800/40 border-slate-600/20' },
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  LOW:    { label: 'Low',    color: 'text-slate-300',  bg: 'bg-slate-700/40 border-slate-500/20' },
  MEDIUM: { label: 'Medium', color: 'text-amber-400',  bg: 'bg-amber-950/40 border-amber-500/20' },
  HIGH:   { label: 'High',   color: 'text-rose-400',   bg: 'bg-rose-950/40 border-rose-500/20' },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG['OPEN'];
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-sm font-semibold ${cfg.color} ${cfg.bg}`}>
      <Icon className="h-4 w-4" /> {cfg.label}
    </span>
  );
}

function PriorityBadge({ priority }: { priority: string }) {
  const cfg = PRIORITY_CONFIG[priority] ?? PRIORITY_CONFIG['MEDIUM'];
  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-lg border text-sm font-semibold ${cfg.color} ${cfg.bg}`}>
      {cfg.label}
    </span>
  );
}

function timeAgo(date: string) {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function activityLabel(action: string, details: any): string {
  switch (action) {
    case 'ISSUE_CREATED':   return 'created this issue';
    case 'ISSUE_UPDATED':   return 'updated the issue details';
    case 'STATUS_CHANGED':  return `changed status from "${details?.from}" → "${details?.to}"`;
    case 'PRIORITY_CHANGED':return `changed priority from "${details?.from}" → "${details?.to}"`;
    case 'ASSIGNEE_CHANGED':return `changed assignee from "${details?.from ?? 'none'}" → "${details?.to ?? 'none'}"`;
    case 'COMMENT_ADDED':   return 'added a comment';
    default:                return action.replace(/_/g, ' ').toLowerCase();
  }
}

// ─── AI Analysis Panel ────────────────────────────────────────────────────────

interface AiResult {
  summary: string;
  priority: string;
  suggestedTags: string[];
  solutions: string[];
  duplicate: { isDuplicate: boolean; duplicateIssueId: string | null; explanation: string };
}

function AiPanel({ issue }: { issue: Issue }) {
  const { toast } = useToast();
  const [result, setResult] = useState<AiResult | null>(null);
  const [loading, setLoading] = useState(false);

  const analyze = async () => {
    setLoading(true);
    setResult(null);
    try {
      const res = await api.post('/ai/analyze-issue', {
        title: issue.title,
        description: issue.description,
        checkDuplicates: true,
        excludeIssueId: issue.id,
      });
      setResult(res.data);
      toast('AI analysis ready', 'Gemini has analyzed this issue.', 'success');
    } catch (err: any) {
      toast('AI failed', err.message || 'Could not reach Gemini service.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-card rounded-2xl border border-primary/10 overflow-hidden">
      <div className="px-5 py-4 bg-gradient-to-r from-primary/10 to-indigo-500/5 border-b border-primary/10 flex items-center justify-between">
        <div className="flex items-center gap-2 text-primary font-bold text-sm">
          <Sparkles className="h-4 w-4" />
          Gemini AI Analysis
        </div>
        <button
          onClick={analyze}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-primary hover:bg-primary/90 disabled:opacity-50 transition-all cursor-pointer shadow-md shadow-primary/20"
        >
          {loading ? <><Loader2 className="h-3 w-3 animate-spin" />Analyzing...</> : <><Sparkles className="h-3 w-3" />Analyze</>}
        </button>
      </div>

      {!result && !loading && (
        <div className="p-5 text-center text-slate-500 text-sm">
          <Sparkles className="h-8 w-8 mx-auto mb-2 opacity-20" />
          <p>Click <strong className="text-slate-400">Analyze</strong> to get AI-powered insights</p>
          <p className="text-xs mt-1 text-slate-600">Summary · Priority · Solutions · Duplicate detection</p>
        </div>
      )}

      {loading && (
        <div className="p-8 flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 text-primary animate-spin" />
          <p className="text-sm text-slate-400 animate-pulse">Contacting Gemini AI...</p>
        </div>
      )}

      {result && (
        <div className="p-5 space-y-5">
          {/* Summary */}
          <div>
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Summary</h4>
            <p className="text-sm text-slate-300 leading-relaxed italic">"{result.summary}"</p>
          </div>

          {/* Suggested Priority */}
          <div>
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Suggested Priority</h4>
            <PriorityBadge priority={result.priority} />
          </div>

          {/* Suggested Tags */}
          {result.suggestedTags?.length > 0 && (
            <div>
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Suggested Tags</h4>
              <div className="flex flex-wrap gap-1.5">
                {result.suggestedTags.map((tag) => (
                  <span key={tag} className="px-2.5 py-1 rounded-lg border border-primary/20 bg-primary/5 text-primary text-xs font-semibold">
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Solutions */}
          {result.solutions?.length > 0 && (
            <div>
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
                Possible Solutions
              </h4>
              <ul className="space-y-2">
                {result.solutions.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                    <span className="mt-0.5 h-4 w-4 rounded-full bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 text-[10px] font-bold shrink-0">
                      {i + 1}
                    </span>
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Duplicate Warning */}
          {result.duplicate?.isDuplicate && (
            <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/20 flex items-start gap-2 text-xs text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
              <div>
                <span className="font-bold block">Possible Duplicate</span>
                <span className="text-amber-400/80">{result.duplicate.explanation}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function IssuePage() {
  const { id } = useParams() as { id: string };
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();

  const [commentText, setCommentText] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // ── Fetch issue details ─────────────────────────────────────────────────────
  const { data: issue, isLoading: issueLoading } = useQuery<Issue & { activityLogs: any[]; reporter: any; assignee: any }>({
    queryKey: ['issue', id],
    queryFn: async () => (await api.get(`/issues/${id}`)).data,
  });

  // ── Fetch comments ──────────────────────────────────────────────────────────
  const { data: comments = [], isLoading: commentsLoading } = useQuery<any[]>({
    queryKey: ['comments', id],
    queryFn: async () => (await api.get(`/issues/${id}/comments`)).data,
  });

  // ── Post comment ────────────────────────────────────────────────────────────
  const addCommentMutation = useMutation({
    mutationFn: (content: string) => api.post(`/issues/${id}/comments`, { content }),
    onSuccess: () => {
      setCommentText('');
      queryClient.invalidateQueries({ queryKey: ['comments', id] });
      queryClient.invalidateQueries({ queryKey: ['issue', id] });
      toast('Comment posted', 'Your reply has been added.', 'success');
    },
    onError: (err: any) => toast('Failed to post', err.message, 'error'),
  });

  // ── Quick status change ─────────────────────────────────────────────────────
  const updateStatusMutation = useMutation({
    mutationFn: (status: string) => api.put(`/issues/${id}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['issue', id] });
      toast('Status updated', 'Issue status has been changed.', 'success');
    },
    onError: (err: any) => toast('Update failed', err.message, 'error'),
  });

  // ── Delete issue ────────────────────────────────────────────────────────────
  const deleteMutation = useMutation({
    mutationFn: () => api.delete(`/issues/${id}`),
    onSuccess: () => {
      toast('Issue deleted', 'The issue has been removed.', 'success');
      router.replace('/dashboard');
    },
    onError: (err: any) => toast('Delete failed', err.message, 'error'),
  });

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addCommentMutation.mutate(commentText);
  };

  if (issueLoading) {
    return (
      <div className="flex h-screen overflow-hidden bg-background">
        <Sidebar />
        <main className="flex-1 flex items-center justify-center">
          <Loader2 className="h-10 w-10 text-primary animate-spin" />
        </main>
      </div>
    );
  }

  if (!issue) {
    return (
      <div className="flex h-screen overflow-hidden bg-background">
        <Sidebar />
        <main className="flex-1 flex flex-col items-center justify-center gap-4">
          <AlertCircle className="h-12 w-12 text-rose-400 opacity-50" />
          <p className="text-slate-300 font-semibold">Issue not found</p>
          <Link href="/dashboard" className="text-primary text-sm hover:underline">Back to Dashboard</Link>
        </main>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        {/* Page Header */}
        <div className="sticky top-0 z-10 glass-panel h-16 flex items-center justify-between px-8 border-b border-border">
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="text-slate-400 hover:text-white transition-colors">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <Hash className="h-4 w-4 text-primary" />
            <span className="font-bold text-white text-base line-clamp-1 max-w-lg">{issue.title}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border border-border text-slate-300 hover:text-white hover:bg-slate-800 transition-all cursor-pointer"
            >
              <Pencil className="h-4 w-4" />
              Edit
            </button>
            <button
              onClick={() => confirm('Delete this issue?') && deleteMutation.mutate()}
              disabled={deleteMutation.isPending}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border border-rose-500/20 text-rose-400 hover:bg-rose-500 hover:text-white transition-all cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          </div>
        </div>

        <div className="p-8">
          <div className="grid grid-cols-3 gap-6">
            {/* ── Left Column: Main Details + Comments ── */}
            <div className="col-span-2 flex flex-col gap-6">
              {/* Issue Title & Description Card */}
              <div className="glass-card rounded-2xl border border-border p-6">
                <h2 className="text-xl font-bold text-white mb-4 leading-snug">{issue.title}</h2>
                <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-wrap">{issue.description}</p>

                {/* Tags */}
                {(issue as any).tags?.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-5 pt-5 border-t border-border">
                    {(issue as any).tags.map((tag: any) => (
                      <span
                        key={tag.id}
                        style={{ backgroundColor: `${tag.color}20`, borderColor: `${tag.color}40`, color: tag.color }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-bold"
                      >
                        <Tag className="h-3 w-3" />
                        {tag.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* ── Comments Section ── */}
              <div className="glass-card rounded-2xl border border-border overflow-hidden">
                <div className="px-6 py-4 border-b border-border flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-primary" />
                  <h3 className="font-bold text-white text-sm">Comments ({comments.length})</h3>
                </div>

                <div className="divide-y divide-border">
                  {commentsLoading ? (
                    [...Array(2)].map((_, i) => (
                      <div key={i} className="p-5 flex gap-3 animate-pulse">
                        <div className="h-8 w-8 rounded-xl bg-slate-800 shrink-0"></div>
                        <div className="flex-1 space-y-2">
                          <div className="h-3 bg-slate-800 rounded w-1/4"></div>
                          <div className="h-4 bg-slate-800 rounded w-3/4"></div>
                        </div>
                      </div>
                    ))
                  ) : comments.length === 0 ? (
                    <div className="py-10 text-center text-slate-600 text-sm">
                      <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-20" />
                      No comments yet — be the first to reply
                    </div>
                  ) : (
                    comments.map((comment: any) => (
                      <div key={comment.id} className="p-5 flex gap-3">
                        <div className="h-8 w-8 rounded-xl bg-gradient-to-tr from-primary to-indigo-600 flex items-center justify-center text-xs font-bold text-white shrink-0">
                          {comment.user?.username?.substring(0, 2).toUpperCase() ?? '??'}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1.5">
                            <span className="text-sm font-bold text-white">{comment.user?.username}</span>
                            <span className="text-xs text-slate-600">{timeAgo(comment.createdAt)}</span>
                          </div>
                          <p className="text-sm text-slate-300 leading-relaxed">{comment.content}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Add Comment Form */}
                <form onSubmit={handleCommentSubmit} className="p-5 border-t border-border flex gap-3">
                  <div className="h-8 w-8 rounded-xl bg-gradient-to-tr from-primary to-indigo-600 flex items-center justify-center text-xs font-bold text-white shrink-0">
                    {user?.username?.substring(0, 2).toUpperCase() ?? '??'}
                  </div>
                  <div className="flex-1 flex gap-2">
                    <textarea
                      rows={1}
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleCommentSubmit(e as any); } }}
                      placeholder="Write a comment... (Enter to submit, Shift+Enter for newline)"
                      className="flex-1 py-2 px-3 border border-border bg-slate-950/30 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary resize-none transition-all"
                    />
                    <button
                      type="submit"
                      disabled={!commentText.trim() || addCommentMutation.isPending}
                      className="px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 disabled:opacity-40 transition-all cursor-pointer shadow-md shadow-primary/20 shrink-0"
                    >
                      {addCommentMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    </button>
                  </div>
                </form>
              </div>

              {/* ── Activity Timeline ── */}
              <div className="glass-card rounded-2xl border border-border overflow-hidden">
                <div className="px-6 py-4 border-b border-border flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary" />
                  <h3 className="font-bold text-white text-sm">Activity History</h3>
                </div>
                <div className="p-5">
                  {(issue as any).activityLogs?.length === 0 ? (
                    <p className="text-slate-600 text-sm text-center py-4">No activity yet</p>
                  ) : (
                    <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-px before:bg-border">
                      {(issue as any).activityLogs?.map((log: any) => (
                        <div key={log.id} className="relative flex items-start gap-3">
                          <div className="absolute -left-5 mt-1 h-3 w-3 rounded-full border-2 border-primary bg-background"></div>
                          <div className="h-7 w-7 rounded-lg bg-slate-800 flex items-center justify-center text-[10px] font-bold text-white shrink-0">
                            {log.user?.username?.substring(0, 2).toUpperCase() ?? '??'}
                          </div>
                          <div>
                            <p className="text-sm text-slate-300">
                              <span className="font-semibold text-white">{log.user?.username}</span>
                              {' '}{activityLabel(log.action, log.details)}
                            </p>
                            <p className="text-xs text-slate-600 mt-0.5">{timeAgo(log.createdAt)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ── Right Column: Meta + AI ── */}
            <div className="flex flex-col gap-6">
              {/* Issue Meta Card */}
              <div className="glass-card rounded-2xl border border-border p-5 space-y-5">
                <h3 className="font-bold text-white text-sm border-b border-border pb-3">Issue Details</h3>

                {/* Status with Quick Change */}
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">Status</label>
                  <select
                    value={issue.status}
                    onChange={(e) => updateStatusMutation.mutate(e.target.value)}
                    disabled={updateStatusMutation.isPending}
                    className="w-full py-2 px-3 bg-slate-950/30 border border-border rounded-xl text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary transition-all cursor-pointer"
                  >
                    <option value="OPEN">Open</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="CLOSED">Closed</option>
                  </select>
                </div>

                {/* Priority */}
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">Priority</label>
                  <PriorityBadge priority={issue.priority} />
                </div>

                {/* Reporter */}
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">Reporter</label>
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-lg bg-gradient-to-tr from-primary to-indigo-600 flex items-center justify-center text-[10px] font-bold text-white">
                      {(issue as any).reporter?.username?.substring(0, 2).toUpperCase() ?? '??'}
                    </div>
                    <span className="text-sm text-slate-300">{(issue as any).reporter?.username}</span>
                  </div>
                </div>

                {/* Assignee */}
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">Assignee</label>
                  {(issue as any).assignee ? (
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-7 rounded-lg bg-gradient-to-tr from-violet-500 to-purple-600 flex items-center justify-center text-[10px] font-bold text-white">
                        {(issue as any).assignee?.username?.substring(0, 2).toUpperCase()}
                      </div>
                      <span className="text-sm text-slate-300">{(issue as any).assignee?.username}</span>
                    </div>
                  ) : (
                    <span className="text-sm text-slate-600 flex items-center gap-1.5">
                      <UserIcon className="h-4 w-4" /> Unassigned
                    </span>
                  )}
                </div>

                {/* Due Date */}
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">Due Date</label>
                  <span className="text-sm text-slate-300 flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-slate-500" />
                    {issue.dueDate
                      ? new Date(issue.dueDate).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
                      : <span className="text-slate-600">No deadline set</span>}
                  </span>
                </div>

                {/* Timestamps */}
                <div className="pt-3 border-t border-border space-y-1.5">
                  <p className="text-xs text-slate-600">
                    Created: <span className="text-slate-500">{timeAgo(issue.createdAt)}</span>
                  </p>
                  <p className="text-xs text-slate-600">
                    Updated: <span className="text-slate-500">{timeAgo(issue.updatedAt)}</span>
                  </p>
                </div>
              </div>

              {/* AI Analysis Panel */}
              <AiPanel issue={issue} />
            </div>
          </div>
        </div>
      </main>

      {/* Edit Modal */}
      <IssueModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['issue', id] });
          queryClient.invalidateQueries({ queryKey: ['issues'] });
        }}
        issueToEdit={issue}
      />
    </div>
  );
}
