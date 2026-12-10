import { useMemo, useState } from 'react';
import { LayoutGrid, List, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  PRODUCT_CATEGORIES,
  formatCurrency,
  type CurrencyCode,
  type Product,
  type ProductCategory,
} from '../types/crm';

interface ProductsViewProps {
  products: Product[];
  currency: CurrencyCode;
  loading: boolean;
  searchQuery: string;
  onNewProduct: () => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => Promise<void>;
}

export function ProductsView({
  products,
  currency,
  loading,
  searchQuery,
  onNewProduct,
  onEditProduct,
  onDeleteProduct,
}: ProductsViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (statusFilter === 'active' && !p.active) return false;
      if (statusFilter === 'inactive' && p.active) return false;
      if (!q) return true;
      return (
        p.sku.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, categoryFilter, statusFilter]);

  const kpis = useMemo(() => {
    const activeCount = products.filter((p) => p.active).length;
    const recurringCount = products.filter((p) => p.billingCycle !== 'One-Time').length;
    const priced = products.filter((p) => p.unitPrice > 0);
    const avgMargin =
      priced.length > 0
        ? Math.round(
            priced.reduce((sum, p) => sum + ((p.unitPrice - p.unitCost) / p.unitPrice) * 100, 0) / priced.length
          )
        : 0;
    const avgListPrice =
      priced.length > 0 ? priced.reduce((sum, p) => sum + p.unitPrice, 0) / priced.length : 0;
    return { activeCount, recurringCount, avgMargin, avgListPrice };
  }, [products]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-lg p-5 h-24 animate-pulse" />
          ))}
        </div>
        <div className="bg-white border border-slate-200 rounded-lg h-72 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Bento KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-slate-900 text-white rounded-[20px] p-5">
          <p className="text-xs font-medium text-slate-300">Active Pricebook SKUs</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-white mt-1.5">
            {kpis.activeCount}
          </p>
          <p className="text-xs text-slate-400 mt-1.5 font-mono tabular-nums">
            {products.length} total catalog items
          </p>
        </div>

        <div className="bg-white border border-slate-200/85 rounded-[20px] p-5">
          <p className="text-xs font-medium text-slate-500">Average Gross Margin</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-emerald-700 mt-1.5">
            {kpis.avgMargin}%
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            Computed from unit price vs. COGS
          </p>
        </div>

        <div className="bg-white border border-slate-200/85 rounded-[20px] p-5">
          <p className="text-xs font-medium text-slate-500">Recurring Offerings</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1.5">
            {kpis.recurringCount}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {products.length - kpis.recurringCount} one-time & goods items
          </p>
        </div>

        <div className="bg-white border border-slate-200/85 rounded-[20px] p-5">
          <p className="text-xs font-medium text-slate-500">Average List Price</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1.5">
            {formatCurrency(kpis.avgListPrice, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            Available in Quotes & BOMs
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200/85 rounded-[20px] px-5 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg overflow-x-auto">
          {(['All', ...PRODUCT_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                categoryFilter === cat
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <select
            aria-label="Filter products by availability"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
            className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:border-blue-600"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Archived Only</option>
          </select>

          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'cards' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Cards
            </button>
          </div>
        </div>
      </div>

      {products.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg py-16 px-6 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            No products in your pricebook
          </h3>
          <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
            Define subscription tiers, add-on modules, and implementation packages with unit pricing, COGS, and billing cycles.
          </p>
          <button
            type="button"
            onClick={onNewProduct}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add First Product
          </button>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg py-12 px-6 text-center text-sm text-slate-500">
          No products match your filter criteria.
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white border border-slate-200/85 rounded-[20px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-5">SKU & Offering</th>
                  <th className="py-2.5 px-4">Type · HSN/SAC · UOM</th>
                  <th className="py-2.5 px-4 text-right">Unit Price</th>
                  <th className="py-2.5 px-4 text-right">Unit Cost</th>
                  <th className="py-2.5 px-4 text-right">Margin</th>
                  <th className="py-2.5 px-4">Tax & Status</th>
                  <th className="py-2.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredProducts.map((product) => {
                  const marginPct =
                    product.unitPrice > 0
                      ? Math.round(((product.unitPrice - product.unitCost) / product.unitPrice) * 100)
                      : 0;
                  return (
                    <tr key={product.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-blue-700">
                            {product.sku}
                          </span>
                          <span className="font-medium text-slate-900">{product.name}</span>
                        </div>
                        {product.description && (
                          <p className="text-xs text-slate-500 mt-0.5 line-clamp-1 max-w-md">
                            {product.description}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        <div>
                          {product.itemType} · {product.category}
                        </div>
                        <div className="text-slate-500 font-mono text-[11px]">
                          {product.hsnSac ? `HSN ${product.hsnSac}` : 'No HSN'} · {product.uom} · {product.billingCycle}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {formatCurrency(product.unitPrice, currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                        {formatCurrency(product.unitCost, currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-medium text-emerald-700 whitespace-nowrap">
                        {marginPct}%
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span className={product.active ? 'text-emerald-700 font-medium' : 'text-slate-400'}>
                          {product.active ? 'Active' : 'Archived'}
                        </span>
                        <span className="text-slate-400">
                          {' '}· {product.taxable ? `${product.taxRate}% GST` : 'Exempt'}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEditProduct(product)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          {confirmDeleteId === product.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteProduct(product.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-xs text-slate-600 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(product.id)}
                              aria-label={`Delete ${product.name}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredProducts.map((product) => {
            const marginPct =
              product.unitPrice > 0
                ? Math.round(((product.unitPrice - product.unitCost) / product.unitPrice) * 100)
                : 0;
            return (
              <article
                key={product.id}
                className="bg-white border border-slate-200/85 rounded-[20px] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">
                        <span className="font-mono font-semibold text-blue-700">{product.sku}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{product.category}</span>
                      </p>
                      <h3 className="font-display text-sm font-semibold text-slate-900 mt-1">
                        {product.name}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onEditProduct(product)}
                      aria-label={`Edit ${product.name}`}
                      className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-md cursor-pointer shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {product.description && (
                    <p className="text-xs text-slate-600 mt-2 leading-relaxed line-clamp-2">
                      {product.description}
                    </p>
                  )}

                  <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <p className="text-slate-400 text-[11px]">Unit Price</p>
                      <p className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                        {formatCurrency(product.unitPrice, currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400 text-[11px]">COGS</p>
                      <p className="font-mono tabular-nums text-slate-600 mt-0.5">
                        {formatCurrency(product.unitCost, currency)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-slate-400 text-[11px]">Gross Margin</p>
                      <p className="font-mono tabular-nums font-semibold text-emerald-700 mt-0.5">
                        {marginPct}%
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {product.billingCycle} · {product.unitLabel}
                  </span>
                  <span className={product.active ? 'text-emerald-700 font-medium' : 'text-slate-400'}>
                    {product.active ? 'Active' : 'Archived'}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
