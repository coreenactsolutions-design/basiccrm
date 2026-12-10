import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  RBAC_MODULES,
  USER_ROLES,
  getDefaultPermissionsForRole,
  getInitials,
  hasModulePermission,
  type ManagedUser,
  type MasterDepartment,
  type PermissionMap,
  type RbacModuleKey,
  type UserProfile,
  type UserRole,
  type UserStatus,
} from '../types/crm';
import type { ManagedUserInput } from '../lib/crmService';

interface UsersRbacViewProps {
  currentUser: UserProfile;
  users: ManagedUser[];
  departments: MasterDepartment[];
  loading: boolean;
  onCreateUser: (input: ManagedUserInput) => Promise<void>;
  onUpdateUser: (userId: string, input: ManagedUserInput) => Promise<void>;
  onPatchPermissions: (userId: string, permissions: PermissionMap) => Promise<void>;
  onDeleteUser: (userId: string) => Promise<void>;
  onRefresh: () => Promise<void>;
}

type SubTab = 'users' | 'matrix' | 'roles';

const INPUT_CLASS =
  'w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15';
const LABEL_CLASS = 'block text-xs font-medium text-slate-700 mb-1';

export function UsersRbacView({
  currentUser,
  users,
  departments,
  loading,
  onCreateUser,
  onUpdateUser,
  onPatchPermissions,
  onDeleteUser,
}: UsersRbacViewProps) {
  const [tab, setTab] = useState<SubTab>('matrix');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // User modal form state
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('Sales Executive');
  const [department, setDepartment] = useState('');
  const [status, setStatus] = useState<UserStatus>('Active');
  const [permissions, setPermissions] = useState<PermissionMap>(() =>
    getDefaultPermissionsForRole('Sales Executive')
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const canManage = hasModulePermission(currentUser, 'admin', 'manage');

  useEffect(() => {
    if (!modalOpen) return;
    setFormError(null);
    setSaving(false);
    if (editingUser) {
      setDisplayName(editingUser.displayName);
      setEmail(editingUser.email);
      setPassword('');
      setRole(editingUser.role);
      setDepartment(editingUser.department);
      setStatus(editingUser.status);
      setPermissions(editingUser.permissions);
    } else {
      setDisplayName('');
      setEmail('');
      setPassword('');
      setRole('Sales Executive');
      setDepartment(departments[0]?.name ?? 'Sales');
      setStatus('Active');
      setPermissions(getDefaultPermissionsForRole('Sales Executive'));
    }
  }, [modalOpen, editingUser, departments]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return [u.displayName, u.email, u.role, u.department].some((v) =>
        v.toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter]);

  const activeCount = users.filter((u) => u.status === 'Active').length;
  const distinctRolesCount = new Set(users.map((u) => u.role)).size;
  const adminCount = users.filter((u) => u.role === 'Super Admin').length;

  const openCreateModal = () => {
    setEditingUser(null);
    setModalOpen(true);
  };

  const openEditModal = (target: ManagedUser) => {
    setEditingUser(target);
    setModalOpen(true);
  };

  const handleRoleSelectChange = (nextRole: UserRole) => {
    setRole(nextRole);
    setPermissions(getDefaultPermissionsForRole(nextRole));
  };

  const toggleFormPermission = (modKey: RbacModuleKey, level: 'view' | 'manage') => {
    if (role === 'Super Admin') return;
    setPermissions((prev) => {
      const curr = prev[modKey];
      if (level === 'manage') {
        const nextManage = !curr.manage;
        return { ...prev, [modKey]: { view: nextManage ? true : curr.view, manage: nextManage } };
      }
      const nextView = !curr.view;
      return { ...prev, [modKey]: { view: nextView, manage: nextView ? curr.manage : false } };
    });
  };

  const handleSubmitUser = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const payload: ManagedUserInput = {
        displayName: displayName.trim(),
        email: email.trim(),
        role,
        department: department.trim() || 'General',
        status,
        permissions: role === 'Super Admin' ? getDefaultPermissionsForRole('Super Admin') : permissions,
      };
      if (password.trim()) {
        payload.password = password;
      }
      if (editingUser) {
        await onUpdateUser(editingUser.id, payload);
      } else {
        await onCreateUser(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save user.');
    } finally {
      setSaving(false);
    }
  };

  const handleMatrixToggle = async (
    target: ManagedUser,
    modKey: RbacModuleKey,
    level: 'view' | 'manage'
  ) => {
    if (!canManage || target.role === 'Super Admin' || target.isPrimaryAdmin) return;
    const key = `${target.id}:${modKey}:${level}`;
    setBusyKey(key);
    try {
      const curr = target.permissions[modKey];
      const nextEntry =
        level === 'manage'
          ? { view: !curr.manage ? true : curr.view, manage: !curr.manage }
          : { view: !curr.view, manage: !curr.view ? curr.manage : false };
      const nextPerms: PermissionMap = { ...target.permissions, [modKey]: nextEntry };
      await onPatchPermissions(target.id, nextPerms);
    } finally {
      setBusyKey(null);
    }
  };

  const handleResetToRoleDefaults = async (target: ManagedUser) => {
    if (!canManage || target.role === 'Super Admin' || target.isPrimaryAdmin) return;
    setBusyKey(`reset:${target.id}`);
    try {
      await onPatchPermissions(target.id, getDefaultPermissionsForRole(target.role));
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmDelete = async (userId: string) => {
    setBusyKey(`del:${userId}`);
    try {
      await onDeleteUser(userId);
      setConfirmDeleteId(null);
    } finally {
      setBusyKey(null);
    }
  };

  const countPerms = (u: ManagedUser) => {
    let view = 0;
    let manage = 0;
    for (const m of RBAC_MODULES) {
      if (u.permissions[m.key]?.view) view += 1;
      if (u.permissions[m.key]?.manage) manage += 1;
    }
    return { view, manage };
  };

  return (
    <div className="space-y-4">
      {/* Top Asymmetric Bento KPI Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-slate-900 text-white rounded-[20px] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-300">Users & RBAC Governance</span>
              <Shield className="w-4 h-4 text-blue-400" />
            </div>
            <p className="font-display text-3xl font-bold tracking-tight mt-3 font-mono tabular-nums">
              {users.length}
              <span className="text-base font-normal text-slate-400"> workspace users</span>
            </p>
            <p className="text-xs text-slate-300 mt-1">
              10 ERP roles × 11 functional modules with View & Manage server enforcement
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-800 flex flex-wrap items-center gap-2.5">
            {canManage && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Provision User
              </button>
            )}
            <span className="text-[11px] text-slate-400">
              Team members can sign in directly using their email & password.
            </span>
          </div>
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="bg-white border border-slate-200/85 rounded-[20px] p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Active Accounts</span>
              <UserCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-3">
              {activeCount}
              <span className="text-sm font-normal text-slate-400">/{users.length}</span>
            </p>
            <span className="text-[11px] text-slate-500 mt-1">
              Deactivating revokes active sessions immediately
            </span>
          </div>

          <div className="bg-white border border-slate-200/85 rounded-[20px] p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Assigned Roles</span>
              <Users className="w-4 h-4 text-blue-600" />
            </div>
            <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-3">
              {distinctRolesCount}
              <span className="text-sm font-normal text-slate-400">/10</span>
            </p>
            <span className="text-[11px] text-slate-500 mt-1">
              Role templates with granular module overrides
            </span>
          </div>

          <div className="bg-white border border-slate-200/85 rounded-[20px] p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Super Admins</span>
              <KeyRound className="w-4 h-4 text-amber-600" />
            </div>
            <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-3">
              {adminCount}
            </p>
            <span className="text-[11px] text-slate-500 mt-1">
              Authorized for master deletions & RBAC edits
            </span>
          </div>
        </div>
      </div>

      {/* Main RBAC Bento Surface */}
      <div className="bg-white border border-slate-200/85 rounded-[20px] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Sub-tab Switcher */}
          <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50 self-start">
            {(
              [
                { id: 'matrix', label: 'RBAC Permissions Matrix' },
                { id: 'users', label: 'Users & Provisioning' },
                { id: 'roles', label: 'Role Responsibility Guide' },
              ] as { id: SubTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  tab === t.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab !== 'roles' && (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search users or roles..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600 w-48 sm:w-56"
                />
              </div>

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
                aria-label="Filter by role"
                className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-blue-600 cursor-pointer"
              >
                <option value="all">All Roles</option>
                {USER_ROLES.map((r) => (
                  <option key={r.role} value={r.role}>{r.role}</option>
                ))}
              </select>

              {canManage && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add User
                </button>
              )}
            </div>
          )}
        </div>

        {/* TAB 1: INTERACTIVE RBAC PERMISSIONS MATRIX */}
        {tab === 'matrix' && (
          <div>
            <div className="px-5 py-2.5 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>
                Toggle <strong className="text-slate-800">V</strong> (View) or{' '}
                <strong className="text-blue-700">M</strong> (Manage) per module. Enabling Manage automatically grants View; changes save immediately.
              </span>
              <span className="font-mono text-slate-400">
                {RBAC_MODULES.length} modules enforced on API & UI
              </span>
            </div>

            <div className="overflow-x-auto">
              {loading ? (
                <div className="p-8 text-center text-xs text-slate-500">Loading permissions matrix...</div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 bg-slate-50/60">
                      <th className="py-3 px-4 sticky left-0 bg-slate-50 z-10 min-w-[220px] border-r border-slate-200/80">
                        User & Role
                      </th>
                      {RBAC_MODULES.map((mod) => (
                        <th
                          key={mod.key}
                          className="py-3 px-2.5 text-center min-w-[92px]"
                          title={mod.description}
                        >
                          <div className="text-slate-800 font-semibold leading-tight">
                            {mod.label.split(' ')[0]}
                          </div>
                          <div className="text-[10px] font-normal text-slate-400 mt-0.5">
                            {mod.group}
                          </div>
                        </th>
                      ))}
                      <th className="py-3 px-3 text-right min-w-[90px]">Reset</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredUsers.map((u) => {
                      const locked = !canManage || u.role === 'Super Admin' || u.isPrimaryAdmin;
                      return (
                        <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4 sticky left-0 bg-white z-10 border-r border-slate-100">
                            <div className="flex items-center gap-2.5">
                              <span className="w-7 h-7 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700 flex items-center justify-center shrink-0">
                                {getInitials(u.displayName)}
                              </span>
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-900 truncate flex items-center gap-1">
                                  {u.displayName}
                                  {u.isPrimaryAdmin && (
                                    <Lock className="w-3 h-3 text-amber-600 shrink-0" aria-label="Primary Admin" />
                                  )}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  {u.role} ·{' '}
                                  <span className={u.status === 'Active' ? 'text-emerald-700' : 'text-red-600'}>
                                    {u.status}
                                  </span>
                                </p>
                              </div>
                            </div>
                          </td>

                          {RBAC_MODULES.map((mod) => {
                            const p = u.permissions[mod.key] ?? { view: false, manage: false };
                            const vBusy = busyKey === `${u.id}:${mod.key}:view`;
                            const mBusy = busyKey === `${u.id}:${mod.key}:manage`;
                            return (
                              <td key={mod.key} className="py-2.5 px-2 text-center">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={locked || vBusy}
                                    onClick={() => void handleMatrixToggle(u, mod.key, 'view')}
                                    title={`${mod.label} — View`}
                                    className={`w-6 h-6 rounded-md text-[10px] font-mono font-bold transition-colors ${
                                      p.view
                                        ? 'bg-slate-900 text-white'
                                        : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                                    } ${locked ? 'opacity-70 cursor-default' : 'cursor-pointer'}`}
                                  >
                                    V
                                  </button>
                                  <button
                                    type="button"
                                    disabled={locked || mBusy}
                                    onClick={() => void handleMatrixToggle(u, mod.key, 'manage')}
                                    title={`${mod.label} — Manage`}
                                    className={`w-6 h-6 rounded-md text-[10px] font-mono font-bold transition-colors ${
                                      p.manage
                                        ? 'bg-blue-700 text-white'
                                        : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                                    } ${locked ? 'opacity-70 cursor-default' : 'cursor-pointer'}`}
                                  >
                                    M
                                  </button>
                                </div>
                              </td>
                            );
                          })}

                          <td className="py-2.5 px-3 text-right">
                            {!locked ? (
                              <button
                                type="button"
                                disabled={busyKey === `reset:${u.id}`}
                                onClick={() => void handleResetToRoleDefaults(u)}
                                title="Reset permissions to role defaults"
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Default
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400 font-medium">Full</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: USERS DIRECTORY & PROVISIONING */}
        {tab === 'users' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Assigned Role</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Module Coverage</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredUsers.map((u) => {
                  const counts = countPerms(u);
                  const isSelf = u.id === currentUser.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 flex items-center justify-center shrink-0">
                            {getInitials(u.displayName)}
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900">
                              {u.displayName}
                              {isSelf && <span className="text-blue-700 font-medium"> · You</span>}
                              {u.isPrimaryAdmin && <span className="text-amber-700 font-medium"> · Owner</span>}
                            </p>
                            <p className="text-[11px] text-slate-500">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800">{u.role}</td>
                      <td className="py-3 px-4 text-slate-600">{u.department || '—'}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                        {counts.view} View · {counts.manage} Manage
                      </td>
                      <td className="py-3 px-4">
                        <span className={u.status === 'Active' ? 'text-emerald-700 font-semibold' : 'text-red-600 font-medium'}>
                          {u.status}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          {canManage && (
                            <button
                              type="button"
                              onClick={() => openEditModal(u)}
                              title="Edit user & permissions"
                              className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canManage && !u.isPrimaryAdmin && !isSelf && (
                            confirmDeleteId === u.id ? (
                              <div className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded-lg px-2 py-0.5">
                                <button
                                  type="button"
                                  disabled={busyKey === `del:${u.id}`}
                                  onClick={() => void handleConfirmDelete(u.id)}
                                  className="text-[11px] font-semibold text-red-700 hover:text-red-900 cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <span className="text-red-300">·</span>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="text-[11px] text-slate-600 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(u.id)}
                                title="Delete user"
                                className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 3: ROLE RESPONSIBILITY GUIDE (Manual Section 2.2) */}
        {tab === 'roles' && (
          <div>
            <div className="px-5 py-3.5 bg-amber-50/70 border-b border-amber-200/70 flex items-start gap-2.5 text-xs text-amber-900">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <p>
                <strong>Segregation of Duties:</strong> Avoid assigning Super Admin to day-to-day operational users. Separate procurement creation from goods receipt, production planning from quality inspection, and invoice creation from master deletion.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                    <th className="py-3 px-5">Role</th>
                    <th className="py-3 px-5">Core Responsibility</th>
                    <th className="py-3 px-5">Default Module Access</th>
                    <th className="py-3 px-5 text-right">Assigned Users</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {USER_ROLES.map((r) => {
                    const count = users.filter((u) => u.role === r.role).length;
                    return (
                      <tr key={r.role} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-5 font-semibold text-slate-900 whitespace-nowrap">{r.role}</td>
                        <td className="py-3 px-5 text-slate-700">{r.responsibility}</td>
                        <td className="py-3 px-5 text-slate-600">{r.keyAccess}</td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {count}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Create / Edit User Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={editingUser ? 'Edit User' : 'Provision User'}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-[24px] border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  {editingUser ? `Edit ${editingUser.displayName}` : 'Provision Workspace User'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure credentials, role template, and fine-grained View/Manage permissions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitUser} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              {formError && (
                <div className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700" role="alert">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Full Name *</label>
                  <input
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Priya Menon"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Work Email *</label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="priya@company.com"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>
                    {editingUser ? 'Reset Password (optional)' : 'Initial Password *'}
                  </label>
                  <input
                    type="password"
                    required={!editingUser}
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={editingUser ? 'Leave blank to keep' : 'Min. 8 characters'}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Role Template</label>
                  <select
                    value={role}
                    disabled={editingUser?.isPrimaryAdmin}
                    onChange={(e) => handleRoleSelectChange(e.target.value as UserRole)}
                    className={INPUT_CLASS}
                  >
                    {USER_ROLES.map((r) => (
                      <option key={r.role} value={r.role}>{r.role}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Department</label>
                  <input
                    list="rbac-dept-list"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Sales / Finance / Production"
                    className={INPUT_CLASS}
                  />
                  <datalist id="rbac-dept-list">
                    {departments.map((d) => (
                      <option key={d.id} value={d.name} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-medium text-slate-700">Account Status</span>
                <div className="inline-flex rounded-xl border border-slate-200 p-0.5 bg-slate-50">
                  {(['Active', 'Inactive'] as UserStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={editingUser?.isPrimaryAdmin || editingUser?.id === currentUser.id}
                      onClick={() => setStatus(st)}
                      className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-50 ${
                        status === st ? 'bg-slate-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Per-Module RBAC Switches */}
              <div className="pt-3 border-t border-slate-200">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-semibold text-slate-900">
                    Module Permissions ({role})
                  </span>
                  {role !== 'Super Admin' && (
                    <button
                      type="button"
                      onClick={() => setPermissions(getDefaultPermissionsForRole(role))}
                      className="text-xs font-medium text-blue-700 hover:text-blue-900 cursor-pointer"
                    >
                      Apply {role} defaults
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {RBAC_MODULES.map((mod) => {
                    const p = permissions[mod.key] ?? { view: false, manage: false };
                    const isSuper = role === 'Super Admin';
                    return (
                      <div
                        key={mod.key}
                        className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-xl"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-800 truncate">{mod.label}</p>
                          <p className="text-[10px] text-slate-400 truncate">{mod.group}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={isSuper}
                            onClick={() => toggleFormPermission(mod.key, 'view')}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                              p.view
                                ? 'bg-slate-900 text-white'
                                : 'bg-white border border-slate-200 text-slate-500'
                            } ${isSuper ? 'opacity-70 cursor-default' : 'cursor-pointer'}`}
                          >
                            {p.view && <Check className="w-3 h-3" />}
                            View
                          </button>
                          <button
                            type="button"
                            disabled={isSuper}
                            onClick={() => toggleFormPermission(mod.key, 'manage')}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                              p.manage
                                ? 'bg-blue-700 text-white'
                                : 'bg-white border border-slate-200 text-slate-500'
                            } ${isSuper ? 'opacity-70 cursor-default' : 'cursor-pointer'}`}
                          >
                            {p.manage && <Check className="w-3 h-3" />}
                            Manage
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-xl cursor-pointer"
                >
                  {saving ? 'Saving...' : editingUser ? 'Update User' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
