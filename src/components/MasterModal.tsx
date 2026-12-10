import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  ACCOUNT_GROUPS,
  BILLING_TERMS,
  BOM_APPROVAL_STATUSES,
  BOM_ISSUE_METHODS,
  COSTING_METHODS,
  REPORTING_SECTIONS,
  SLA_COVERAGE_WINDOWS,
  SUPPLIER_CATEGORIES,
  SUPPORTED_CURRENCIES,
  TAX_CLASSIFICATIONS,
  TDS_SECTIONS,
  TICKET_PRIORITIES,
  WAREHOUSE_TYPES,
  fromBaseCurrency,
  toBaseCurrency,
  type AccountGroup,
  type BalanceType,
  type BillingTerms,
  type BomApprovalStatus,
  type BomComponent,
  type BomIssueMethod,
  type CostingMethod,
  type CurrencyCode,
  type MasterAccount,
  type MasterBom,
  type MasterBranch,
  type MasterDepartment,
  type MasterEntityKey,
  type MasterSlaPolicy,
  type MasterStatus,
  type MasterSupplier,
  type MasterWarehouse,
  type MasterWorkCentre,
  type Product,
  type ReportingSection,
  type SlaCoverageWindow,
  type SupplierCategory,
  type TaxClassification,
  type TicketPriority,
  type WarehouseType,
} from '../types/crm';

export type MasterModalState =
  | { kind: 'branches'; editing?: MasterBranch }
  | { kind: 'departments'; editing?: MasterDepartment }
  | { kind: 'suppliers'; editing?: MasterSupplier }
  | { kind: 'warehouses'; editing?: MasterWarehouse }
  | { kind: 'workCentres'; editing?: MasterWorkCentre }
  | { kind: 'boms'; editing?: MasterBom }
  | { kind: 'accounts'; editing?: MasterAccount }
  | { kind: 'slaPolicies'; editing?: MasterSlaPolicy }
  | null;

interface MasterModalProps {
  modal: MasterModalState;
  branches: MasterBranch[];
  products: Product[];
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (kind: MasterEntityKey, payload: Record<string, unknown>, existingId?: string) => Promise<void>;
}

const INPUT_CLASS =
  'w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15';
const LABEL_CLASS = 'block text-xs font-medium text-slate-700 mb-1';

const MODAL_TITLES: Record<MasterEntityKey, string> = {
  branches: 'Company & Branch',
  departments: 'Department',
  suppliers: 'Supplier / Vendor',
  warehouses: 'Warehouse & Location',
  workCentres: 'Work Centre',
  boms: 'Bill of Materials (BOM)',
  accounts: 'Chart of Accounts Ledger',
  slaPolicies: 'SLA & AMC Policy',
};

function makeEmptyBomComponent(): BomComponent {
  return {
    id: `comp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    itemCode: '',
    itemName: '',
    quantity: 1,
    uom: 'Nos',
    scrapPct: 0,
    issueMethod: 'Manual',
  };
}

export function MasterModal({
  modal,
  branches,
  products,
  currency,
  onClose,
  onSave,
}: MasterModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Branch fields
  const [bCode, setBCode] = useState('');
  const [bLegalName, setBLegalName] = useState('');
  const [bBranchName, setBBranchName] = useState('');
  const [bGstin, setBGstin] = useState('');
  const [bPan, setBPan] = useState('');
  const [bState, setBState] = useState('');
  const [bCity, setBCity] = useState('');
  const [bAddress, setBAddress] = useState('');
  const [bPhone, setBPhone] = useState('');
  const [bEmail, setBEmail] = useState('');
  const [bCurrency, setBCurrency] = useState<CurrencyCode>(currency);
  const [bFiscalStart, setBFiscalStart] = useState('April');
  const [bIsHo, setBIsHo] = useState(false);

  // Department fields
  const [dCode, setDCode] = useState('');
  const [dName, setDName] = useState('');
  const [dBranchName, setDBranchName] = useState('');
  const [dCostCenter, setDCostCenter] = useState('');
  const [dHead, setDHead] = useState('');
  const [dReporting, setDReporting] = useState('');
  const [dLimit, setDLimit] = useState('0');

  // Supplier fields
  const [sCode, setSCode] = useState('');
  const [sName, setSName] = useState('');
  const [sCategory, setSCategory] = useState<SupplierCategory>('Raw Material');
  const [sGstin, setSGstin] = useState('');
  const [sPan, setSPan] = useState('');
  const [sTds, setSTds] = useState<string>('194C (Contractors)');
  const [sTerms, setSTerms] = useState<BillingTerms>('Net 30');
  const [sState, setSState] = useState('');
  const [sCity, setSCity] = useState('');
  const [sAddress, setSAddress] = useState('');
  const [sContact, setSContact] = useState('');
  const [sEmail, setSEmail] = useState('');
  const [sPhone, setSPhone] = useState('');
  const [sBank, setSBank] = useState('');

  // Warehouse fields
  const [wCode, setWCode] = useState('');
  const [wName, setWName] = useState('');
  const [wBranchName, setWBranchName] = useState('');
  const [wType, setWType] = useState<WarehouseType>('Main Store');
  const [wCosting, setWCosting] = useState<CostingMethod>('Weighted Average');
  const [wCapacity, setWCapacity] = useState('1000');
  const [wCapUnit, setWCapUnit] = useState('Sq.Ft');
  const [wBins, setWBins] = useState('');
  const [wManager, setWManager] = useState('');

  // Work Centre fields
  const [wcCode, setWcCode] = useState('');
  const [wcName, setWcName] = useState('');
  const [wcPlant, setWcPlant] = useState('');
  const [wcCapHr, setWcCapHr] = useState('10');
  const [wcEff, setWcEff] = useState('85');
  const [wcLabour, setWcLabour] = useState('0');
  const [wcMachine, setWcMachine] = useState('0');
  const [wcOverhead, setWcOverhead] = useState('0');
  const [wcShift, setWcShift] = useState('8');

  // BOM fields
  const [bomCode, setBomCode] = useState('');
  const [bomItemCode, setBomItemCode] = useState('');
  const [bomItemName, setBomItemName] = useState('');
  const [bomVersion, setBomVersion] = useState('v1.0');
  const [bomBaseQty, setBomBaseQty] = useState('1');
  const [bomYield, setBomYield] = useState('100');
  const [bomEffective, setBomEffective] = useState(new Date().toISOString().slice(0, 10));
  const [bomApproval, setBomApproval] = useState<BomApprovalStatus>('Draft');
  const [bomComponents, setBomComponents] = useState<BomComponent[]>([makeEmptyBomComponent()]);
  const [bomNotes, setBomNotes] = useState('');

  // Account fields
  const [aCode, setACode] = useState('');
  const [aName, setAName] = useState('');
  const [aGroup, setAGroup] = useState<AccountGroup>('Assets');
  const [aSection, setASection] = useState<ReportingSection>('Balance Sheet');
  const [aSubType, setASubType] = useState('');
  const [aTaxClass, setATaxClass] = useState<TaxClassification>('None');
  const [aOpening, setAOpening] = useState('0');
  const [aBalType, setABalType] = useState<BalanceType>('Dr');

  // SLA fields
  const [slaCode, setSlaCode] = useState('');
  const [slaName, setSlaName] = useState('');
  const [slaPriority, setSlaPriority] = useState<TicketPriority | 'all'>('high');
  const [slaResponse, setSlaResponse] = useState('4');
  const [slaResolution, setSlaResolution] = useState('24');
  const [slaAmc, setSlaAmc] = useState('40');
  const [slaEscalation, setSlaEscalation] = useState('');
  const [slaWindow, setSlaWindow] = useState<SlaCoverageWindow>('Business Hours (9-6)');

  // Common Status
  const [status, setStatus] = useState<MasterStatus>('Active');

  useEffect(() => {
    if (!modal) return;
    setError(null);
    setSubmitting(false);

    const defaultBranch = branches[0]?.branchName ?? '';

    const toDisplayStr = (baseVal: number | undefined | null) => {
      const converted = fromBaseCurrency(baseVal ?? 0, currency);
      return String(Math.round(converted * 100) / 100);
    };

    if (modal.kind === 'branches') {
      const e = modal.editing;
      setBCode(e?.code ?? '');
      setBLegalName(e?.legalName ?? '');
      setBBranchName(e?.branchName ?? '');
      setBGstin(e?.gstin ?? '');
      setBPan(e?.pan ?? '');
      setBState(e?.state ?? '');
      setBCity(e?.city ?? '');
      setBAddress(e?.address ?? '');
      setBPhone(e?.phone ?? '');
      setBEmail(e?.email ?? '');
      setBCurrency(e?.currency ?? currency);
      setBFiscalStart(e?.fiscalYearStart ?? 'April');
      setBIsHo(e?.isHeadOffice ?? false);
      setStatus(e?.status ?? 'Active');
    } else if (modal.kind === 'departments') {
      const e = modal.editing;
      setDCode(e?.code ?? '');
      setDName(e?.name ?? '');
      setDBranchName(e?.branchName ?? defaultBranch);
      setDCostCenter(e?.costCenterCode ?? '');
      setDHead(e?.departmentHead ?? '');
      setDReporting(e?.reportingContext ?? '');
      setDLimit(toDisplayStr(e?.approvalLimit));
      setStatus(e?.status ?? 'Active');
    } else if (modal.kind === 'suppliers') {
      const e = modal.editing;
      setSCode(e?.code ?? '');
      setSName(e?.name ?? '');
      setSCategory(e?.category ?? 'Raw Material');
      setSGstin(e?.gstin ?? '');
      setSPan(e?.pan ?? '');
      setSTds(e?.tdsSection ?? '194C (Contractors)');
      setSTerms(e?.paymentTerms ?? 'Net 30');
      setSState(e?.state ?? '');
      setSCity(e?.city ?? '');
      setSAddress(e?.address ?? '');
      setSContact(e?.contactPerson ?? '');
      setSEmail(e?.email ?? '');
      setSPhone(e?.phone ?? '');
      setSBank(e?.bankDetails ?? '');
      setStatus(e?.status ?? 'Active');
    } else if (modal.kind === 'warehouses') {
      const e = modal.editing;
      setWCode(e?.code ?? '');
      setWName(e?.name ?? '');
      setWBranchName(e?.branchName ?? defaultBranch);
      setWType(e?.warehouseType ?? 'Main Store');
      setWCosting(e?.costingMethod ?? 'Weighted Average');
      setWCapacity(String(e?.capacity ?? 1000));
      setWCapUnit(e?.capacityUnit ?? 'Sq.Ft');
      setWBins(e?.binHierarchy ?? 'Zone A > Aisle 1 > Rack 1 > Bin 01');
      setWManager(e?.managerName ?? '');
      setStatus(e?.status ?? 'Active');
    } else if (modal.kind === 'workCentres') {
      const e = modal.editing;
      setWcCode(e?.code ?? '');
      setWcName(e?.name ?? '');
      setWcPlant(e?.plant ?? defaultBranch);
      setWcCapHr(String(e?.capacityPerHour ?? 10));
      setWcEff(String(e?.efficiencyPct ?? 85));
      setWcLabour(toDisplayStr(e?.labourRate));
      setWcMachine(toDisplayStr(e?.machineRate));
      setWcOverhead(toDisplayStr(e?.overheadRate));
      setWcShift(String(e?.shiftHours ?? 8));
      setStatus(e?.status ?? 'Active');
    } else if (modal.kind === 'boms') {
      const e = modal.editing;
      setBomCode(e?.bomCode ?? '');
      setBomItemCode(e?.finishedItemCode ?? '');
      setBomItemName(e?.finishedItemName ?? '');
      setBomVersion(e?.version ?? 'v1.0');
      setBomBaseQty(String(e?.baseQuantity ?? 1));
      setBomYield(String(e?.yieldPct ?? 100));
      setBomEffective(e?.effectiveFrom ?? new Date().toISOString().slice(0, 10));
      setBomApproval(e?.approvalStatus ?? 'Draft');
      setBomComponents(e?.components?.length ? e.components : [makeEmptyBomComponent()]);
      setBomNotes(e?.notes ?? '');
      setStatus(e?.status ?? 'Active');
    } else if (modal.kind === 'accounts') {
      const e = modal.editing;
      setACode(e?.ledgerCode ?? '');
      setAName(e?.accountName ?? '');
      setAGroup(e?.accountGroup ?? 'Assets');
      setASection(e?.reportingSection ?? 'Balance Sheet');
      setASubType(e?.subType ?? '');
      setATaxClass(e?.taxClassification ?? 'None');
      setAOpening(toDisplayStr(e?.openingBalance));
      setABalType(e?.balanceType ?? 'Dr');
      setStatus(e?.status ?? 'Active');
    } else if (modal.kind === 'slaPolicies') {
      const e = modal.editing;
      setSlaCode(e?.code ?? '');
      setSlaName(e?.name ?? '');
      setSlaPriority(e?.priorityScope ?? 'high');
      setSlaResponse(String(e?.firstResponseHours ?? 4));
      setSlaResolution(String(e?.resolutionHours ?? 24));
      setSlaAmc(String(e?.allottedAmcHours ?? 40));
      setSlaEscalation(e?.escalationOwner ?? '');
      setSlaWindow(e?.coverageWindow ?? 'Business Hours (9-6)');
      setStatus(e?.status ?? 'Active');
    }
  }, [modal, branches, currency]);

  if (!modal) return null;

  const isEditing = Boolean(modal.editing);
  const title = `${isEditing ? 'Edit' : 'New'} ${MODAL_TITLES[modal.kind]}`;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      let payload: Record<string, unknown> = {};

      if (modal.kind === 'branches') {
        payload = {
          code: bCode.trim(),
          legalName: bLegalName.trim(),
          branchName: bBranchName.trim(),
          gstin: bGstin.trim().toUpperCase(),
          pan: bPan.trim().toUpperCase(),
          state: bState.trim(),
          city: bCity.trim(),
          address: bAddress.trim(),
          phone: bPhone.trim(),
          email: bEmail.trim(),
          currency: bCurrency,
          fiscalYearStart: bFiscalStart,
          isHeadOffice: bIsHo,
          status,
        };
      } else if (modal.kind === 'departments') {
        payload = {
          code: dCode.trim(),
          name: dName.trim(),
          branchName: dBranchName.trim(),
          costCenterCode: dCostCenter.trim(),
          departmentHead: dHead.trim(),
          reportingContext: dReporting.trim(),
          approvalLimit: Math.round(toBaseCurrency(Number(dLimit) || 0, currency) * 100) / 100,
          status,
        };
      } else if (modal.kind === 'suppliers') {
        payload = {
          code: sCode.trim(),
          name: sName.trim(),
          category: sCategory,
          gstin: sGstin.trim().toUpperCase(),
          pan: sPan.trim().toUpperCase(),
          tdsSection: sTds,
          paymentTerms: sTerms,
          state: sState.trim(),
          city: sCity.trim(),
          address: sAddress.trim(),
          contactPerson: sContact.trim(),
          email: sEmail.trim(),
          phone: sPhone.trim(),
          bankDetails: sBank.trim(),
          status,
        };
      } else if (modal.kind === 'warehouses') {
        payload = {
          code: wCode.trim(),
          name: wName.trim(),
          branchName: wBranchName.trim(),
          warehouseType: wType,
          costingMethod: wCosting,
          capacity: Number(wCapacity) || 0,
          capacityUnit: wCapUnit.trim() || 'Sq.Ft',
          binHierarchy: wBins.trim(),
          managerName: wManager.trim(),
          status,
        };
      } else if (modal.kind === 'workCentres') {
        payload = {
          code: wcCode.trim(),
          name: wcName.trim(),
          plant: wcPlant.trim(),
          capacityPerHour: Number(wcCapHr) || 0,
          efficiencyPct: Number(wcEff) || 0,
          labourRate: Math.round(toBaseCurrency(Number(wcLabour) || 0, currency) * 100) / 100,
          machineRate: Math.round(toBaseCurrency(Number(wcMachine) || 0, currency) * 100) / 100,
          overheadRate: Math.round(toBaseCurrency(Number(wcOverhead) || 0, currency) * 100) / 100,
          shiftHours: Number(wcShift) || 8,
          status,
        };
      } else if (modal.kind === 'boms') {
        const cleanedComponents = bomComponents
          .filter((c) => c.itemName.trim() || c.itemCode.trim())
          .map((c) => ({
            ...c,
            itemCode: c.itemCode.trim(),
            itemName: c.itemName.trim() || c.itemCode.trim(),
            quantity: Math.max(0.0001, Number(c.quantity) || 1),
            uom: c.uom.trim() || 'Nos',
            scrapPct: Math.min(100, Math.max(0, Number(c.scrapPct) || 0)),
          }));
        payload = {
          bomCode: bomCode.trim(),
          finishedItemCode: bomItemCode.trim(),
          finishedItemName: bomItemName.trim(),
          version: bomVersion.trim() || 'v1.0',
          baseQuantity: Math.max(1, Number(bomBaseQty) || 1),
          yieldPct: Math.min(100, Math.max(1, Number(bomYield) || 100)),
          effectiveFrom: bomEffective,
          approvalStatus: bomApproval,
          components: cleanedComponents,
          notes: bomNotes.trim(),
          status,
        };
      } else if (modal.kind === 'accounts') {
        payload = {
          ledgerCode: aCode.trim(),
          accountName: aName.trim(),
          accountGroup: aGroup,
          reportingSection: aSection,
          subType: aSubType.trim(),
          taxClassification: aTaxClass,
          openingBalance: Math.round(toBaseCurrency(Number(aOpening) || 0, currency) * 100) / 100,
          balanceType: aBalType,
          status,
        };
      } else if (modal.kind === 'slaPolicies') {
        payload = {
          code: slaCode.trim(),
          name: slaName.trim(),
          priorityScope: slaPriority,
          firstResponseHours: Math.max(0.5, Number(slaResponse) || 1),
          resolutionHours: Math.max(1, Number(slaResolution) || 4),
          allottedAmcHours: Math.max(0, Number(slaAmc) || 0),
          escalationOwner: slaEscalation.trim(),
          coverageWindow: slaWindow,
          status,
        };
      }

      await onSave(modal.kind, payload, modal.editing?.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save master record.');
    } finally {
      setSubmitting(false);
    }
  };

  const updateBomComponent = (idx: number, patch: Partial<BomComponent>) => {
    setBomComponents((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const handleAccountGroupChange = (nextGroup: AccountGroup) => {
    setAGroup(nextGroup);
    if (nextGroup === 'Assets' || nextGroup === 'Liabilities' || nextGroup === 'Equity') {
      setASection('Balance Sheet');
      setABalType(nextGroup === 'Assets' ? 'Dr' : 'Cr');
    } else {
      setASection('Profit & Loss');
      setABalType(nextGroup === 'Revenue' ? 'Cr' : 'Dr');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-[24px] border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">{title}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Changes are immediately synced to PostgreSQL and logged to the Audit Trail.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700" role="alert">
              {error}
            </div>
          )}

          {/* 1. COMPANY & BRANCH */}
          {modal.kind === 'branches' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Branch Code *</label>
                  <input required value={bCode} onChange={(e) => setBCode(e.target.value)} placeholder="BR-HO-01" className={`${INPUT_CLASS} font-mono`} />
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>Legal Entity Name *</label>
                  <input required value={bLegalName} onChange={(e) => setBLegalName(e.target.value)} placeholder="Coreenact Industrial Systems Pvt. Ltd." className={INPUT_CLASS} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Branch / Plant Name *</label>
                  <input required value={bBranchName} onChange={(e) => setBBranchName(e.target.value)} placeholder="Bengaluru Head Office" className={INPUT_CLASS} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Base Currency & Fiscal Start</label>
                  <div className="grid grid-cols-2 gap-2">
                    <select value={bCurrency} onChange={(e) => setBCurrency(e.target.value as CurrencyCode)} className={INPUT_CLASS}>
                      {SUPPORTED_CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} ({c.symbol})
                        </option>
                      ))}
                    </select>
                    <select value={bFiscalStart} onChange={(e) => setBFiscalStart(e.target.value)} className={INPUT_CLASS}>
                      <option value="April">FY Apr–Mar</option>
                      <option value="January">FY Jan–Dec</option>
                      <option value="July">FY Jul–Jun</option>
                      <option value="October">FY Oct–Sep</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>GSTIN / Tax Registration</label>
                  <input value={bGstin} onChange={(e) => setBGstin(e.target.value)} placeholder="29AABCC1234F1Z5" className={`${INPUT_CLASS} font-mono uppercase`} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>PAN / Entity Tax ID</label>
                  <input value={bPan} onChange={(e) => setBPan(e.target.value)} placeholder="AABCC1234F" className={`${INPUT_CLASS} font-mono uppercase`} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>State (Place of Supply)</label>
                  <input value={bState} onChange={(e) => setBState(e.target.value)} placeholder="Karnataka" className={INPUT_CLASS} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>City</label>
                  <input value={bCity} onChange={(e) => setBCity(e.target.value)} placeholder="Bengaluru" className={INPUT_CLASS} />
                </div>
              </div>
              <div>
                <label className={LABEL_CLASS}>Registered Address</label>
                <input value={bAddress} onChange={(e) => setBAddress(e.target.value)} placeholder="Plot 42, Peenya Industrial Estate Phase II" className={INPUT_CLASS} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Phone</label>
                  <input value={bPhone} onChange={(e) => setBPhone(e.target.value)} placeholder="+91 80 4120 8800" className={INPUT_CLASS} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Official Email</label>
                  <input type="email" value={bEmail} onChange={(e) => setBEmail(e.target.value)} placeholder="hq@company.com" className={INPUT_CLASS} />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={bIsHo}
                  onChange={(e) => setBIsHo(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                Designate as Primary Head Office
              </label>
            </>
          )}

          {/* 2. DEPARTMENT */}
          {modal.kind === 'departments' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Department Code *</label>
                  <input required value={dCode} onChange={(e) => setDCode(e.target.value)} placeholder="DEPT-PROC" className={`${INPUT_CLASS} font-mono`} />
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>Department Name *</label>
                  <input required value={dName} onChange={(e) => setDName(e.target.value)} placeholder="Procurement & Vendor Operations" className={INPUT_CLASS} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Linked Branch / Plant</label>
                  <input list="branch-options" value={dBranchName} onChange={(e) => setDBranchName(e.target.value)} placeholder="Bengaluru Head Office" className={INPUT_CLASS} />
                  <datalist id="branch-options">
                    {branches.map((b) => (
                      <option key={b.id} value={b.branchName} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Cost Center Code</label>
                  <input value={dCostCenter} onChange={(e) => setDCostCenter(e.target.value)} placeholder="CC-204" className={`${INPUT_CLASS} font-mono`} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Department Head</label>
                  <input value={dHead} onChange={(e) => setDHead(e.target.value)} placeholder="Ananya Deshmukh" className={INPUT_CLASS} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>PR / Voucher Approval Limit ({currency})</label>
                  <input type="number" min="0" step="100" value={dLimit} onChange={(e) => setDLimit(e.target.value)} className={`${INPUT_CLASS} font-mono`} />
                </div>
              </div>
              <div>
                <label className={LABEL_CLASS}>Reporting & Functional Context</label>
                <input value={dReporting} onChange={(e) => setDReporting(e.target.value)} placeholder="Owns purchase requisitions, RFQs, and supplier qualification" className={INPUT_CLASS} />
              </div>
            </>
          )}

          {/* 3. SUPPLIER / VENDOR */}
          {modal.kind === 'suppliers' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Vendor Code *</label>
                  <input required value={sCode} onChange={(e) => setSCode(e.target.value)} placeholder="SUP-104" className={`${INPUT_CLASS} font-mono`} />
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>Supplier / Vendor Name *</label>
                  <input required value={sName} onChange={(e) => setSName(e.target.value)} placeholder="Bharat Precision Alloys Ltd." className={INPUT_CLASS} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Category</label>
                  <select value={sCategory} onChange={(e) => setSCategory(e.target.value as SupplierCategory)} className={INPUT_CLASS}>
                    {SUPPLIER_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS}>TDS Section</label>
                  <select value={sTds} onChange={(e) => setSTds(e.target.value)} className={INPUT_CLASS}>
                    {TDS_SECTIONS.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Payment Terms</label>
                  <select value={sTerms} onChange={(e) => setSTerms(e.target.value as BillingTerms)} className={INPUT_CLASS}>
                    {BILLING_TERMS.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>GSTIN</label>
                  <input value={sGstin} onChange={(e) => setSGstin(e.target.value)} placeholder="27AABCB9021D1Z8" className={`${INPUT_CLASS} font-mono uppercase`} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>PAN</label>
                  <input value={sPan} onChange={(e) => setSPan(e.target.value)} placeholder="AABCB9021D" className={`${INPUT_CLASS} font-mono uppercase`} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Primary Contact</label>
                  <input value={sContact} onChange={(e) => setSContact(e.target.value)} placeholder="Rajesh Kulkarni" className={INPUT_CLASS} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Email</label>
                  <input type="email" value={sEmail} onChange={(e) => setSEmail(e.target.value)} placeholder="sales@supplier.com" className={INPUT_CLASS} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Phone</label>
                  <input value={sPhone} onChange={(e) => setSPhone(e.target.value)} placeholder="+91 98200 11223" className={INPUT_CLASS} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>State</label>
                  <input value={sState} onChange={(e) => setSState(e.target.value)} placeholder="Maharashtra" className={INPUT_CLASS} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>City</label>
                  <input value={sCity} onChange={(e) => setSCity(e.target.value)} placeholder="Pune" className={INPUT_CLASS} />
                </div>
              </div>
              <div>
                <label className={LABEL_CLASS}>Address</label>
                <input value={sAddress} onChange={(e) => setSAddress(e.target.value)} placeholder="MIDC Chakan Industrial Area, Phase 2" className={INPUT_CLASS} />
              </div>
              <div>
                <label className={LABEL_CLASS}>Bank & Settlement Details</label>
                <input value={sBank} onChange={(e) => setSBank(e.target.value)} placeholder="HDFC Bank · IFSC HDFC0000421 · A/C ****8921" className={INPUT_CLASS} />
              </div>
            </>
          )}

          {/* 4. WAREHOUSE & LOCATION */}
          {modal.kind === 'warehouses' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Warehouse Code *</label>
                  <input required value={wCode} onChange={(e) => setWCode(e.target.value)} placeholder="WH-RM-01" className={`${INPUT_CLASS} font-mono`} />
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>Warehouse Name *</label>
                  <input required value={wName} onChange={(e) => setWName(e.target.value)} placeholder="Central Raw Material Store" className={INPUT_CLASS} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Branch / Plant</label>
                  <input list="wh-branch-options" value={wBranchName} onChange={(e) => setWBranchName(e.target.value)} placeholder="Bengaluru Head Office" className={INPUT_CLASS} />
                  <datalist id="wh-branch-options">
                    {branches.map((b) => (
                      <option key={b.id} value={b.branchName} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Warehouse Type</label>
                  <select value={wType} onChange={(e) => setWType(e.target.value as WarehouseType)} className={INPUT_CLASS}>
                    {WAREHOUSE_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Inventory Costing</label>
                  <select value={wCosting} onChange={(e) => setWCosting(e.target.value as CostingMethod)} className={INPUT_CLASS}>
                    {COSTING_METHODS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Capacity</label>
                  <input type="number" min="0" value={wCapacity} onChange={(e) => setWCapacity(e.target.value)} className={`${INPUT_CLASS} font-mono`} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Capacity Unit</label>
                  <input value={wCapUnit} onChange={(e) => setWCapUnit(e.target.value)} placeholder="Sq.Ft / Pallets" className={INPUT_CLASS} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Store Manager</label>
                  <input value={wManager} onChange={(e) => setWManager(e.target.value)} placeholder="Suresh Nair" className={INPUT_CLASS} />
                </div>
              </div>
              <div>
                <label className={LABEL_CLASS}>Zone / Aisle / Rack / Bin Hierarchy</label>
                <input value={wBins} onChange={(e) => setWBins(e.target.value)} placeholder="Zone A (Receiving) > Aisle 1–4 > Racks R01–R12 > Bins B01–B48" className={INPUT_CLASS} />
              </div>
            </>
          )}

          {/* 5. WORK CENTRE */}
          {modal.kind === 'workCentres' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Work Centre Code *</label>
                  <input required value={wcCode} onChange={(e) => setWcCode(e.target.value)} placeholder="WC-CNC-01" className={`${INPUT_CLASS} font-mono`} />
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>Work Centre Name *</label>
                  <input required value={wcName} onChange={(e) => setWcName(e.target.value)} placeholder="5-Axis CNC Machining Line" className={INPUT_CLASS} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Plant / Facility</label>
                  <input list="wc-branch-options" value={wcPlant} onChange={(e) => setWcPlant(e.target.value)} placeholder="Pune Manufacturing Plant" className={INPUT_CLASS} />
                  <datalist id="wc-branch-options">
                    {branches.map((b) => (
                      <option key={b.id} value={b.branchName} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Capacity (Units / Hr)</label>
                  <input type="number" min="0" step="0.5" value={wcCapHr} onChange={(e) => setWcCapHr(e.target.value)} className={`${INPUT_CLASS} font-mono`} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Efficiency (%)</label>
                  <input type="number" min="1" max="150" value={wcEff} onChange={(e) => setWcEff(e.target.value)} className={`${INPUT_CLASS} font-mono`} />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Labour / Hr</label>
                  <input type="number" min="0" step="10" value={wcLabour} onChange={(e) => setWcLabour(e.target.value)} className={`${INPUT_CLASS} font-mono`} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Machine / Hr</label>
                  <input type="number" min="0" step="10" value={wcMachine} onChange={(e) => setWcMachine(e.target.value)} className={`${INPUT_CLASS} font-mono`} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Overhead / Hr</label>
                  <input type="number" min="0" step="10" value={wcOverhead} onChange={(e) => setWcOverhead(e.target.value)} className={`${INPUT_CLASS} font-mono`} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Shift Hours</label>
                  <input type="number" min="1" max="24" value={wcShift} onChange={(e) => setWcShift(e.target.value)} className={`${INPUT_CLASS} font-mono`} />
                </div>
              </div>
            </>
          )}

          {/* 6. BILL OF MATERIALS (BOM) */}
          {modal.kind === 'boms' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>BOM Code *</label>
                  <input required value={bomCode} onChange={(e) => setBomCode(e.target.value)} placeholder="BOM-FG-100" className={`${INPUT_CLASS} font-mono`} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Finished Item Code</label>
                  <input
                    list="product-sku-list"
                    value={bomItemCode}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBomItemCode(val);
                      const matched = products.find((p) => p.sku === val);
                      if (matched && !bomItemName) setBomItemName(matched.name);
                    }}
                    placeholder="FG-CTRL-900"
                    className={`${INPUT_CLASS} font-mono`}
                  />
                  <datalist id="product-sku-list">
                    {products.map((p) => (
                      <option key={p.id} value={p.sku}>{p.name}</option>
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Version</label>
                  <input value={bomVersion} onChange={(e) => setBomVersion(e.target.value)} placeholder="v1.0" className={`${INPUT_CLASS} font-mono`} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Finished Product Name *</label>
                  <input required value={bomItemName} onChange={(e) => setBomItemName(e.target.value)} placeholder="Industrial PLC Telemetry Unit" className={INPUT_CLASS} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Approval Status</label>
                  <select value={bomApproval} onChange={(e) => setBomApproval(e.target.value as BomApprovalStatus)} className={INPUT_CLASS}>
                    {BOM_APPROVAL_STATUSES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Base Output Qty</label>
                  <input type="number" min="1" value={bomBaseQty} onChange={(e) => setBomBaseQty(e.target.value)} className={`${INPUT_CLASS} font-mono`} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Expected Yield (%)</label>
                  <input type="number" min="1" max="100" value={bomYield} onChange={(e) => setBomYield(e.target.value)} className={`${INPUT_CLASS} font-mono`} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Effective From</label>
                  <input type="date" value={bomEffective} onChange={(e) => setBomEffective(e.target.value)} className={INPUT_CLASS} />
                </div>
              </div>

              {/* Dynamic BOM Component Rows */}
              <div className="pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-900">
                    Component Lines ({bomComponents.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setBomComponents((prev) => [...prev, makeEmptyBomComponent()])}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Component
                  </button>
                </div>
                <div className="space-y-2">
                  {bomComponents.map((comp, idx) => (
                    <div key={comp.id} className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded-xl border border-slate-200/80">
                      <input
                        value={comp.itemCode}
                        onChange={(e) => updateBomComponent(idx, { itemCode: e.target.value })}
                        placeholder="SKU"
                        aria-label="Component SKU"
                        className="col-span-2 px-2 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                      <input
                        value={comp.itemName}
                        onChange={(e) => updateBomComponent(idx, { itemName: e.target.value })}
                        placeholder="Component Name"
                        aria-label="Component Name"
                        className="col-span-3 px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                      <input
                        type="number"
                        min="0.01"
                        step="0.1"
                        value={comp.quantity}
                        onChange={(e) => updateBomComponent(idx, { quantity: Number(e.target.value) })}
                        placeholder="Qty"
                        aria-label="Quantity"
                        className="col-span-2 px-2 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                      <input
                        value={comp.uom}
                        onChange={(e) => updateBomComponent(idx, { uom: e.target.value })}
                        placeholder="UOM"
                        aria-label="UOM"
                        className="col-span-1 px-1.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={comp.scrapPct}
                        onChange={(e) => updateBomComponent(idx, { scrapPct: Number(e.target.value) })}
                        placeholder="Scrap%"
                        title="Scrap %"
                        aria-label="Scrap percentage"
                        className="col-span-1 px-1.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                      <select
                        value={comp.issueMethod}
                        onChange={(e) => updateBomComponent(idx, { issueMethod: e.target.value as BomIssueMethod })}
                        aria-label="Issue method"
                        className="col-span-2 px-1.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                      >
                        {BOM_ISSUE_METHODS.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setBomComponents((prev) =>
                            prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
                          )
                        }
                        disabled={bomComponents.length === 1}
                        aria-label="Remove component"
                        className="col-span-1 p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30 cursor-pointer flex justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>Engineering / Routing Notes</label>
                <textarea rows={2} value={bomNotes} onChange={(e) => setBomNotes(e.target.value)} placeholder="Revision notes or assembly sequence..." className={INPUT_CLASS} />
              </div>
            </>
          )}

          {/* 7. CHART OF ACCOUNTS */}
          {modal.kind === 'accounts' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Ledger Code *</label>
                  <input required value={aCode} onChange={(e) => setACode(e.target.value)} placeholder="1100-AR" className={`${INPUT_CLASS} font-mono`} />
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>Account / Ledger Name *</label>
                  <input required value={aName} onChange={(e) => setAName(e.target.value)} placeholder="Accounts Receivable — Domestic" className={INPUT_CLASS} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Account Group</label>
                  <select value={aGroup} onChange={(e) => handleAccountGroupChange(e.target.value as AccountGroup)} className={INPUT_CLASS}>
                    {ACCOUNT_GROUPS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Reporting Section</label>
                  <select value={aSection} onChange={(e) => setASection(e.target.value as ReportingSection)} className={INPUT_CLASS}>
                    {REPORTING_SECTIONS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Sub-Type / Control Category</label>
                  <input value={aSubType} onChange={(e) => setASubType(e.target.value)} placeholder="Current Asset / Bank / Tax Control" className={INPUT_CLASS} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Tax Classification (GST / TDS / TCS)</label>
                  <select value={aTaxClass} onChange={(e) => setATaxClass(e.target.value as TaxClassification)} className={INPUT_CLASS}>
                    {TAX_CLASSIFICATIONS.map((tc) => (
                      <option key={tc} value={tc}>{tc}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Opening Balance ({currency})</label>
                  <input type="number" step="0.01" value={aOpening} onChange={(e) => setAOpening(e.target.value)} className={`${INPUT_CLASS} font-mono`} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Normal Balance Side</label>
                  <select value={aBalType} onChange={(e) => setABalType(e.target.value as BalanceType)} className={INPUT_CLASS}>
                    <option value="Dr">Debit (Dr)</option>
                    <option value="Cr">Credit (Cr)</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {/* 8. SLA & AMC POLICIES */}
          {modal.kind === 'slaPolicies' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Policy Code *</label>
                  <input required value={slaCode} onChange={(e) => setSlaCode(e.target.value)} placeholder="SLA-ENT-P1" className={`${INPUT_CLASS} font-mono`} />
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>Policy / AMC Plan Name *</label>
                  <input required value={slaName} onChange={(e) => setSlaName(e.target.value)} placeholder="Enterprise Platinum Critical SLA" className={INPUT_CLASS} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Priority Scope</label>
                  <select value={slaPriority} onChange={(e) => setSlaPriority(e.target.value as TicketPriority | 'all')} className={INPUT_CLASS}>
                    <option value="all">All Priorities</option>
                    {TICKET_PRIORITIES.map((p) => (
                      <option key={p} value={p} className="capitalize">{p.toUpperCase()}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Coverage Window</label>
                  <select value={slaWindow} onChange={(e) => setSlaWindow(e.target.value as SlaCoverageWindow)} className={INPUT_CLASS}>
                    {SLA_COVERAGE_WINDOWS.map((w) => (
                      <option key={w} value={w}>{w}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>First Response (Hrs)</label>
                  <input type="number" min="0.5" step="0.5" value={slaResponse} onChange={(e) => setSlaResponse(e.target.value)} className={`${INPUT_CLASS} font-mono`} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Target Resolution (Hrs)</label>
                  <input type="number" min="1" step="1" value={slaResolution} onChange={(e) => setSlaResolution(e.target.value)} className={`${INPUT_CLASS} font-mono`} />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Allotted AMC Hours</label>
                  <input type="number" min="0" step="1" value={slaAmc} onChange={(e) => setSlaAmc(e.target.value)} className={`${INPUT_CLASS} font-mono`} />
                </div>
              </div>
              <div>
                <label className={LABEL_CLASS}>Escalation Owner</label>
                <input value={slaEscalation} onChange={(e) => setSlaEscalation(e.target.value)} placeholder="VP Customer Success / Support Manager" className={INPUT_CLASS} />
              </div>
            </>
          )}

          {/* Shared Master Lifecycle Status */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">Master Lifecycle Status</span>
            <div className="inline-flex rounded-xl border border-slate-200 p-0.5 bg-slate-50">
              {(['Active', 'Inactive'] as MasterStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatus(st)}
                  className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    status === st ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-xl cursor-pointer"
            >
              {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Record'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
