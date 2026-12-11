import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Building2,
  CheckSquare,
  Database,
  FileText,
  History,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Package,
  Plus,
  Search,
  Shield,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  approveMasterBom,
  completeActivity,
  createActivity,
  createCompany,
  createContact,
  createDeal,
  createManagedUser,
  createMasterItem,
  createProduct,
  createQuote,
  createTicket,
  deleteActivity,
  deleteCompany,
  deleteContact,
  deleteDeal,
  deleteManagedUser,
  deleteMasterItem,
  deleteProduct,
  deleteQuote,
  deleteTicket,
  fetchAuditLogs,
  fetchCurrentUser,
  fetchWorkspace,
  fetchWorkspaceUsers,
  loginUser,
  logoutUser,
  moveDealStage,
  onUnauthorized,
  patchManagedUserPermissions,
  registerUser,
  seedSampleMastersOnly,
  seedSampleWorkspaceData,
  updateActivity,
  updateCompany,
  updateContact,
  updateDeal,
  updateDealBant,
  updateManagedUser,
  updateMasterItem,
  updateProduct,
  updateQuote,
  updateQuoteStatus,
  updateTicket,
  updateTicketStatus,
  updateUserCurrency,
  updateWorkspaceExchangeRates,
  type ActivityInput,
  type CompanyInput,
  type ContactInput,
  type DealInput,
  type ManagedUserInput,
  type MastersPayload,
  type ProductInput,
  type QuoteInput,
  type TicketInput,
} from './lib/crmService';
import { signInWithGoogle, subscribeToFirebaseAuth } from './lib/firebase';
import {
  CURRENCY_META_MAP,
  DEFAULT_EXCHANGE_RATES,
  SUPPORTED_CURRENCIES,
  getInitials,
  hasModulePermission,
  normalizeExchangeRates,
  setActiveExchangeRates,
  type Activity,
  type AuditLogEntry,
  type BomApprovalStatus,
  type Company,
  type Contact,
  type CurrencyCode,
  type Deal,
  type DealStage,
  type ExchangeRateMap,
  type ManagedUser,
  type MasterEntityKey,
  type NavSection,
  type PermissionMap,
  type Product,
  type Quote,
  type QuoteStatus,
  type RbacModuleKey,
  type SupportTicket,
  type TicketStatus,
  type UserProfile,
} from './types/crm';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInView } from './components/SignInView';
import { OverviewView } from './components/OverviewView';
import { PipelineView } from './components/PipelineView';
import { ContactsView } from './components/ContactsView';
import { CompaniesView } from './components/CompaniesView';
import { ActivitiesView } from './components/ActivitiesView';
import { QuotesView } from './components/QuotesView';
import { ProductsView } from './components/ProductsView';
import { TicketsView } from './components/TicketsView';
import { AnalyticsView } from './components/AnalyticsView';
import { MasterDataView } from './components/MasterDataView';
import { UsersRbacView } from './components/UsersRbacView';
import { AuditTrailView } from './components/AuditTrailView';
import { CurrencyConverterModal } from './components/CurrencyConverterModal';
import { RecordModals, type ModalState } from './components/RecordModals';
import { DetailDrawer, type DrawerSelection } from './components/DetailDrawer';

const EMPTY_MASTERS: MastersPayload = {
  branches: [],
  departments: [],
  suppliers: [],
  warehouses: [],
  workCentres: [],
  boms: [],
  accounts: [],
  slaPolicies: [],
};

interface NavItemDef {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
  modules: RbacModuleKey[];
}

interface NavGroup {
  label: string;
  items: NavItemDef[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Workspace & Masters',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard, modules: ['dashboard'] },
      {
        id: 'masters',
        label: 'Master Data',
        icon: Database,
        modules: ['masters', 'procurement', 'inventory', 'manufacturing', 'finance'],
      },
    ],
  },
  {
    label: 'Sales & CRM',
    items: [
      { id: 'pipeline', label: 'Pipeline', icon: TrendingUp, modules: ['crm'] },
      { id: 'contacts', label: 'Contacts', icon: Users, modules: ['crm'] },
      { id: 'companies', label: 'Companies', icon: Building2, modules: ['crm'] },
      { id: 'activities', label: 'Activities', icon: CheckSquare, modules: ['dashboard', 'crm'] },
    ],
  },
  {
    label: 'Commercial & Service',
    items: [
      { id: 'quotes', label: 'Quotes', icon: FileText, modules: ['commercial'] },
      { id: 'products', label: 'Pricebook', icon: Package, modules: ['commercial'] },
      { id: 'tickets', label: 'Support Cases', icon: LifeBuoy, modules: ['support'] },
    ],
  },
  {
    label: 'Governance & Admin',
    items: [
      { id: 'analytics', label: 'Analytics', icon: BarChart3, modules: ['analytics'] },
      { id: 'audit', label: 'Audit Trail', icon: History, modules: ['analytics', 'admin'] },
      { id: 'users', label: 'Users & RBAC', icon: Shield, modules: ['admin'] },
    ],
  },
];

const SECTION_META: Record<
  NavSection,
  { breadcrumb: string; ctaLabel: string | null; ctaModule?: RbacModuleKey }
> = {
  overview: { breadcrumb: 'Overview', ctaLabel: 'New Deal', ctaModule: 'crm' },
  masters: { breadcrumb: 'Master Data Control Centre', ctaLabel: null },
  pipeline: { breadcrumb: 'Sales Pipeline', ctaLabel: 'New Deal', ctaModule: 'crm' },
  contacts: { breadcrumb: 'Contacts', ctaLabel: 'New Contact', ctaModule: 'crm' },
  companies: { breadcrumb: 'Companies', ctaLabel: 'New Company', ctaModule: 'crm' },
  activities: { breadcrumb: 'Activities', ctaLabel: 'Log Activity', ctaModule: 'dashboard' },
  quotes: { breadcrumb: 'Quotes & Proposals', ctaLabel: 'New Quote', ctaModule: 'commercial' },
  products: { breadcrumb: 'Products & Pricebook', ctaLabel: 'New Product', ctaModule: 'commercial' },
  tickets: { breadcrumb: 'Support Cases', ctaLabel: 'New Case', ctaModule: 'support' },
  analytics: { breadcrumb: 'Revenue Analytics', ctaLabel: 'New Deal', ctaModule: 'crm' },
  audit: { breadcrumb: 'Cross-Module Audit Trail', ctaLabel: null },
  users: { breadcrumb: 'Users & RBAC Matrix', ctaLabel: null },
};

function CrmWorkspace() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [section, setSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [companies, setCompanies] = useState<Company[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [masters, setMasters] = useState<MastersPayload>(EMPTY_MASTERS);
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const [dataLoading, setDataLoading] = useState(false);
  const [usersLoading, setUsersLoading] = useState(false);
  const [auditLoading, setAuditLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [modal, setModal] = useState<ModalState>(null);
  const [drawer, setDrawer] = useState<DrawerSelection>(null);
  const [currencyModalOpen, setCurrencyModalOpen] = useState(false);
  const [exchangeRates, setExchangeRates] = useState<ExchangeRateMap>(() => ({
    ...DEFAULT_EXCHANGE_RATES,
  }));
  const [seeding, setSeeding] = useState(false);
  const [seedingMasters, setSeedingMasters] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  const resetWorkspaceState = useCallback(() => {
    setUser(null);
    setCompanies([]);
    setContacts([]);
    setDeals([]);
    setActivities([]);
    setProducts([]);
    setQuotes([]);
    setTickets([]);
    setMasters(EMPTY_MASTERS);
    setManagedUsers([]);
    setAuditLogs([]);
    setModal(null);
    setDrawer(null);
    setCurrencyModalOpen(false);
    setActiveExchangeRates(DEFAULT_EXCHANGE_RATES);
    setExchangeRates({ ...DEFAULT_EXCHANGE_RATES });
    setWorkspaceError(null);
    setSection('overview');
  }, []);

  useEffect(() => {
    onUnauthorized(() => {
      resetWorkspaceState();
    });
    return () => onUnauthorized(null);
  }, [resetWorkspaceState]);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const list = await fetchWorkspaceUsers();
      setManagedUsers(list);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to load workspace users.');
    } finally {
      setUsersLoading(false);
    }
  }, []);

  const loadAuditLogs = useCallback(async () => {
    setAuditLoading(true);
    try {
      const logs = await fetchAuditLogs();
      setAuditLogs(logs);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to load audit trail.');
    } finally {
      setAuditLoading(false);
    }
  }, []);

  const loadWorkspace = useCallback(async () => {
    setDataLoading(true);
    setWorkspaceError(null);
    try {
      const data = await fetchWorkspace();
      setCompanies(data.companies);
      setContacts(data.contacts);
      setDeals(data.deals);
      setActivities(data.activities);
      setProducts(data.products ?? []);
      setQuotes(data.quotes ?? []);
      setTickets(data.tickets ?? []);
      setMasters(data.masters ?? EMPTY_MASTERS);
      if (data.exchangeRates) {
        const normalized = normalizeExchangeRates(data.exchangeRates);
        setActiveExchangeRates(normalized);
        setExchangeRates(normalized);
      }
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to load workspace data.');
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    if (section === 'users' && hasModulePermission(user, 'admin', 'view')) {
      void loadUsers();
    } else if (
      section === 'audit' &&
      (hasModulePermission(user, 'analytics', 'view') || hasModulePermission(user, 'admin', 'view'))
    ) {
      void loadAuditLogs();
    }
  }, [section, user, loadUsers, loadAuditLogs]);

  const applyAuthenticatedUser = useCallback(
    async (profile: UserProfile) => {
      if (profile.exchangeRates) {
        const normalized = normalizeExchangeRates(profile.exchangeRates);
        setActiveExchangeRates(normalized);
        setExchangeRates(normalized);
      }
      setUser(profile);
      await loadWorkspace();
      if (hasModulePermission(profile, 'admin', 'view')) {
        void loadUsers();
      }
    },
    [loadUsers, loadWorkspace]
  );

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeToFirebaseAuth((fbUser) => {
      if (!fbUser) {
        if (active) setAuthChecking(false);
        return;
      }
      void (async () => {
        try {
          const profile = await fetchCurrentUser();
          if (active) {
            await applyAuthenticatedUser(profile);
          }
        } catch {
          // If Firebase session cannot be synced right now, allow manual sign-in
        } finally {
          if (active) setAuthChecking(false);
        }
      })();
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [applyAuthenticatedUser]);

  const handleGoogleSignIn = async () => {
    await signInWithGoogle();
    const profile = await fetchCurrentUser();
    await applyAuthenticatedUser(profile);
  };

  const handleLogin = async (input: { email: string; password: string }) => {
    const res = await loginUser(input);
    await applyAuthenticatedUser(res.user);
  };

  const handleRegister = async (input: { displayName: string; email: string; password: string }) => {
    const res = await registerUser(input);
    await applyAuthenticatedUser(res.user);
  };

  const handleSignOut = async () => {
    await logoutUser();
    resetWorkspaceState();
  };

  const currency: CurrencyCode = user?.currency ?? 'USD';

  const openActivityBadgeCount = useMemo(
    () => activities.filter((a) => a.status === 'open').length,
    [activities]
  );

  const activeTicketBadgeCount = useMemo(
    () => tickets.filter((t) => t.status !== 'Resolved' && t.status !== 'Closed').length,
    [tickets]
  );

  const totalMastersBadgeCount = useMemo(
    () =>
      masters.branches.length +
      masters.departments.length +
      masters.suppliers.length +
      masters.warehouses.length +
      masters.workCentres.length +
      masters.boms.length +
      masters.accounts.length +
      masters.slaPolicies.length,
    [masters]
  );

  const visibleNavGroups = useMemo(() => {
    if (!user) return [];
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        item.modules.some((mod) => hasModulePermission(user, mod, 'view'))
      ),
    })).filter((g) => g.items.length > 0);
  }, [user]);

  const handlePrimaryCta = () => {
    if (section === 'contacts') setModal({ kind: 'contact' });
    else if (section === 'companies') setModal({ kind: 'company' });
    else if (section === 'activities') setModal({ kind: 'activity' });
    else if (section === 'quotes') setModal({ kind: 'quote' });
    else if (section === 'products') setModal({ kind: 'product' });
    else if (section === 'tickets') setModal({ kind: 'ticket' });
    else setModal({ kind: 'deal' });
  };

  const handleSeedSample = async () => {
    if (!user || seeding) return;
    setSeeding(true);
    setWorkspaceError(null);
    try {
      const data = await seedSampleWorkspaceData();
      setCompanies(data.companies);
      setContacts(data.contacts);
      setDeals(data.deals);
      setActivities(data.activities);
      setProducts(data.products ?? []);
      setQuotes(data.quotes ?? []);
      setTickets(data.tickets ?? []);
      if (data.masters) setMasters(data.masters);
      setUser((prev) => (prev ? { ...prev, seededSampleData: true } : prev));
      showToast('Full sample workspace & ERP masters loaded.');
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to load sample data.');
    } finally {
      setSeeding(false);
    }
  };

  const handleSeedMasters = async () => {
    if (!user || seedingMasters) return;
    setSeedingMasters(true);
    setWorkspaceError(null);
    try {
      const nextMasters = await seedSampleMastersOnly();
      setMasters(nextMasters);
      showToast('Sample ERP master records loaded across all 8 domains.');
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to seed master records.');
    } finally {
      setSeedingMasters(false);
    }
  };

  const handleCurrencyChange = async (next: CurrencyCode) => {
    if (!user || next === currency) return;
    const prevCurrency = currency;
    setUser((prev) => (prev ? { ...prev, currency: next } : prev));
    try {
      await updateUserCurrency(next);
      showToast(
        next === 'USD'
          ? 'Switched workspace currency to USD ($).'
          : `Converted amounts to ${next} (1 USD = ${exchangeRates[next]} ${next}).`
      );
    } catch (err) {
      setUser((prev) => (prev ? { ...prev, currency: prevCurrency } : prev));
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to update currency.');
    }
  };

  const handleSaveExchangeRates = async (nextRates: ExchangeRateMap) => {
    const saved = await updateWorkspaceExchangeRates(nextRates);
    setActiveExchangeRates(saved);
    setExchangeRates(saved);
    showToast('Workspace exchange rates saved and applied.');
  };

  // Master Data CRUD handlers
  const handleSaveMaster = async (
    kind: MasterEntityKey,
    payload: Record<string, unknown>,
    existingId?: string
  ) => {
    if (existingId) {
      const updated = await updateMasterItem<{ id: string }>(kind, existingId, payload);
      setMasters((prev) => ({
        ...prev,
        [kind]: (prev[kind] as { id: string }[]).map((item) =>
          item.id === updated.id ? updated : item
        ),
      }));
      showToast('Master record updated.');
    } else {
      const created = await createMasterItem<{ id: string }>(kind, payload);
      setMasters((prev) => ({
        ...prev,
        [kind]: [created, ...(prev[kind] as { id: string }[])],
      }));
      showToast('Master record created.');
    }
  };

  const handleApproveBom = async (id: string, nextStatus: BomApprovalStatus) => {
    try {
      const updated = await approveMasterBom(id, nextStatus);
      setMasters((prev) => ({
        ...prev,
        boms: prev.boms.map((b) => (b.id === updated.id ? updated : b)),
      }));
      showToast(`BOM ${updated.bomCode} marked ${nextStatus}.`);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to update BOM approval.');
    }
  };

  const handleDeleteMaster = async (kind: MasterEntityKey, id: string) => {
    try {
      await deleteMasterItem(kind, id);
      setMasters((prev) => ({
        ...prev,
        [kind]: (prev[kind] as { id: string }[]).filter((item) => item.id !== id),
      }));
      showToast('Master record deleted.');
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to delete master record.');
    }
  };

  // Users & RBAC CRUD handlers
  const handleCreateUser = async (input: ManagedUserInput) => {
    const created = await createManagedUser(input);
    setManagedUsers((prev) => [...prev, created]);
    showToast(`User ${created.displayName} provisioned (${created.role}).`);
  };

  const handleUpdateUser = async (userId: string, input: ManagedUserInput) => {
    const updated = await updateManagedUser(userId, input);
    setManagedUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    if (user && updated.id === user.id) {
      setUser((prev) =>
        prev
          ? {
              ...prev,
              displayName: updated.displayName,
              role: updated.role,
              department: updated.department,
              permissions: updated.permissions,
            }
          : prev
      );
    }
    showToast(`Updated ${updated.displayName}.`);
  };

  const handlePatchPermissions = async (userId: string, permissions: PermissionMap) => {
    try {
      const updated = await patchManagedUserPermissions(userId, permissions);
      setManagedUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      showToast(`Permissions saved for ${updated.displayName}.`);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to update permissions.');
    }
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      await deleteManagedUser(userId);
      setManagedUsers((prev) => prev.filter((u) => u.id !== userId));
      showToast('User removed from workspace.');
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to delete user.');
    }
  };

  // CRM CRUD handlers backed by PostgreSQL API
  const handleSaveCompany = async (input: CompanyInput, existingId?: string) => {
    if (existingId) {
      const updated = await updateCompany(existingId, input);
      setCompanies((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      showToast('Company updated.');
    } else {
      const created = await createCompany(input);
      setCompanies((prev) => [created, ...prev]);
      showToast('Company added.');
    }
  };

  const handleSaveContact = async (input: ContactInput, existingId?: string) => {
    if (existingId) {
      const updated = await updateContact(existingId, input);
      setContacts((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      showToast('Contact updated.');
    } else {
      const created = await createContact(input);
      setContacts((prev) => [created, ...prev]);
      showToast('Contact added.');
    }
  };

  const handleSaveDeal = async (input: DealInput, existingId?: string) => {
    if (existingId) {
      const updated = await updateDeal(existingId, input);
      setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      showToast('Deal updated.');
    } else {
      const created = await createDeal(input);
      setDeals((prev) => [created, ...prev]);
      showToast('Deal created.');
    }
  };

  const handleSaveActivity = async (input: ActivityInput, existingId?: string) => {
    if (existingId) {
      const updated = await updateActivity(existingId, input);
      setActivities((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      showToast('Activity updated.');
    } else {
      const created = await createActivity(input);
      setActivities((prev) => [created, ...prev]);
      showToast('Activity logged.');
    }
  };

  const handleSaveProduct = async (input: ProductInput, existingId?: string) => {
    if (existingId) {
      const updated = await updateProduct(existingId, input);
      setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      showToast('Product updated.');
    } else {
      const created = await createProduct(input);
      setProducts((prev) => [created, ...prev]);
      showToast('Product added to pricebook.');
    }
  };

  const handleSaveQuote = async (input: QuoteInput, existingId?: string) => {
    if (existingId) {
      const updated = await updateQuote(existingId, input);
      setQuotes((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
      showToast('Quote updated.');
    } else {
      const created = await createQuote(input);
      setQuotes((prev) => [created, ...prev]);
      showToast('Quote created.');
    }
  };

  const handleSaveTicket = async (input: TicketInput, existingId?: string) => {
    if (existingId) {
      const updated = await updateTicket(existingId, input);
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      showToast('Support case updated.');
    } else {
      const created = await createTicket(input);
      setTickets((prev) => [created, ...prev]);
      showToast('Support case created.');
    }
  };

  const handleMoveStage = async (deal: Deal, stage: DealStage) => {
    try {
      const updated = await moveDealStage(deal, stage);
      setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      showToast(`Moved "${deal.title}" stage.`);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to move deal stage.');
    }
  };

  const handleToggleDealBant = async (
    deal: Deal,
    field: 'budgetConfirmed' | 'authorityConfirmed' | 'needConfirmed' | 'timelineConfirmed'
  ) => {
    try {
      const updated = await updateDealBant(deal.id, { [field]: !deal[field] });
      setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to update deal qualification.');
    }
  };

  const handleChangeQuoteStatus = async (quote: Quote, status: QuoteStatus) => {
    try {
      const updated = await updateQuoteStatus(quote.id, status);
      setQuotes((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
      showToast(`Quote ${quote.quoteNumber} marked ${status}.`);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to update quote status.');
    }
  };

  const handleChangeTicketStatus = async (ticket: SupportTicket, status: TicketStatus) => {
    try {
      const updated = await updateTicketStatus(ticket.id, status);
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      showToast(`Case ${ticket.ticketNumber} marked ${status}.`);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to update case status.');
    }
  };

  const handleCompleteActivity = async (activity: Activity) => {
    try {
      const updated = await completeActivity(activity);
      setActivities((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      showToast('Activity marked completed.');
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to complete activity.');
    }
  };

  if (!user && authChecking) {
    return (
      <div className="min-h-screen bento-canvas-grid flex items-center justify-center p-6">
        <div className="text-sm font-medium text-slate-500">Loading workspace...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <SignInView
        onLogin={handleLogin}
        onRegister={handleRegister}
        onGoogleSignIn={handleGoogleSignIn}
      />
    );
  }

  const canSeedAnySample =
    hasModulePermission(user, 'masters', 'manage') &&
    (!user.seededSampleData || (products.length === 0 && quotes.length === 0 && tickets.length === 0));

  const getNavCount = (id: NavSection): number | null => {
    if (id === 'masters') return totalMastersBadgeCount;
    if (id === 'pipeline') return deals.length;
    if (id === 'contacts') return contacts.length;
    if (id === 'companies') return companies.length;
    if (id === 'activities') return openActivityBadgeCount;
    if (id === 'quotes') return quotes.length;
    if (id === 'products') return products.length;
    if (id === 'tickets') return activeTicketBadgeCount;
    if (id === 'users') return managedUsers.length || null;
    return null;
  };

  const activeMeta = SECTION_META[section];
  const showPrimaryCta =
    Boolean(activeMeta.ctaLabel) &&
    (!activeMeta.ctaModule || hasModulePermission(user, activeMeta.ctaModule, 'manage'));

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-[60px] px-5 border-b border-slate-100 flex items-center justify-between">
        <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Meridian CRM
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 text-slate-400 hover:text-slate-700 rounded-xl cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto" aria-label="Main navigation">
        {visibleNavGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-1.5 text-[11px] font-medium text-slate-400">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                const count = getNavCount(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setSearchQuery('');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-sm font-medium rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {count !== null && count > 0 && (
                      <span
                        className={`font-mono tabular-nums text-xs ${
                          active ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Workspace preferences & user profile */}
      <div className="p-4 border-t border-slate-100 space-y-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="currency-select" className="text-xs font-medium text-slate-500">
              Currency
            </label>
            <button
              type="button"
              onClick={() => setCurrencyModalOpen(true)}
              className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
            >
              FX & Converter
            </button>
          </div>
          <select
            id="currency-select"
            value={currency}
            onChange={(e) => void handleCurrencyChange(e.target.value as CurrencyCode)}
            className="w-full text-xs font-mono font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 focus:outline-none focus:border-blue-600 cursor-pointer"
          >
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol}) — {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {getInitials(user.displayName || user.email)}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {user.displayName}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {user.role}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            title="Sign out"
            aria-label="Sign out"
            className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  const showSearch =
    section !== 'overview' &&
    section !== 'analytics' &&
    section !== 'masters' &&
    section !== 'users' &&
    section !== 'audit';

  return (
    <div className="min-h-screen bg-[#EEF2F6] flex lg:gap-4 lg:p-4">
      {/* Desktop Floating Bento Sidebar */}
      <aside className="hidden lg:block w-[252px] bg-white border border-slate-200/85 rounded-[20px] shrink-0 sticky top-4 h-[calc(100vh-2rem)] overflow-hidden">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-900/40 flex p-3"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-[264px] bg-white h-full border border-slate-200 rounded-[20px] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Bento Content Area */}
      <div className="flex-1 min-w-0 flex flex-col gap-3.5 sm:gap-4 p-3 sm:p-4 lg:p-0">
        {/* Floating Bento Top Bar */}
        <header className="h-[60px] bg-white border border-slate-200/85 rounded-[20px] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-3 lg:top-4 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-xl cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">Workspace</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {activeMeta.breadcrumb}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {showSearch && (
              <div className="relative hidden sm:block">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${section}...`}
                  aria-label={`Search ${section}`}
                  className="w-52 md:w-60 pl-9 pr-3 py-1.5 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600 transition-colors"
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => setCurrencyModalOpen(true)}
              title="Open Multi-Currency Converter & Exchange Rates"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-blue-700" />
              <span>
                {currency} ({CURRENCY_META_MAP[currency].symbol})
              </span>
              {currency !== 'USD' && (
                <span className="hidden md:inline text-[11px] font-normal text-slate-500">
                  · {exchangeRates[currency]}/$
                </span>
              )}
            </button>

            {showPrimaryCta && activeMeta.ctaLabel && (
              <button
                type="button"
                onClick={handlePrimaryCta}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                {activeMeta.ctaLabel}
              </button>
            )}
          </div>
        </header>

        {/* Mobile search bar when inside list sections */}
        {showSearch && (
          <div className="sm:hidden">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${section}...`}
                aria-label={`Search ${section}`}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200/85 rounded-2xl focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>
        )}

        {/* Active View Viewport */}
        <main className="flex-1 max-w-[1600px] w-full mx-auto pb-4">
          {workspaceError && (
            <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-2xl flex items-center justify-between gap-4 text-xs text-red-700" role="alert">
              <span>{workspaceError}</span>
              <button
                type="button"
                onClick={() => setWorkspaceError(null)}
                className="text-red-700 hover:text-red-900 font-medium cursor-pointer whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          )}

          {section === 'overview' && (
            <OverviewView
              companies={companies}
              contacts={contacts}
              deals={deals}
              activities={activities}
              products={products}
              quotes={quotes}
              tickets={tickets}
              currency={currency}
              loading={dataLoading}
              canSeedSample={canSeedAnySample}
              seeding={seeding}
              onSeedSample={handleSeedSample}
              onNavigate={(next) => {
                setSearchQuery('');
                setSection(next);
              }}
              onOpenNewDeal={() => setModal({ kind: 'deal' })}
              onOpenNewActivity={() => setModal({ kind: 'activity' })}
              onSelectDeal={(deal) => setDrawer({ kind: 'deal', id: deal.id })}
              onSelectQuote={(quote) => setDrawer({ kind: 'quote', id: quote.id })}
              onSelectTicket={(ticket) => setDrawer({ kind: 'ticket', id: ticket.id })}
              onCompleteActivity={handleCompleteActivity}
            />
          )}

          {section === 'masters' && (
            <MasterDataView
              user={user}
              masters={masters}
              companies={companies}
              contacts={contacts}
              products={products}
              currency={currency}
              loading={dataLoading}
              seedingMasters={seedingMasters}
              onSeedMasters={handleSeedMasters}
              onSaveMaster={handleSaveMaster}
              onApproveBom={handleApproveBom}
              onDeleteMaster={handleDeleteMaster}
              onNavigate={(next) => {
                setSearchQuery('');
                setSection(next);
              }}
              onQuickCreateCompany={() => setModal({ kind: 'company' })}
              onQuickCreateProduct={() => setModal({ kind: 'product' })}
            />
          )}

          {section === 'users' && (
            <UsersRbacView
              currentUser={user}
              users={managedUsers}
              departments={masters.departments}
              loading={usersLoading}
              onCreateUser={handleCreateUser}
              onUpdateUser={handleUpdateUser}
              onPatchPermissions={handlePatchPermissions}
              onDeleteUser={handleDeleteUser}
              onRefresh={loadUsers}
            />
          )}

          {section === 'audit' && (
            <AuditTrailView
              logs={auditLogs}
              loading={auditLoading}
              onRefresh={loadAuditLogs}
            />
          )}

          {section === 'pipeline' && (
            <PipelineView
              deals={deals}
              currency={currency}
              loading={dataLoading}
              searchQuery={searchQuery}
              onNewDeal={(stage) => setModal({ kind: 'deal', defaultStage: stage })}
              onSelectDeal={(deal) => setDrawer({ kind: 'deal', id: deal.id })}
              onMoveStage={handleMoveStage}
            />
          )}

          {section === 'contacts' && (
            <ContactsView
              contacts={contacts}
              loading={dataLoading}
              searchQuery={searchQuery}
              onNewContact={() => setModal({ kind: 'contact' })}
              onSelectContact={(contact) => setDrawer({ kind: 'contact', id: contact.id })}
            />
          )}

          {section === 'companies' && (
            <CompaniesView
              companies={companies}
              contacts={contacts}
              deals={deals}
              tickets={tickets}
              currency={currency}
              loading={dataLoading}
              searchQuery={searchQuery}
              onNewCompany={() => setModal({ kind: 'company' })}
              onSelectCompany={(company) => setDrawer({ kind: 'company', id: company.id })}
            />
          )}

          {section === 'activities' && (
            <ActivitiesView
              activities={activities}
              loading={dataLoading}
              searchQuery={searchQuery}
              onNewActivity={() => setModal({ kind: 'activity' })}
              onEditActivity={(activity) => setModal({ kind: 'activity', editing: activity })}
              onCompleteActivity={handleCompleteActivity}
              onDeleteActivity={async (id) => {
                await deleteActivity(id);
                setActivities((prev) => prev.filter((a) => a.id !== id));
                showToast('Activity deleted.');
              }}
            />
          )}

          {section === 'quotes' && (
            <QuotesView
              quotes={quotes}
              currency={currency}
              loading={dataLoading}
              searchQuery={searchQuery}
              onNewQuote={() => setModal({ kind: 'quote' })}
              onSelectQuote={(quote) => setDrawer({ kind: 'quote', id: quote.id })}
              onEditQuote={(quote) => setModal({ kind: 'quote', editing: quote })}
              onChangeQuoteStatus={handleChangeQuoteStatus}
            />
          )}

          {section === 'products' && (
            <ProductsView
              products={products}
              currency={currency}
              loading={dataLoading}
              searchQuery={searchQuery}
              onNewProduct={() => setModal({ kind: 'product' })}
              onEditProduct={(product) => setModal({ kind: 'product', editing: product })}
              onDeleteProduct={async (id) => {
                await deleteProduct(id);
                setProducts((prev) => prev.filter((p) => p.id !== id));
                showToast('Product deleted.');
              }}
            />
          )}

          {section === 'tickets' && (
            <TicketsView
              tickets={tickets}
              loading={dataLoading}
              searchQuery={searchQuery}
              onNewTicket={() => setModal({ kind: 'ticket' })}
              onSelectTicket={(ticket) => setDrawer({ kind: 'ticket', id: ticket.id })}
              onEditTicket={(ticket) => setModal({ kind: 'ticket', editing: ticket })}
              onChangeTicketStatus={handleChangeTicketStatus}
            />
          )}

          {section === 'analytics' && (
            <AnalyticsView
              companies={companies}
              contacts={contacts}
              deals={deals}
              products={products}
              quotes={quotes}
              tickets={tickets}
              currency={currency}
              loading={dataLoading}
            />
          )}
        </main>
      </div>

      {/* Slide-over Detail Drawer */}
      <DetailDrawer
        selection={drawer}
        companies={companies}
        contacts={contacts}
        deals={deals}
        activities={activities}
        quotes={quotes}
        tickets={tickets}
        currency={currency}
        onClose={() => setDrawer(null)}
        onEditCompany={(company) => setModal({ kind: 'company', editing: company })}
        onDeleteCompany={async (id) => {
          await deleteCompany(id);
          setCompanies((prev) => prev.filter((c) => c.id !== id));
          setContacts((prev) => prev.map((c) => (c.companyId === id ? { ...c, companyId: '' } : c)));
          setDeals((prev) => prev.map((d) => (d.companyId === id ? { ...d, companyId: '' } : d)));
          setQuotes((prev) => prev.map((q) => (q.companyId === id ? { ...q, companyId: '' } : q)));
          setTickets((prev) => prev.map((t) => (t.companyId === id ? { ...t, companyId: '' } : t)));
          showToast('Company deleted.');
        }}
        onEditContact={(contact) => setModal({ kind: 'contact', editing: contact })}
        onDeleteContact={async (id) => {
          await deleteContact(id);
          setContacts((prev) => prev.filter((c) => c.id !== id));
          setDeals((prev) => prev.map((d) => (d.contactId === id ? { ...d, contactId: '' } : d)));
          setQuotes((prev) => prev.map((q) => (q.contactId === id ? { ...q, contactId: '' } : q)));
          setTickets((prev) => prev.map((t) => (t.contactId === id ? { ...t, contactId: '' } : t)));
          showToast('Contact deleted.');
        }}
        onEditDeal={(deal) => setModal({ kind: 'deal', editing: deal })}
        onMoveDealStage={handleMoveStage}
        onToggleDealBant={handleToggleDealBant}
        onDeleteDeal={async (id) => {
          await deleteDeal(id);
          setDeals((prev) => prev.filter((d) => d.id !== id));
          setQuotes((prev) => prev.map((q) => (q.dealId === id ? { ...q, dealId: '' } : q)));
          setTickets((prev) => prev.map((t) => (t.dealId === id ? { ...t, dealId: '' } : t)));
          showToast('Deal deleted.');
        }}
        onEditQuote={(quote) => setModal({ kind: 'quote', editing: quote })}
        onChangeQuoteStatus={handleChangeQuoteStatus}
        onDeleteQuote={async (id) => {
          await deleteQuote(id);
          setQuotes((prev) => prev.filter((q) => q.id !== id));
          showToast('Quote deleted.');
        }}
        onEditTicket={(ticket) => setModal({ kind: 'ticket', editing: ticket })}
        onChangeTicketStatus={handleChangeTicketStatus}
        onDeleteTicket={async (id) => {
          await deleteTicket(id);
          setTickets((prev) => prev.filter((t) => t.id !== id));
          showToast('Support case deleted.');
        }}
        onLogActivity={(defaults) =>
          setModal({
            kind: 'activity',
            defaultCompanyId: defaults.companyId,
            defaultContactId: defaults.contactId,
            defaultDealId: defaults.dealId,
          })
        }
        onCreateQuote={(defaults) =>
          setModal({
            kind: 'quote',
            defaultCompanyId: defaults.companyId,
            defaultContactId: defaults.contactId,
            defaultDealId: defaults.dealId,
          })
        }
        onCreateTicket={(defaults) =>
          setModal({
            kind: 'ticket',
            defaultCompanyId: defaults.companyId,
            defaultContactId: defaults.contactId,
            defaultDealId: defaults.dealId,
          })
        }
        onCompleteActivity={handleCompleteActivity}
        onSelectRecord={(next) => setDrawer(next)}
      />

      {/* Create/Edit Record Modals */}
      <RecordModals
        modal={modal}
        companies={companies}
        contacts={contacts}
        deals={deals}
        products={products}
        currency={currency}
        onClose={() => setModal(null)}
        onSaveCompany={handleSaveCompany}
        onSaveContact={handleSaveContact}
        onSaveDeal={handleSaveDeal}
        onSaveActivity={handleSaveActivity}
        onSaveProduct={handleSaveProduct}
        onSaveQuote={handleSaveQuote}
        onSaveTicket={handleSaveTicket}
      />

      {/* Multi-Currency Converter & Exchange Rates Modal */}
      <CurrencyConverterModal
        open={currencyModalOpen}
        activeCurrency={currency}
        exchangeRates={exchangeRates}
        canEditRates={
          hasModulePermission(user, 'finance', 'manage') ||
          hasModulePermission(user, 'masters', 'manage') ||
          hasModulePermission(user, 'commercial', 'manage') ||
          hasModulePermission(user, 'admin', 'manage')
        }
        onClose={() => setCurrencyModalOpen(false)}
        onChangeWorkspaceCurrency={handleCurrencyChange}
        onSaveExchangeRates={handleSaveExchangeRates}
      />

      {/* Subtle Toast Confirmation */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CrmWorkspace />
    </ErrorBoundary>
  );
}
