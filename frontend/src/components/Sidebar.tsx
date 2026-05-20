'use client';

import React from 'react';
import { useAuth } from '../context/AuthContext';
import { LayoutTemplate, LayoutDashboard, LogOut, User as UserIcon, Shield } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Sidebar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-slate-950 border-r border-border flex flex-col justify-between shrink-0 h-screen sticky top-0">
      <div className="flex flex-col">
        {/* Brand Logo */}
        <div className="h-16 flex items-center gap-2.5 px-6 border-b border-border">
          <LayoutTemplate className="h-6 w-6 text-primary" />
          <span className="font-bold text-lg tracking-wider text-white bg-clip-text">AURA</span>
        </div>

        {/* Navigation Links */}
        <nav className="mt-6 px-4 space-y-1">
          <Link
            href="/dashboard"
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
              pathname === '/dashboard'
                ? 'bg-primary text-white shadow-lg shadow-primary/25'
                : 'text-slate-400 hover:text-white hover:bg-slate-900/60'
            }`}
          >
            <LayoutDashboard className="h-5 w-5" />
            Dashboard
          </Link>
        </nav>
      </div>

      {/* User profile footer */}
      {user && (
        <div className="p-4 border-t border-border flex flex-col gap-3">
          <div className="flex items-center gap-3 px-2">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-primary to-indigo-600 flex items-center justify-center font-bold text-white shadow-md">
              {user.username.substring(0, 2).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user.username}</p>
              <div className="flex items-center gap-1 mt-0.5">
                {user.role === 'ADMIN' ? (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-400 bg-amber-950/40 px-1.5 py-0.5 rounded-md border border-amber-500/20">
                    <Shield className="h-2.5 w-2.5" />
                    Admin
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-blue-400 bg-blue-950/40 px-1.5 py-0.5 rounded-md border border-blue-500/20">
                    <UserIcon className="h-2.5 w-2.5" />
                    User
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold border border-rose-500/20 text-rose-400 bg-rose-950/10 hover:bg-rose-500 hover:text-white transition-all cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Log Out
          </button>
        </div>
      )}
    </aside>
  );
}
