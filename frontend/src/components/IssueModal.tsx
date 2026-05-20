'use client';

import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { X, Sparkles, Loader2, AlertTriangle, Calendar, User, Tag as TagIcon, Check } from 'lucide-react';

export interface Tag {
  id: string;
  name: string;
  color: string;
}

export interface UserListMember {
  id: string;
  username: string;
  email: string;
  role: string;
}

export interface Issue {
  id: string;
  title: string;
  description: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CLOSED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  dueDate: string | null;
  reporterId: string;
  assigneeId: string | null;
  tags: Tag[];
  createdAt: string;
  updatedAt: string;
}

interface IssueModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  issueToEdit?: Issue | null;
}

export default function IssueModal({ isOpen, onClose, onSuccess, issueToEdit }: IssueModalProps) {
  const { toast } = useToast();
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CLOSED'>('OPEN');
  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [tagsInput, setTagsInput] = useState('');

  const [users, setUsers] = useState<UserListMember[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  // AI analysis helper state
  const [aiSuggestions, setAiSuggestions] = useState<{
    summary: string;
    duplicate: { isDuplicate: boolean; duplicateIssueId: string | null; explanation: string };
  } | null>(null);

  // Fetch assignable users list
  useEffect(() => {
    if (isOpen) {
      api.get('/users')
        .then((res) => setUsers(res.data))
        .catch((err) => console.error('Failed to load users:', err));
    }
  }, [isOpen]);

  // Load editing issue data if applicable
  useEffect(() => {
    if (issueToEdit) {
      setTitle(issueToEdit.title);
      setDescription(issueToEdit.description);
      setStatus(issueToEdit.status);
      setPriority(issueToEdit.priority);
      setDueDate(issueToEdit.dueDate ? new Date(issueToEdit.dueDate).toISOString().substring(0, 10) : '');
      setAssigneeId(issueToEdit.assigneeId || '');
      setTagsInput(issueToEdit.tags.map((t) => t.name).join(', '));
      setAiSuggestions(null);
    } else {
      setTitle('');
      setDescription('');
      setStatus('OPEN');
      setPriority('MEDIUM');
      setDueDate('');
      setAssigneeId('');
      setTagsInput('');
      setAiSuggestions(null);
    }
  }, [issueToEdit, isOpen]);

  if (!isOpen) return null;

  const handleAISuggest = async () => {
    if (!title.trim() || !description.trim()) {
      toast('Input required', 'Provide a title and description first so the AI can analyze them.', 'info');
      return;
    }

    setIsAnalyzing(true);
    setAiSuggestions(null);
    try {
      const res = await api.post('/ai/analyze-issue', {
        title,
        description,
        checkDuplicates: true,
        excludeIssueId: issueToEdit?.id,
      });

      const { summary, priority: suggestedPriority, suggestedTags, duplicate } = res.data;

      // Auto populate fields
      setPriority(suggestedPriority);
      
      // Merge suggested tags (making sure to filter empty and duplicates)
      const existingTags = tagsInput.split(',').map(t => t.trim()).filter(Boolean);
      const mergedTags = Array.from(new Set([...existingTags, ...suggestedTags]));
      setTagsInput(mergedTags.join(', '));

      setAiSuggestions({
        summary,
        duplicate,
      });

      if (duplicate.isDuplicate) {
        toast('Potential duplicate detected', 'Gemini AI found a matching issue already in the tracker.', 'info');
      } else {
        toast('AI analysis complete', 'Fields updated with Gemini suggestions.', 'success');
      }
    } catch (err: any) {
      toast('AI suggest failed', err.message || 'Could not contact Gemini AI service.', 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      toast('Validation error', 'Title and Description are required fields.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const tagList = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter((t) => t.length > 0);

      const payload = {
        title,
        description,
        status,
        priority,
        dueDate: dueDate ? new Date(dueDate).toISOString() : null,
        assigneeId: assigneeId || null,
        tags: tagList,
      };

      if (issueToEdit) {
        await api.put(`/issues/${issueToEdit.id}`, payload);
        toast('Issue updated', 'Task adjustments saved successfully.', 'success');
      } else {
        await api.post('/issues', payload);
        toast('Issue created', 'New task added to board.', 'success');
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      toast('Operation failed', err.message || 'An error occurred.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-2xl bg-slate-900 border border-border rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        
        {/* Header */}
        <div className="h-14 flex items-center justify-between px-6 border-b border-border bg-slate-950/40">
          <h3 className="font-bold text-white text-base">
            {issueToEdit ? 'Edit Task Details' : 'File New Issue'}
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          
          {/* AI Banner Suggestions */}
          {aiSuggestions && (
            <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 flex flex-col gap-2.5 animate-slide-in">
              <div className="flex items-center gap-2 text-primary font-semibold text-xs tracking-wider uppercase">
                <Sparkles className="h-4 w-4" />
                Gemini AI Summary Suggestion
              </div>
              <p className="text-xs text-slate-300 leading-relaxed italic">
                "{aiSuggestions.summary}"
              </p>
              {aiSuggestions.duplicate.isDuplicate && (
                <div className="flex items-start gap-2 text-amber-400 bg-amber-950/30 border border-amber-500/20 p-3 rounded-lg mt-1 text-xs">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Duplicate Warning: </span>
                    {aiSuggestions.duplicate.explanation}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Title & AI AutoSuggest Trigger */}
          <div className="flex flex-col gap-2">
            <div className="flex justify-between items-center">
              <label htmlFor="title" className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Title
              </label>
              <button
                type="button"
                onClick={handleAISuggest}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold text-primary bg-primary/10 border border-primary/20 hover:bg-primary hover:text-white disabled:opacity-50 transition-all cursor-pointer"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3 w-3" />
                    AI Smart Suggest
                  </>
                )}
              </button>
            </div>
            <input
              id="title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Broken authentication middleware token verification"
              className="block w-full py-2.5 px-3 border border-border bg-slate-950/20 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
            />
          </div>

          {/* Description */}
          <div className="flex flex-col gap-2">
            <label htmlFor="description" className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Description
            </label>
            <textarea
              id="description"
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the issue, step-by-step reproduction guide, or feature request details..."
              className="block w-full py-2.5 px-3 border border-border bg-slate-950/20 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all resize-none text-sm leading-relaxed"
            />
          </div>

          {/* Status and Priority Row */}
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="status" className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Status
              </label>
              <select
                id="status"
                value={status}
                onChange={(e: any) => setStatus(e.target.value)}
                className="block w-full py-2.5 px-3 border border-border bg-slate-950/40 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
              >
                <option value="OPEN" className="bg-slate-900">Open</option>
                <option value="IN_PROGRESS" className="bg-slate-900">In Progress</option>
                <option value="COMPLETED" className="bg-slate-900">Completed</option>
                <option value="CLOSED" className="bg-slate-900">Closed</option>
              </select>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="priority" className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Priority
              </label>
              <select
                id="priority"
                value={priority}
                onChange={(e: any) => setPriority(e.target.value)}
                className="block w-full py-2.5 px-3 border border-border bg-slate-950/40 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
              >
                <option value="LOW" className="bg-slate-900">Low</option>
                <option value="MEDIUM" className="bg-slate-900">Medium</option>
                <option value="HIGH" className="bg-slate-900">High</option>
              </select>
            </div>
          </div>

          {/* Assignee & Due Date Row */}
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="assignee" className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Assignee
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-4 w-4 text-slate-500" />
                </div>
                <select
                  id="assignee"
                  value={assigneeId}
                  onChange={(e) => setAssigneeId(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2.5 border border-border bg-slate-950/40 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                >
                  <option value="" className="bg-slate-900">Unassigned</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id} className="bg-slate-900">
                      {u.username} ({u.role.toLowerCase()})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="dueDate" className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Due Date
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Calendar className="h-4 w-4 text-slate-500" />
                </div>
                <input
                  id="dueDate"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2.5 border border-border bg-slate-950/40 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                />
              </div>
            </div>
          </div>

          {/* Tags Field */}
          <div className="flex flex-col gap-2">
            <label htmlFor="tags" className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Tags / Categories (comma separated)
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <TagIcon className="h-4 w-4 text-slate-500" />
              </div>
              <input
                id="tags"
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="bug, auth, api, css"
                className="block w-full pl-10 pr-3 py-2.5 border border-border bg-slate-950/20 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
              />
            </div>
          </div>

          {/* Actions Footer */}
          <div className="pt-4 border-t border-border flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-5 rounded-xl border border-border text-sm font-semibold text-slate-300 bg-transparent hover:bg-slate-900 transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center justify-center py-2.5 px-6 rounded-xl text-sm font-semibold text-white bg-primary hover:bg-primary/95 disabled:opacity-50 transition-all shadow-lg shadow-primary/20 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="animate-spin -ml-1 mr-2 h-4 w-4" />
                  Saving...
                </>
              ) : (
                <>
                  <Check className="h-4 w-4 mr-2" />
                  {issueToEdit ? 'Save Changes' : 'Submit Issue'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
      
      <style jsx global>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-fade-in {
          animation: fadeIn 0.15s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>
    </div>
  );
}
