import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Building,
  Building2,
  CheckCircle2,
  Cog,
  Database,
  Layers,
  Package,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
  Users2,
  Warehouse,
} from 'lucide-react';
import {
  formatCurrency,
  hasModulePermission,
  type BomApprovalStatus,
  type Company,
  type Contact,
  type CurrencyCode,
  type MasterBom,
  type MasterEntityKey,
  type MasterStatus,
  type NavSection,
  type Product,
  type RbacModuleKey,
  type UserProfile,
} from '../types/crm';
import type { MastersPayload } from '../lib/crmService';
import { MasterModal, type MasterModalState } from './MasterModal';

interface MasterDataViewProps {
  user: UserProfile;
  masters: MastersPayload;
  companies: Company[];
  contacts: Contact[];
  products: Product[];
  currency: CurrencyCode;
  loading: boolean;
  seedingMasters: boolean;
  onSeedMasters: () => Promise<void>;
  onSaveMaster: (kind: MasterEntityKey, payload: Record<string, unknown>, existingId?: string) => Promise<void>;
  onApproveBom: (id: string, status: BomApprovalStatus) => Promise<void>;
  onDeleteMaster: (kind: MasterEntityKey, id: string) => Promise<void>;
  onNavigate: (section: NavSection) => void;
  onQuickCreateCompany: () => void;
  onQuickCreateProduct: () => void;
}

interface MasterDomainMeta {
  order: string;
  key: MasterEntityKey | 'customers' | 'products';
  title: string;
  subtitle: string;
  rbacModule: RbacModuleKey;
  icon: typeof Building;
}

const MASTER_DOMAINS: MasterDomainMeta[] = [
  { order: '01.', key: 'branches', title: 'Company & Branch', subtitle: 'Legal entities, GSTIN, state & fiscal setup', rbacModule: 'masters', icon: Building },
  { order: '02.', key: 'departments', title: 'Departments', subtitle: 'Cost centers, heads & approval limits', rbacModule: 'masters', icon: Users2 },
  { order: '03.', key: 'customers', title: 'Customers & Contacts', subtitle: 'Accounts, credit terms & buying contacts', rbacModule: 'crm', icon: Building2 },
  { order: '04.', key: 'suppliers', title: 'Suppliers & Vendors', subtitle: 'GSTIN, TDS sections & payment terms', rbacModule: 'procurement', icon: Truck },
  { order: '05.', key: 'products', title: 'Products & Services', subtitle: 'SKUs, item types, HSN/SAC, UOM & tax', rbacModule: 'commercial', icon: Package },
  { order: '06.', key: 'warehouses', title: 'Warehouses & Bins', subtitle: 'Storage zones, aisles, racks & costing', rbacModule: 'inventory', icon: Warehouse },
  { order: '07.', key: 'workCentres', title: 'Work Centres', subtitle: 'Shop-floor capacity & conversion rates', rbacModule: 'manufacturing', icon: Cog },
  { order: '08.', key: 'boms', title: 'Bill of Materials', subtitle: 'Components, scrap % & version approvals', rbacModule: 'manufacturing', icon: Layers },
  { order: '09.', key: 'accounts', title: 'Chart of Accounts', subtitle: 'Ledgers, GST/TDS controls & opening balances', rbacModule: 'finance', icon: BookOpen },
  { order: '10.', key: 'slaPolicies', title: 'SLA & AMC Policies', subtitle: 'Response targets, hours & escalation rules', rbacModule: 'support', icon: ShieldCheck },
];

export function MasterDataView({
  user,
  masters,
  companies,
  contacts,
  products,
  currency,
  loading,
  seedingMasters,
  onSeedMasters,
  onSaveMaster,
  onApproveBom,
  onDeleteMaster,
  onNavigate,
  onQuickCreateCompany,
  onQuickCreateProduct,
}: MasterDataViewProps) {
  const [selectedKind, setSelectedKind] = useState<MasterEntityKey>('branches');
  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | MasterStatus>('all');
  const [modal, setModal] = useState<MasterModalState>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const canDeleteMasters = user.role === 'Super Admin' || hasModulePermission(user, 'admin', 'manage');

  const canManageKind = (kind: MasterEntityKey): boolean => {
    if (hasModulePermission(user, 'masters', 'manage')) return true;
    const domain = MASTER_DOMAINS.find((d) => d.key === kind);
    return domain ? hasModulePermission(user, domain.rbacModule, 'manage') : false;
  };

  const canManageSelected = canManageKind(selectedKind);

  const totalDedicatedCount =
    masters.branches.length +
    masters.departments.length +
    masters.suppliers.length +
    masters.warehouses.length +
    masters.workCentres.length +
    masters.boms.length +
    masters.accounts.length +
    masters.slaPolicies.length;

  const totalAllMasters = totalDedicatedCount + companies.length + products.length;
  const approvedBomCount = masters.boms.filter((b) => b.approvalStatus === 'Approved').length;

  const getDomainCount = (key: MasterDomainMeta['key']): number => {
    if (key === 'customers') return companies.length;
    if (key === 'products') return products.length;
    return masters[key].length;
  };

  const q = localSearch.trim().toLowerCase();

  const filteredBranches = useMemo(
    () =>
      masters.branches.filter((b) => {
        if (statusFilter !== 'all' && b.status !== statusFilter) return false;
        if (!q) return true;
        return [b.code, b.legalName, b.branchName, b.gstin, b.city, b.state].some((v) =>
          v.toLowerCase().includes(q)
        );
      }),
    [masters.branches, statusFilter, q]
  );

  const filteredDepartments = useMemo(
    () =>
      masters.departments.filter((d) => {
        if (statusFilter !== 'all' && d.status !== statusFilter) return false;
        if (!q) return true;
        return [d.code, d.name, d.branchName, d.costCenterCode, d.departmentHead].some((v) =>
          v.toLowerCase().includes(q)
        );
      }),
    [masters.departments, statusFilter, q]
  );

  const filteredSuppliers = useMemo(
    () =>
      masters.suppliers.filter((s) => {
        if (statusFilter !== 'all' && s.status !== statusFilter) return false;
        if (!q) return true;
        return [s.code, s.name, s.category, s.gstin, s.city, s.contactPerson].some((v) =>
          v.toLowerCase().includes(q)
        );
      }),
    [masters.suppliers, statusFilter, q]
  );

  const filteredWarehouses = useMemo(
    () =>
      masters.warehouses.filter((w) => {
        if (statusFilter !== 'all' && w.status !== statusFilter) return false;
        if (!q) return true;
        return [w.code, w.name, w.branchName, w.warehouseType, w.binHierarchy, w.managerName].some((v) =>
          v.toLowerCase().includes(q)
        );
      }),
    [masters.warehouses, statusFilter, q]
  );

  const filteredWorkCentres = useMemo(
    () =>
      masters.workCentres.filter((wc) => {
        if (statusFilter !== 'all' && wc.status !== statusFilter) return false;
        if (!q) return true;
        return [wc.code, wc.name, wc.plant].some((v) => v.toLowerCase().includes(q));
      }),
    [masters.workCentres, statusFilter, q]
  );

  const filteredBoms = useMemo(
    () =>
      masters.boms.filter((bom) => {
        if (statusFilter !== 'all' && bom.status !== statusFilter) return false;
        if (!q) return true;
        return [bom.bomCode, bom.finishedItemCode, bom.finishedItemName, bom.version, bom.approvalStatus].some((v) =>
          v.toLowerCase().includes(q)
        );
      }),
    [masters.boms, statusFilter, q]
  );

  const filteredAccounts = useMemo(
    () =>
      masters.accounts.filter((a) => {
        if (statusFilter !== 'all' && a.status !== statusFilter) return false;
        if (!q) return true;
        return [a.ledgerCode, a.accountName, a.accountGroup, a.reportingSection, a.taxClassification].some((v) =>
          v.toLowerCase().includes(q)
        );
      }),
    [masters.accounts, statusFilter, q]
  );

  const filteredSlaPolicies = useMemo(
    () =>
      masters.slaPolicies.filter((p) => {
        if (statusFilter !== 'all' && p.status !== statusFilter) return false;
        if (!q) return true;
        return [p.code, p.name, p.priorityScope, p.escalationOwner, p.coverageWindow].some((v) =>
          v.toLowerCase().includes(q)
        );
      }),
    [masters.slaPolicies, statusFilter, q]
  );

  const handleConfirmDelete = async (kind: MasterEntityKey, id: string) => {
    setBusyId(id);
    try {
      await onDeleteMaster(kind, id);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleBomStatusCycle = async (bom: MasterBom, nextStatus: BomApprovalStatus) => {
    setBusyId(bom.id);
    try {
      await onApproveBom(bom.id, nextStatus);
    } finally {
      setBusyId(null);
    }
  };

  const selectedMeta = MASTER_DOMAINS.find((d) => d.key === selectedKind)!;

  const renderRowActions = (id: string, onEdit: () => void, extra?: React.ReactNode) => (
    <div className="flex items-center justify-end gap-1.5">
      {extra}
      {canManageSelected && (
        <button
          type="button"
          onClick={onEdit}
          title="Edit record"
          className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
      )}
      {canDeleteMasters ? (
        confirmDeleteId === id ? (
          <div className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded-lg px-2 py-0.5">
            <button
              type="button"
              disabled={busyId === id}
              onClick={() => void handleConfirmDelete(selectedKind, id)}
              className="text-[11px] font-semibold text-red-700 hover:text-red-900 cursor-pointer"
            >
              {busyId === id ? '...' : 'Confirm'}
            </button>
            <span className="text-red-300">·</span>
            <button
              type="button"
              onClick={() => setConfirmDeleteId(null)}
              className="text-[11px] text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDeleteId(id)}
            title="Delete record (Super Admin only)"
            className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )
      ) : null}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Top Asymmetric Bento Summary Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-slate-900 text-white rounded-[20px] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-300">Master Data Control Centre</span>
              <Database className="w-4 h-4 text-blue-400" />
            </div>
            <p className="font-display text-3xl font-bold tracking-tight mt-3 font-mono tabular-nums">
              {totalAllMasters}
            </p>
            <p className="text-xs text-slate-300 mt-1">
              Active master records across 10 dependency-ordered domains
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-800 flex flex-wrap items-center gap-2.5">
            {canManageSelected && (
              <button
                type="button"
                onClick={() => setModal({ kind: selectedKind })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add {selectedMeta.title}
              </button>
            )}
            {totalDedicatedCount === 0 && hasModulePermission(user, 'masters', 'manage') && (
              <button
                type="button"
                disabled={seedingMasters}
                onClick={() => void onSeedMasters()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white/10 hover:bg-white/20 text-white rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {seedingMasters ? 'Loading Masters...' : 'Load Sample ERP Masters'}
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="bg-white border border-slate-200/85 rounded-[20px] p-4 flex flex-col justify-between">
            <span className="text-xs font-medium text-slate-500">Branches & Depts</span>
            <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-2">
              {masters.branches.length + masters.departments.length}
            </p>
            <span className="text-[11px] text-slate-500 mt-1">
              {masters.branches.length} branches · {masters.departments.length} depts
            </span>
          </div>

          <div className="bg-white border border-slate-200/85 rounded-[20px] p-4 flex flex-col justify-between">
            <span className="text-xs font-medium text-slate-500">Supply & Stores</span>
            <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-2">
              {masters.suppliers.length + masters.warehouses.length}
            </p>
            <span className="text-[11px] text-slate-500 mt-1">
              {masters.suppliers.length} vendors · {masters.warehouses.length} stores
            </span>
          </div>

          <div className="bg-white border border-slate-200/85 rounded-[20px] p-4 flex flex-col justify-between">
            <span className="text-xs font-medium text-slate-500">Approved BOMs</span>
            <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-2">
              {approvedBomCount}
              <span className="text-sm font-normal text-slate-400">/{masters.boms.length}</span>
            </p>
            <span className="text-[11px] text-slate-500 mt-1">
              {masters.workCentres.length} work centres
            </span>
          </div>

          <div className="bg-white border border-slate-200/85 rounded-[20px] p-4 flex flex-col justify-between">
            <span className="text-xs font-medium text-slate-500">Ledgers & SLAs</span>
            <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-2">
              {masters.accounts.length + masters.slaPolicies.length}
            </p>
            <span className="text-[11px] text-slate-500 mt-1">
              {masters.accounts.length} COA · {masters.slaPolicies.length} SLA
            </span>
          </div>
        </div>
      </div>

      {/* Dependency-Ordered 10 Master Domains Bento Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {MASTER_DOMAINS.map((domain) => {
          const Icon = domain.icon;
          const count = getDomainCount(domain.key);
          const isExternal = domain.key === 'customers' || domain.key === 'products';
          const isSelected = !isExternal && selectedKind === domain.key;

          if (isExternal) {
            const targetNav: NavSection = domain.key === 'customers' ? 'companies' : 'products';
            const canAdd =
              domain.key === 'customers'
                ? hasModulePermission(user, 'crm', 'manage')
                : hasModulePermission(user, 'commercial', 'manage');
            return (
              <div
                key={domain.key}
                className="bg-white border border-slate-200/85 rounded-[20px] p-4 flex flex-col justify-between hover:border-slate-300 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-semibold text-slate-400">
                      {domain.order}
                    </span>
                    <Icon className="w-4 h-4 text-slate-500" />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 mt-2">{domain.title}</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{domain.subtitle}</p>
                </div>
                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="font-mono tabular-nums text-xs font-semibold text-slate-900">
                    {domain.key === 'customers'
                      ? `${companies.length} co · ${contacts.length} ppl`
                      : `${count} items`}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {canAdd && (
                      <button
                        type="button"
                        onClick={domain.key === 'customers' ? onQuickCreateCompany : onQuickCreateProduct}
                        title={`Add ${domain.title}`}
                        className="p-1 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onNavigate(targetNav)}
                      title={`Open ${domain.title}`}
                      className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
                    >
                      Open
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          }

          return (
            <button
              key={domain.key}
              type="button"
              onClick={() => {
                setSelectedKind(domain.key as MasterEntityKey);
                setLocalSearch('');
                setStatusFilter('all');
                setConfirmDeleteId(null);
              }}
              className={`text-left rounded-[20px] p-4 border transition-all cursor-pointer flex flex-col justify-between ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-900 border-slate-200/85 hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[11px] font-mono font-semibold ${
                      isSelected ? 'text-blue-300' : 'text-slate-400'
                    }`}
                  >
                    {domain.order}
                  </span>
                  <Icon className={`w-4 h-4 ${isSelected ? 'text-blue-300' : 'text-slate-500'}`} />
                </div>
                <h3 className="text-sm font-semibold mt-2">{domain.title}</h3>
                <p
                  className={`text-[11px] mt-0.5 leading-snug ${
                    isSelected ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {domain.subtitle}
                </p>
              </div>
              <div
                className={`mt-3 pt-2.5 border-t flex items-center justify-between ${
                  isSelected ? 'border-slate-800' : 'border-slate-100'
                }`}
              >
                <span className="font-mono tabular-nums text-xs font-semibold">
                  {count} {count === 1 ? 'record' : 'records'}
                </span>
                <span
                  className={`text-[11px] font-medium ${
                    isSelected ? 'text-blue-300' : 'text-slate-400'
                  }`}
                >
                  {isSelected ? 'Viewing' : 'Manage'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Master Workbench Bento Card */}
      <div className="bg-white border border-slate-200/85 rounded-[20px] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-semibold text-blue-700">{selectedMeta.order}</span>
              <h2 className="font-display text-base font-bold text-slate-900">{selectedMeta.title}</h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {selectedMeta.subtitle} · Deactivate records for operational retirement; permanent deletion is restricted to Super Admin.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder={`Filter ${selectedMeta.title.toLowerCase()}...`}
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600 w-48 sm:w-56"
              />
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 p-0.5 bg-slate-50">
              {(['all', 'Active', 'Inactive'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {st === 'all' ? 'All' : st}
                </button>
              ))}
            </div>

            {canManageSelected && (
              <button
                type="button"
                onClick={() => setModal({ kind: selectedKind })}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New Record
              </button>
            )}
          </div>
        </div>

        {/* Data Tables */}
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Loading master records...</div>
          ) : (
            <>
              {/* 1. BRANCHES */}
              {selectedKind === 'branches' && (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                      <th className="py-3 px-4">Code & Branch</th>
                      <th className="py-3 px-4">Legal Entity</th>
                      <th className="py-3 px-4">GSTIN / PAN</th>
                      <th className="py-3 px-4">Location</th>
                      <th className="py-3 px-4">Currency & FY</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredBranches.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-500">
                          No branches configured yet. Create your Head Office and plant locations first.
                        </td>
                      </tr>
                    ) : (
                      filteredBranches.map((b) => (
                        <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-mono font-semibold text-slate-900">{b.code}</p>
                            <p className="text-slate-600 mt-0.5">
                              {b.branchName}
                              {b.isHeadOffice && <span className="text-blue-700 font-semibold"> · HQ</span>}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-slate-800 font-medium">{b.legalName}</td>
                          <td className="py-3 px-4 font-mono text-slate-600">
                            <div>{b.gstin || '—'}</div>
                            {b.pan && <div className="text-[11px] text-slate-400">PAN: {b.pan}</div>}
                          </td>
                          <td className="py-3 px-4 text-slate-600">
                            {[b.city, b.state].filter(Boolean).join(', ') || '—'}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-700">
                            {b.currency} · {b.fiscalYearStart}
                          </td>
                          <td className="py-3 px-4">
                            <span className={b.status === 'Active' ? 'text-emerald-700 font-semibold' : 'text-slate-400 font-medium'}>
                              {b.status}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            {renderRowActions(b.id, () => setModal({ kind: 'branches', editing: b }))}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {/* 2. DEPARTMENTS */}
              {selectedKind === 'departments' && (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                      <th className="py-3 px-4">Code & Department</th>
                      <th className="py-3 px-4">Branch</th>
                      <th className="py-3 px-4">Cost Center</th>
                      <th className="py-3 px-4">Department Head</th>
                      <th className="py-3 px-4 text-right">Approval Limit</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredDepartments.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-500">
                          No departments configured yet.
                        </td>
                      </tr>
                    ) : (
                      filteredDepartments.map((d) => (
                        <tr key={d.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-mono font-semibold text-slate-900">{d.code}</p>
                            <p className="text-slate-700 font-medium mt-0.5">{d.name}</p>
                          </td>
                          <td className="py-3 px-4 text-slate-600">{d.branchName || '—'}</td>
                          <td className="py-3 px-4 font-mono text-slate-700">{d.costCenterCode || '—'}</td>
                          <td className="py-3 px-4 text-slate-700">
                            <div>{d.departmentHead || '—'}</div>
                            {d.reportingContext && (
                              <div className="text-[11px] text-slate-400 truncate max-w-[220px]">{d.reportingContext}</div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 font-medium">
                            {formatCurrency(d.approvalLimit, currency)}
                          </td>
                          <td className="py-3 px-4">
                            <span className={d.status === 'Active' ? 'text-emerald-700 font-semibold' : 'text-slate-400 font-medium'}>
                              {d.status}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            {renderRowActions(d.id, () => setModal({ kind: 'departments', editing: d }))}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {/* 3. SUPPLIERS */}
              {selectedKind === 'suppliers' && (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                      <th className="py-3 px-4">Code & Vendor</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">GSTIN & TDS</th>
                      <th className="py-3 px-4">Terms</th>
                      <th className="py-3 px-4">Contact</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredSuppliers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-500">
                          No suppliers registered yet.
                        </td>
                      </tr>
                    ) : (
                      filteredSuppliers.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-mono font-semibold text-slate-900">{s.code}</p>
                            <p className="text-slate-800 font-medium mt-0.5">{s.name}</p>
                          </td>
                          <td className="py-3 px-4 text-slate-600">{s.category}</td>
                          <td className="py-3 px-4 font-mono text-slate-600">
                            <div>{s.gstin || '—'}</div>
                            <div className="text-[11px] font-sans text-slate-400">{s.tdsSection}</div>
                          </td>
                          <td className="py-3 px-4 text-slate-700 font-medium">{s.paymentTerms}</td>
                          <td className="py-3 px-4 text-slate-600">
                            <div>{s.contactPerson || '—'}</div>
                            <div className="text-[11px] text-slate-400">{s.email || s.phone || s.city}</div>
                          </td>
                          <td className="py-3 px-4">
                            <span className={s.status === 'Active' ? 'text-emerald-700 font-semibold' : 'text-slate-400 font-medium'}>
                              {s.status}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            {renderRowActions(s.id, () => setModal({ kind: 'suppliers', editing: s }))}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {/* 4. WAREHOUSES */}
              {selectedKind === 'warehouses' && (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                      <th className="py-3 px-4">Code & Warehouse</th>
                      <th className="py-3 px-4">Type & Costing</th>
                      <th className="py-3 px-4">Branch</th>
                      <th className="py-3 px-4">Location / Bin Hierarchy</th>
                      <th className="py-3 px-4 text-right">Capacity</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredWarehouses.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-500">
                          No warehouses or storage bins configured yet.
                        </td>
                      </tr>
                    ) : (
                      filteredWarehouses.map((w) => (
                        <tr key={w.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-mono font-semibold text-slate-900">{w.code}</p>
                            <p className="text-slate-800 font-medium mt-0.5">{w.name}</p>
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            <div>{w.warehouseType}</div>
                            <div className="text-[11px] text-slate-400">{w.costingMethod}</div>
                          </td>
                          <td className="py-3 px-4 text-slate-600">{w.branchName || '—'}</td>
                          <td className="py-3 px-4 text-slate-600 max-w-[260px]">
                            <div className="truncate" title={w.binHierarchy}>{w.binHierarchy || '—'}</div>
                            {w.managerName && <div className="text-[11px] text-slate-400">Mgr: {w.managerName}</div>}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                            {w.capacity.toLocaleString()} {w.capacityUnit}
                          </td>
                          <td className="py-3 px-4">
                            <span className={w.status === 'Active' ? 'text-emerald-700 font-semibold' : 'text-slate-400 font-medium'}>
                              {w.status}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            {renderRowActions(w.id, () => setModal({ kind: 'warehouses', editing: w }))}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {/* 5. WORK CENTRES */}
              {selectedKind === 'workCentres' && (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                      <th className="py-3 px-4">Code & Work Centre</th>
                      <th className="py-3 px-4">Plant</th>
                      <th className="py-3 px-4 text-right">Capacity / Eff.</th>
                      <th className="py-3 px-4 text-right">Labour / Machine / OH</th>
                      <th className="py-3 px-4 text-right">Hourly Rate</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredWorkCentres.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-500">
                          No work centres configured yet.
                        </td>
                      </tr>
                    ) : (
                      filteredWorkCentres.map((wc) => {
                        const totalRate = wc.labourRate + wc.machineRate + wc.overheadRate;
                        return (
                          <tr key={wc.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4">
                              <p className="font-mono font-semibold text-slate-900">{wc.code}</p>
                              <p className="text-slate-800 font-medium mt-0.5">{wc.name}</p>
                            </td>
                            <td className="py-3 px-4 text-slate-600">
                              {wc.plant || '—'} · {wc.shiftHours}h shift
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                              {wc.capacityPerHour}/hr · {wc.efficiencyPct}%
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                              {formatCurrency(wc.labourRate, currency)} / {formatCurrency(wc.machineRate, currency)} / {formatCurrency(wc.overheadRate, currency)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                              {formatCurrency(totalRate, currency)}/hr
                            </td>
                            <td className="py-3 px-4">
                              <span className={wc.status === 'Active' ? 'text-emerald-700 font-semibold' : 'text-slate-400 font-medium'}>
                                {wc.status}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              {renderRowActions(wc.id, () => setModal({ kind: 'workCentres', editing: wc }))}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              )}

              {/* 6. BOMS */}
              {selectedKind === 'boms' && (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                      <th className="py-3 px-4">BOM Code & Version</th>
                      <th className="py-3 px-4">Finished Item</th>
                      <th className="py-3 px-4 text-right">Base Qty / Yield</th>
                      <th className="py-3 px-4">Components</th>
                      <th className="py-3 px-4">Approval State</th>
                      <th className="py-3 px-4">Effective</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredBoms.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-500">
                          No Bills of Materials defined yet. Create and approve a BOM to authorize production orders.
                        </td>
                      </tr>
                    ) : (
                      filteredBoms.map((bom) => (
                        <tr key={bom.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-mono font-semibold text-slate-900">{bom.bomCode}</p>
                            <p className="text-[11px] font-mono text-slate-500">{bom.version}</p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-medium text-slate-900">{bom.finishedItemName}</p>
                            <p className="text-[11px] font-mono text-slate-400">{bom.finishedItemCode || '—'}</p>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {bom.baseQuantity} · {bom.yieldPct}%
                          </td>
                          <td className="py-3 px-4 text-slate-600">
                            <span className="font-mono font-semibold text-slate-900">{bom.components.length}</span> lines
                            {bom.components.length > 0 && (
                              <div className="text-[11px] text-slate-400 truncate max-w-[200px]">
                                {bom.components.map((c) => c.itemName).join(', ')}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={
                                bom.approvalStatus === 'Approved'
                                  ? 'text-emerald-700 font-semibold'
                                  : bom.approvalStatus === 'Obsolete'
                                    ? 'text-red-600 font-medium'
                                    : 'text-amber-700 font-semibold'
                              }
                            >
                              {bom.approvalStatus}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600">{bom.effectiveFrom || '—'}</td>
                          <td className="py-3 px-4">
                            {renderRowActions(
                              bom.id,
                              () => setModal({ kind: 'boms', editing: bom }),
                              canManageSelected && bom.approvalStatus !== 'Approved' ? (
                                <button
                                  type="button"
                                  disabled={busyId === bom.id}
                                  onClick={() => void handleBomStatusCycle(bom, 'Approved')}
                                  title="Approve BOM for Production"
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 rounded-lg cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Approve
                                </button>
                              ) : canManageSelected && bom.approvalStatus === 'Approved' ? (
                                <button
                                  type="button"
                                  disabled={busyId === bom.id}
                                  onClick={() => void handleBomStatusCycle(bom, 'Obsolete')}
                                  title="Mark BOM Obsolete"
                                  className="px-2 py-1 text-[11px] font-medium text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-lg cursor-pointer"
                                >
                                  Retire
                                </button>
                              ) : null
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {/* 7. CHART OF ACCOUNTS */}
              {selectedKind === 'accounts' && (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                      <th className="py-3 px-4">Ledger Code & Name</th>
                      <th className="py-3 px-4">Account Group</th>
                      <th className="py-3 px-4">Statement</th>
                      <th className="py-3 px-4">Tax Classification</th>
                      <th className="py-3 px-4 text-right">Opening Balance</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredAccounts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-500">
                          No Chart of Accounts ledgers configured yet.
                        </td>
                      </tr>
                    ) : (
                      filteredAccounts.map((a) => (
                        <tr key={a.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-mono font-semibold text-slate-900">{a.ledgerCode}</p>
                            <p className="text-slate-800 font-medium mt-0.5">{a.accountName}</p>
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            <div>{a.accountGroup}</div>
                            {a.subType && <div className="text-[11px] text-slate-400">{a.subType}</div>}
                          </td>
                          <td className="py-3 px-4 text-slate-600">{a.reportingSection}</td>
                          <td className="py-3 px-4 text-slate-700 font-medium">{a.taxClassification}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                            {formatCurrency(a.openingBalance, currency)}{' '}
                            <span className="text-slate-400 font-normal">{a.balanceType}</span>
                          </td>
                          <td className="py-3 px-4">
                            <span className={a.status === 'Active' ? 'text-emerald-700 font-semibold' : 'text-slate-400 font-medium'}>
                              {a.status}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            {renderRowActions(a.id, () => setModal({ kind: 'accounts', editing: a }))}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {/* 8. SLA & AMC POLICIES */}
              {selectedKind === 'slaPolicies' && (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                      <th className="py-3 px-4">Code & Policy</th>
                      <th className="py-3 px-4">Priority Scope</th>
                      <th className="py-3 px-4 text-right">Response / Resolution</th>
                      <th className="py-3 px-4 text-right">AMC Hours</th>
                      <th className="py-3 px-4">Coverage & Escalation</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredSlaPolicies.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-500">
                          No SLA or AMC support policies defined yet.
                        </td>
                      </tr>
                    ) : (
                      filteredSlaPolicies.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-mono font-semibold text-slate-900">{p.code}</p>
                            <p className="text-slate-800 font-medium mt-0.5">{p.name}</p>
                          </td>
                          <td className="py-3 px-4 capitalize font-medium text-slate-700">{p.priorityScope}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                            {p.firstResponseHours}h / {p.resolutionHours}h
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {p.allottedAmcHours} hrs
                          </td>
                          <td className="py-3 px-4 text-slate-600">
                            <div>{p.coverageWindow}</div>
                            {p.escalationOwner && (
                              <div className="text-[11px] text-slate-400">Escalate: {p.escalationOwner}</div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span className={p.status === 'Active' ? 'text-emerald-700 font-semibold' : 'text-slate-400 font-medium'}>
                              {p.status}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            {renderRowActions(p.id, () => setModal({ kind: 'slaPolicies', editing: p }))}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </>
          )}
        </div>
      </div>

      {/* Create/Edit Master Modal */}
      <MasterModal
        modal={modal}
        branches={masters.branches}
        products={products}
        currency={currency}
        onClose={() => setModal(null)}
        onSave={onSaveMaster}
      />
    </div>
  );
}
