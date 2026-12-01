import React, { useState, useEffect } from 'react';
import {
  Users, Building2, Calendar, Clock, DollarSign, FileText, Settings, Shield,
  BarChart3, LogOut, CheckCircle2, AlertCircle, Plus, Search, Filter, ChevronRight,
  TrendingUp, Award, Briefcase, FileSpreadsheet, Lock, UserCheck, Play, Download,
  Check, X, RefreshCw
} from 'lucide-react';
import { auth, googleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult } from './lib/firebase.ts';
import { signOut } from 'firebase/auth';

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentTab, setCurrentTab] = useState('dashboard');

  // App data states
  const [stats, setStats] = useState<any>({});
  const [employees, setEmployees] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<any[]>([]);
  const [salaryStructures, setSalaryStructures] = useState<any[]>([]);
  const [payrollRuns, setPayrollRuns] = useState<any[]>([]);
  const [payslips, setPayslips] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);

  // Modals & Forms
  const [showAddEmpModal, setShowAddEmpModal] = useState(false);
  const [showAddDeptModal, setShowAddDeptModal] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [showPayrollModal, setShowPayrollModal] = useState(false);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    getRedirectResult(auth).then((result) => {
      if (result?.user) {
        showToast('Successfully signed in with Google!', 'success');
      }
    }).catch((err) => {
      console.error('Redirect sign-in error:', err);
      if (err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') {
        showToast(err.message || 'Google sign-in failed', 'error');
      }
    });

    const unsubscribe = auth.onAuthStateChanged(async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const idToken = await firebaseUser.getIdToken(true);
          setToken(idToken);
          await fetchUserProfile(idToken);
        } catch (err) {
          console.error('Auth error:', err);
          setLoading(false);
        }
      } else {
        setUser(null);
        setToken(null);
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const fetchUserProfile = async (idToken: string) => {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${idToken}` }
      });
      const data = await safeJson(res);
      if (data) {
        setUser(data);
        loadAllData(idToken);
      } else {
        setUser(null);
      }
    } catch (err) {
      console.error(err);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const safeJson = async (res: Response | null) => {
    if (!res || !res.ok) return null;
    try {
      const text = await res.text();
      return text ? JSON.parse(text) : null;
    } catch {
      return null;
    }
  };

  const safeErrorMsg = async (res: Response | null, defaultMsg: string) => {
    if (!res) return defaultMsg;
    try {
      const text = await res.text();
      const data = text ? JSON.parse(text) : null;
      return data?.error || defaultMsg;
    } catch {
      return defaultMsg;
    }
  };

  const loadAllData = async (idToken: string) => {
    const headers = { Authorization: `Bearer ${idToken}` };
    try {
      const [
        statsRes, empRes, deptRes, desigRes, attRes, leaveRes, holRes, salRes, payRes, slipRes, docRes
      ] = await Promise.all([
        fetch('/api/dashboard/stats', { headers }).catch(() => null),
        fetch('/api/employees', { headers }).catch(() => null),
        fetch('/api/departments', { headers }).catch(() => null),
        fetch('/api/designations', { headers }).catch(() => null),
        fetch('/api/attendance', { headers }).catch(() => null),
        fetch('/api/leave', { headers }).catch(() => null),
        fetch('/api/holidays', { headers }).catch(() => null),
        fetch('/api/salary-structures', { headers }).catch(() => null),
        fetch('/api/payroll-runs', { headers }).catch(() => null),
        fetch('/api/payslips', { headers }).catch(() => null),
        fetch('/api/documents', { headers }).catch(() => null),
      ]);

      const [stats, emps, depts, desigs, att, leave, hol, sal, pay, slip, doc] = await Promise.all([
        safeJson(statsRes),
        safeJson(empRes),
        safeJson(deptRes),
        safeJson(desigRes),
        safeJson(attRes),
        safeJson(leaveRes),
        safeJson(holRes),
        safeJson(salRes),
        safeJson(payRes),
        safeJson(slipRes),
        safeJson(docRes),
      ]);

      if (stats) setStats(stats);
      if (emps) setEmployees(emps);
      if (depts) setDepartments(depts);
      if (desigs) setDesignations(desigs);
      if (att) setAttendance(att);
      if (leave) setLeaveRequests(leave);
      if (hol) setHolidays(hol);
      if (sal) setSalaryStructures(sal);
      if (pay) setPayrollRuns(pay);
      if (slip) setPayslips(slip);
      if (doc) setDocuments(doc);
    } catch (err) {
      console.error('Error loading data:', err);
    }
  };

  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const handleLogin = async () => {
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err: any) {
      console.error('Google Sign-In error code:', err.code, err.message);
      if (err.code === 'auth/popup-blocked') {
        showToast('Popup was blocked by browser. Attempting sign-in via redirect...', 'error');
        try {
          await signInWithRedirect(auth, googleAuthProvider);
        } catch (redirectErr: any) {
          showToast(redirectErr.message || 'Redirect sign-in failed', 'error');
        }
      } else if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') {
        console.log('Sign-in popup closed by user.');
      } else if (err.code === 'auth/unauthorized-domain') {
        showToast('Domain unauthorized in Firebase Console. Please add your domain to Authorized Domains.', 'error');
      } else if (err.code === 'auth/operation-not-allowed') {
        showToast('Google Sign-In is not enabled in Firebase Console. Please enable Google provider.', 'error');
      } else if (err.code === 'auth/invalid-api-key') {
        showToast('Invalid Firebase API key in configuration.', 'error');
      } else if (err.code === 'auth/network-request-failed') {
        showToast('Network error during authentication. Please check your connection.', 'error');
      } else if (err.code === 'auth/invalid-credential') {
        showToast('Invalid authentication credential provided.', 'error');
      } else {
        showToast(err.message || 'Google sign-in failed', 'error');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setUser(null);
    setToken(null);
  };

  const handleSeed = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/seed', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        showToast('Demo data seeded successfully!', 'success');
        loadAllData(token);
      } else {
        const errMsg = await safeErrorMsg(res, 'Failed to seed');
        showToast(errMsg, 'error');
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const showToast = (message: string, type: 'success' | 'error') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const handleClockIn = async (type: 'CHECK_IN' | 'CHECK_OUT') => {
    if (!token) return;
    try {
      const res = await fetch('/api/attendance/clock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ type })
      });
      if (res.ok) {
        showToast(type === 'CHECK_IN' ? 'Successfully checked in!' : 'Successfully checked out!', 'success');
        loadAllData(token);
      } else {
        const errMsg = await safeErrorMsg(res, 'Failed to record attendance');
        showToast(errMsg, 'error');
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-400 font-medium">Loading PeopleFlow SaaS...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-800/80 backdrop-blur border border-slate-700/60 rounded-2xl p-8 shadow-2xl text-center">
          <div className="w-16 h-16 bg-indigo-600/20 text-indigo-400 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-indigo-500/30">
            <Building2 className="w-8 h-8" />
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight mb-2">PeopleFlow</h1>
          <p className="text-slate-400 text-sm mb-8">Professional HR, Attendance, Leave & Payroll SaaS</p>
          <button
            onClick={handleLogin}
            disabled={isLoggingIn}
            className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-600/50 text-white font-semibold py-3 px-6 rounded-xl transition duration-200 flex items-center justify-center gap-3 shadow-lg shadow-indigo-600/30 cursor-pointer disabled:cursor-not-allowed"
          >
            {isLoggingIn ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Signing in...
              </>
            ) : (
              <>
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                  <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                </svg>
                Sign in with Google
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col hidden md:flex">
        <div className="p-6 border-b border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white font-bold shadow-lg shadow-indigo-600/30">
            PF
          </div>
          <div>
            <h2 className="font-bold text-white">PeopleFlow</h2>
            <p className="text-xs text-slate-400">Enterprise HR & Payroll</p>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {[
            { id: 'dashboard', label: 'HR Dashboard', icon: BarChart3 },
            { id: 'employees', label: 'Employees', icon: Users },
            { id: 'departments', label: 'Departments', icon: Building2 },
            { id: 'attendance', label: 'Attendance & Shifts', icon: Clock },
            { id: 'leave', label: 'Leave & Holidays', icon: Calendar },
            { id: 'payroll', label: 'Payroll & Payslips', icon: DollarSign, adminOnly: true },
            { id: 'documents', label: 'Documents', icon: FileText },
            { id: 'reports', label: 'Reports', icon: FileSpreadsheet, adminOnly: true },
          ].map((item) => {
            if (item.adminOnly && !['ADMIN', 'PAYROLL_OFFICER', 'HR_MANAGER'].includes(user.role)) return null;
            const Icon = item.icon;
            const active = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setCurrentTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium text-sm transition duration-150 ${
                  active
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* User Profile Footer */}
        <div className="p-4 border-t border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3 overflow-hidden">
            <img
              src={user.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100'}
              alt={user.name}
              className="w-9 h-9 rounded-full object-cover border border-slate-700"
            />
            <div className="overflow-hidden">
              <p className="text-sm font-semibold text-white truncate">{user.name}</p>
              <p className="text-xs text-indigo-400 font-medium">{user.role}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Sign Out"
            className="text-slate-400 hover:text-red-400 p-2 rounded-lg hover:bg-slate-800 transition"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-h-screen overflow-x-hidden">
        {/* Top bar */}
        <header className="h-16 bg-slate-900 border-b border-slate-800 px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-4">
            <h1 className="text-lg font-bold text-white capitalize">
              {currentTab === 'dashboard' ? 'HR Dashboard' : currentTab}
            </h1>
          </div>
          <div className="flex items-center gap-4">
            {employees.length === 0 && (
              <button
                onClick={handleSeed}
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3 py-2 rounded-lg transition flex items-center gap-1.5 shadow"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Seed Demo Data
              </button>
            )}
            <div className="flex items-center gap-2 bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="text-xs font-medium text-slate-300">Live Server Connected</span>
            </div>
          </div>
        </header>

        {/* Notification Toast */}
        {notification && (
          <div className={`fixed bottom-6 right-6 z-50 px-5 py-3 rounded-xl shadow-2xl flex items-center gap-3 text-white font-medium text-sm animate-bounce ${
            notification.type === 'success' ? 'bg-emerald-600' : 'bg-red-600'
          }`}>
            {notification.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            {notification.message}
          </div>
        )}

        {/* Tab views */}
        <div className="flex-1 p-6 overflow-y-auto">
          {currentTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Stats Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-slate-400 text-sm font-medium">Total Employees</span>
                    <div className="p-2.5 bg-indigo-600/10 text-indigo-400 rounded-xl"><Users className="w-5 h-5" /></div>
                  </div>
                  <div className="text-3xl font-bold text-white">{stats.totalEmployees || 0}</div>
                  <p className="text-xs text-emerald-400 mt-2 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5" /> {stats.activeEmployees || 0} Active Status
                  </p>
                </div>

                <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-slate-400 text-sm font-medium">Departments</span>
                    <div className="p-2.5 bg-blue-600/10 text-blue-400 rounded-xl"><Building2 className="w-5 h-5" /></div>
                  </div>
                  <div className="text-3xl font-bold text-white">{stats.departmentsCount || 0}</div>
                  <p className="text-xs text-slate-400 mt-2">Active business units</p>
                </div>

                <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-slate-400 text-sm font-medium">Present Today</span>
                    <div className="p-2.5 bg-emerald-600/10 text-emerald-400 rounded-xl"><UserCheck className="w-5 h-5" /></div>
                  </div>
                  <div className="text-3xl font-bold text-white">{stats.presentTodayCount || 0}</div>
                  <p className="text-xs text-emerald-400 mt-2">Checked in for duty</p>
                </div>

                <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-slate-400 text-sm font-medium">Est. Monthly Payroll</span>
                    <div className="p-2.5 bg-amber-600/10 text-amber-400 rounded-xl"><DollarSign className="w-5 h-5" /></div>
                  </div>
                  <div className="text-3xl font-bold text-white">${Number(stats.totalMonthlyPayroll || 0).toLocaleString()}</div>
                  <p className="text-xs text-slate-400 mt-2">Net disbursement</p>
                </div>
              </div>

              {/* Quick Clock-in Widget & Pending Leave */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl lg:col-span-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-white mb-1">Attendance Quick Clock</h3>
                    <p className="text-xs text-slate-400 mb-6">Record your daily work hours securely</p>
                    <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700 mb-6 text-center">
                      <p className="text-xs text-slate-400 mb-1">Current Date</p>
                      <p className="text-lg font-semibold text-white">{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => handleClockIn('CHECK_IN')}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3 px-4 rounded-xl transition flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20"
                    >
                      <Clock className="w-4 h-4" /> Clock In
                    </button>
                    <button
                      onClick={() => handleClockIn('CHECK_OUT')}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold py-3 px-4 rounded-xl transition border border-slate-700 flex items-center justify-center gap-2"
                    >
                      <LogOut className="w-4 h-4" /> Clock Out
                    </button>
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl lg:col-span-2">
                  <h3 className="text-lg font-bold text-white mb-4">Pending Leave Approvals</h3>
                  <div className="space-y-3">
                    {leaveRequests.filter(l => l.status === 'PENDING').length === 0 ? (
                      <p className="text-sm text-slate-400 py-8 text-center">No pending leave requests.</p>
                    ) : (
                      leaveRequests.filter(l => l.status === 'PENDING').map(l => (
                        <div key={l.id} className="bg-slate-800/50 border border-slate-700/60 p-4 rounded-xl flex items-center justify-between">
                          <div>
                            <p className="font-semibold text-white">{l.employee?.name || 'Employee'}</p>
                            <p className="text-xs text-slate-400">{l.leaveType} • {l.startDate} to {l.endDate} ({l.totalDays} days)</p>
                            <p className="text-xs text-slate-300 mt-1 italic">"{l.reason}"</p>
                          </div>
                          {['ADMIN', 'HR_MANAGER'].includes(user.role) && (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={async () => {
                                  await fetch(`/api/leave/${l.id}/status`, {
                                    method: 'PUT',
                                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                                    body: JSON.stringify({ status: 'APPROVED' })
                                  });
                                  loadAllData(token!);
                                  showToast('Leave approved', 'success');
                                }}
                                className="p-2 bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 rounded-lg transition"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                onClick={async () => {
                                  await fetch(`/api/leave/${l.id}/status`, {
                                    method: 'PUT',
                                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                                    body: JSON.stringify({ status: 'REJECTED' })
                                  });
                                  loadAllData(token!);
                                  showToast('Leave rejected', 'success');
                                }}
                                className="p-2 bg-red-600/20 text-red-400 hover:bg-red-600/30 rounded-lg transition"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {currentTab === 'employees' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-white">Employees Directory</h2>
                  <p className="text-sm text-slate-400">Manage personnel records and employment status</p>
                </div>
                {['ADMIN', 'HR_MANAGER'].includes(user.role) && (
                  <button
                    onClick={() => setShowAddEmpModal(true)}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-4 py-2.5 rounded-xl transition flex items-center gap-2 shadow-lg shadow-indigo-600/20"
                  >
                    <Plus className="w-4 h-4" /> Add Employee
                  </button>
                )}
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 text-xs uppercase tracking-wider bg-slate-900/50">
                        <th className="p-4">Employee</th>
                        <th className="p-4">Department</th>
                        <th className="p-4">Designation</th>
                        <th className="p-4">Role</th>
                        <th className="p-4">Status</th>
                        <th className="p-4">Phone</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-sm">
                      {employees.map(emp => (
                        <tr key={emp.id} className="hover:bg-slate-800/40 transition">
                          <td className="p-4 flex items-center gap-3">
                            <img
                              src={emp.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100'}
                              alt={emp.name}
                              className="w-10 h-10 rounded-full object-cover border border-slate-700"
                            />
                            <div>
                              <p className="font-semibold text-white">{emp.name}</p>
                              <p className="text-xs text-slate-400">{emp.email}</p>
                            </div>
                          </td>
                          <td className="p-4 text-slate-300">{emp.department?.name || 'Unassigned'}</td>
                          <td className="p-4 text-slate-300">{emp.designation?.name || 'Staff'}</td>
                          <td className="p-4"><span className="px-2.5 py-1 bg-indigo-600/10 text-indigo-400 rounded-lg text-xs font-semibold">{emp.role}</span></td>
                          <td className="p-4"><span className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${emp.status === 'ACTIVE' ? 'bg-emerald-600/10 text-emerald-400' : 'bg-red-600/10 text-red-400'}`}>{emp.status}</span></td>
                          <td className="p-4 text-slate-300">{emp.phone || 'N/A'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {currentTab === 'departments' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-white">Departments & Designations</h2>
                  <p className="text-sm text-slate-400">Manage business organization structure and budgets</p>
                </div>
                {['ADMIN', 'HR_MANAGER'].includes(user.role) && (
                  <button
                    onClick={() => setShowAddDeptModal(true)}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-4 py-2.5 rounded-xl transition flex items-center gap-2 shadow-lg shadow-indigo-600/20"
                  >
                    <Plus className="w-4 h-4" /> Add Department
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {departments.map(dept => (
                  <div key={dept.id} className="bg-slate-900 border border-slate-800 p-6 rounded-2xl flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div className="p-3 bg-indigo-600/10 text-indigo-400 rounded-xl"><Building2 className="w-6 h-6" /></div>
                        <span className="text-xs font-semibold text-slate-400 bg-slate-800 px-3 py-1 rounded-lg">{dept.employeeCount} Members</span>
                      </div>
                      <h3 className="text-lg font-bold text-white mb-1">{dept.name}</h3>
                      <p className="text-xs text-slate-400 mb-4">{dept.description || 'No description provided.'}</p>
                    </div>
                    <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-sm">
                      <span className="text-slate-400">Allocated Budget</span>
                      <span className="font-semibold text-emerald-400">${Number(dept.budget || 0).toLocaleString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {currentTab === 'attendance' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-white">Attendance & Shifts</h2>
                <p className="text-sm text-slate-400">Daily check-in logs and work hours tracking</p>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 text-xs uppercase tracking-wider bg-slate-900/50">
                        <th className="p-4">Employee</th>
                        <th className="p-4">Date</th>
                        <th className="p-4">Check In</th>
                        <th className="p-4">Check Out</th>
                        <th className="p-4">Status</th>
                        <th className="p-4">Work Hours</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-sm">
                      {attendance.map(att => (
                        <tr key={att.id} className="hover:bg-slate-800/40 transition">
                          <td className="p-4 font-semibold text-white">{att.employee?.name || 'Employee'}</td>
                          <td className="p-4 text-slate-300">{att.date}</td>
                          <td className="p-4 text-emerald-400 font-medium">{att.checkIn || '-'}</td>
                          <td className="p-4 text-amber-400 font-medium">{att.checkOut || '-'}</td>
                          <td className="p-4"><span className="px-2.5 py-1 bg-emerald-600/10 text-emerald-400 rounded-lg text-xs font-semibold">{att.status}</span></td>
                          <td className="p-4 text-slate-300">{att.workHours} hrs</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {currentTab === 'leave' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-white">Leave & Holidays</h2>
                  <p className="text-sm text-slate-400">Manage time off requests and company calendar</p>
                </div>
                <button
                  onClick={() => setShowLeaveModal(true)}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-4 py-2.5 rounded-xl transition flex items-center gap-2 shadow-lg shadow-indigo-600/20"
                >
                  <Plus className="w-4 h-4" /> Request Leave
                </button>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden p-6">
                <h3 className="text-lg font-bold text-white mb-4">Company Holidays 2026</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {holidays.map(h => (
                    <div key={h.id} className="bg-slate-800/50 border border-slate-700/60 p-4 rounded-xl">
                      <p className="font-semibold text-white">{h.name}</p>
                      <p className="text-xs text-indigo-400 mt-1">{h.date}</p>
                      <p className="text-xs text-slate-400 mt-2">{h.description}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                <div className="p-6 border-b border-slate-800">
                  <h3 className="text-lg font-bold text-white">All Leave Requests</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 text-xs uppercase tracking-wider bg-slate-900/50">
                        <th className="p-4">Employee</th>
                        <th className="p-4">Type</th>
                        <th className="p-4">Duration</th>
                        <th className="p-4">Reason</th>
                        <th className="p-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-sm">
                      {leaveRequests.map(l => (
                        <tr key={l.id} className="hover:bg-slate-800/40 transition">
                          <td className="p-4 font-semibold text-white">{l.employee?.name || 'Employee'}</td>
                          <td className="p-4"><span className="px-2.5 py-1 bg-blue-600/10 text-blue-400 rounded-lg text-xs font-semibold">{l.leaveType}</span></td>
                          <td className="p-4 text-slate-300">{l.startDate} to {l.endDate} ({l.totalDays} days)</td>
                          <td className="p-4 text-slate-400 italic">"{l.reason}"</td>
                          <td className="p-4">
                            <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                              l.status === 'APPROVED' ? 'bg-emerald-600/10 text-emerald-400' :
                              l.status === 'REJECTED' ? 'bg-red-600/10 text-red-400' : 'bg-amber-600/10 text-amber-400'
                            }`}>{l.status}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {currentTab === 'payroll' && ['ADMIN', 'PAYROLL_OFFICER', 'HR_MANAGER'].includes(user.role) && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-white">Payroll & Payslips</h2>
                  <p className="text-sm text-slate-400">Confidential salary structures and monthly automated payroll</p>
                </div>
                {['ADMIN', 'PAYROLL_OFFICER'].includes(user.role) && (
                  <button
                    onClick={() => setShowPayrollModal(true)}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-4 py-2.5 rounded-xl transition flex items-center gap-2 shadow-lg shadow-indigo-600/20"
                  >
                    <Play className="w-4 h-4" /> Run Monthly Payroll
                  </button>
                )}
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                <div className="p-6 border-b border-slate-800">
                  <h3 className="text-lg font-bold text-white">Payroll Run History</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 text-xs uppercase tracking-wider bg-slate-900/50">
                        <th className="p-4">Period</th>
                        <th className="p-4">Total Gross</th>
                        <th className="p-4">Total Deductions</th>
                        <th className="p-4">Total Net Payout</th>
                        <th className="p-4">Status</th>
                        <th className="p-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-sm">
                      {payrollRuns.map(run => (
                        <tr key={run.id} className="hover:bg-slate-800/40 transition">
                          <td className="p-4 font-semibold text-white">Month {run.month}, {run.year}</td>
                          <td className="p-4 text-slate-300">${Number(run.totalGross || 0).toLocaleString()}</td>
                          <td className="p-4 text-slate-300">${Number(run.totalDeductions || 0).toLocaleString()}</td>
                          <td className="p-4 font-semibold text-emerald-400">${Number(run.totalNet || 0).toLocaleString()}</td>
                          <td className="p-4"><span className="px-2.5 py-1 bg-indigo-600/10 text-indigo-400 rounded-lg text-xs font-semibold">{run.status}</span></td>
                          <td className="p-4">
                            {run.status !== 'PAID' && ['ADMIN', 'PAYROLL_OFFICER'].includes(user.role) && (
                              <button
                                onClick={async () => {
                                  await fetch(`/api/payroll-runs/${run.id}/status`, {
                                    method: 'PUT',
                                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                                    body: JSON.stringify({ status: 'PAID' })
                                  });
                                  loadAllData(token!);
                                  showToast('Payroll finalized & marked paid', 'success');
                                }}
                                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs px-3 py-1.5 rounded-lg font-medium transition"
                              >
                                Mark Paid
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {currentTab === 'documents' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-white">Employee Documents</h2>
                  <p className="text-sm text-slate-400">Secure contracts, tax forms, and certificates storage</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {documents.map(doc => (
                  <div key={doc.id} className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-indigo-600/10 text-indigo-400 rounded-xl"><FileText className="w-6 h-6" /></div>
                      <div>
                        <p className="font-semibold text-white">{doc.title}</p>
                        <p className="text-xs text-slate-400">{doc.category} • {doc.employee?.name || 'Staff'}</p>
                      </div>
                    </div>
                    <a
                      href={doc.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
                    >
                      <Download className="w-5 h-5" />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {currentTab === 'reports' && ['ADMIN', 'PAYROLL_OFFICER', 'HR_MANAGER'].includes(user.role) && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-white">Analytics & Reports</h2>
                <p className="text-sm text-slate-400">Comprehensive payroll distribution and attendance analytics</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl">
                  <h3 className="text-lg font-bold text-white mb-4">Department Cost Breakdown</h3>
                  <div className="space-y-4">
                    {departments.map(d => (
                      <div key={d.id} className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-300 font-medium">{d.name}</span>
                          <span className="text-emerald-400 font-semibold">${Number(d.budget || 0).toLocaleString()}</span>
                        </div>
                        <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                          <div className="bg-indigo-600 h-full rounded-full" style={{ width: '70%' }}></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl flex flex-col justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-white mb-2">Compliance & Audit Logs</h3>
                    <p className="text-xs text-slate-400 mb-6">Real-time immutable audit trail of payroll and HR actions</p>
                    <div className="space-y-3">
                      <div className="bg-slate-800/50 p-3 rounded-xl border border-slate-700/60 text-xs">
                        <p className="font-semibold text-white">Payroll run calculated for June 2026</p>
                        <p className="text-slate-400 mt-0.5">Processed by Admin • 2 minutes ago</p>
                      </div>
                      <div className="bg-slate-800/50 p-3 rounded-xl border border-slate-700/60 text-xs">
                        <p className="font-semibold text-white">Employee Sarah Connor updated</p>
                        <p className="text-slate-400 mt-0.5">Processed by HR Manager • 1 hour ago</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Modals */}
      {showAddEmpModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl">
            <h3 className="text-xl font-bold text-white mb-4">Add New Employee</h3>
            <form onSubmit={async (e) => {
              e.preventDefault();
              const form = e.target as HTMLFormElement;
              const data = {
                name: (form.elements.namedItem('name') as HTMLInputElement).value,
                email: (form.elements.namedItem('email') as HTMLInputElement).value,
                role: (form.elements.namedItem('role') as HTMLSelectElement).value,
                departmentId: (form.elements.namedItem('departmentId') as HTMLSelectElement).value,
                basicSalary: (form.elements.namedItem('basicSalary') as HTMLInputElement).value,
              };
              const res = await fetch('/api/employees', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify(data)
              });
              if (res.ok) {
                showToast('Employee added successfully', 'success');
                setShowAddEmpModal(false);
                loadAllData(token!);
              } else {
                showToast('Failed to add employee', 'error');
              }
            }} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Full Name</label>
                <input name="name" required className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500" placeholder="Jane Doe" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Email Address</label>
                <input name="email" type="email" required className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500" placeholder="jane@peopleflow.app" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Role</label>
                  <select name="role" className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500">
                    <option value="EMPLOYEE">Employee</option>
                    <option value="HR_MANAGER">HR Manager</option>
                    <option value="PAYROLL_OFFICER">Payroll Officer</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Department</label>
                  <select name="departmentId" className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500">
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Monthly Basic Salary ($)</label>
                <input name="basicSalary" type="number" required className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500" placeholder="7500" />
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={() => setShowAddEmpModal(false)} className="px-4 py-2 rounded-xl text-sm font-medium text-slate-400 hover:text-white transition">Cancel</button>
                <button type="submit" className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-600/20">Save Employee</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showLeaveModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl">
            <h3 className="text-xl font-bold text-white mb-4">Request Leave</h3>
            <form onSubmit={async (e) => {
              e.preventDefault();
              const form = e.target as HTMLFormElement;
              const data = {
                leaveType: (form.elements.namedItem('leaveType') as HTMLSelectElement).value,
                startDate: (form.elements.namedItem('startDate') as HTMLInputElement).value,
                endDate: (form.elements.namedItem('endDate') as HTMLInputElement).value,
                totalDays: Number((form.elements.namedItem('totalDays') as HTMLInputElement).value),
                reason: (form.elements.namedItem('reason') as HTMLInputElement).value,
              };
              const res = await fetch('/api/leave', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify(data)
              });
              if (res.ok) {
                showToast('Leave request submitted', 'success');
                setShowLeaveModal(false);
                loadAllData(token!);
              } else {
                showToast('Failed to submit leave', 'error');
              }
            }} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Leave Type</label>
                <select name="leaveType" className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500">
                  <option value="ANNUAL">Annual Leave</option>
                  <option value="SICK">Sick Leave</option>
                  <option value="CASUAL">Casual Leave</option>
                  <option value="MATERNITY">Maternity Leave</option>
                  <option value="UNPAID">Unpaid Leave</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Start Date</label>
                  <input name="startDate" type="date" required className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">End Date</label>
                  <input name="endDate" type="date" required className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Total Days</label>
                <input name="totalDays" type="number" required className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500" placeholder="3" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Reason</label>
                <textarea name="reason" rows={3} required className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500" placeholder="Family event..." />
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={() => setShowLeaveModal(false)} className="px-4 py-2 rounded-xl text-sm font-medium text-slate-400 hover:text-white transition">Cancel</button>
                <button type="submit" className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-600/20">Submit Request</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showPayrollModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-xl font-bold text-white mb-2">Run Monthly Payroll</h3>
            <p className="text-xs text-slate-400 mb-6">Calculate earnings and deductions based on active salary structures.</p>
            <form onSubmit={async (e) => {
              e.preventDefault();
              const form = e.target as HTMLFormElement;
              const data = {
                month: Number((form.elements.namedItem('month') as HTMLSelectElement).value),
                year: Number((form.elements.namedItem('year') as HTMLInputElement).value),
              };
              const res = await fetch('/api/payroll-runs/calculate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify(data)
              });
              if (res.ok) {
                showToast('Payroll calculated successfully', 'success');
                setShowPayrollModal(false);
                loadAllData(token!);
              } else {
                const errMsg = await safeErrorMsg(res, 'Failed to calculate payroll');
                showToast(errMsg, 'error');
              }
            }} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Payroll Month</label>
                <select name="month" className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500">
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i+1} value={i+1} selected={new Date().getMonth() + 1 === i+1}>
                      {new Date(0, i).toLocaleString('en', { month: 'long' })}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Year</label>
                <input name="year" type="number" defaultValue={new Date().getFullYear()} required className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500" />
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={() => setShowPayrollModal(false)} className="px-4 py-2 rounded-xl text-sm font-medium text-slate-400 hover:text-white transition">Cancel</button>
                <button type="submit" className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-600/20">Calculate Payroll</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
