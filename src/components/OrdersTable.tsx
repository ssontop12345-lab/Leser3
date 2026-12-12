import { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  GOVERNORATES,
  ORDER_SOURCES,
  ORDER_STATUS_META,
  ORDER_STATUSES,
} from '../data/seed';
import { useApp } from '../context/AppContext';
import type { Order, OrderStatus } from '../types';
import {
  formatArabicDate,
  formatCurrency,
  normalizeIraqiPhone,
} from '../utils/calculations';
import {
  cn,
  EmptyState,
  FilterTabs,
  Icon,
  SearchInput,
  Select,
  SourceBadge,
  StatusBadge,
} from './ui/Primitives';

export function OrdersTable({
  rows,
  partnerNamesById,
  duplicatePhones,
  showPartner = false,
  showEditor = false,
  onRowClick,
  emptyText = 'ماكو طلبات مطابقة حالياً.',
  filterable = true,
}: {
  rows: Order[];
  partnerNamesById?: Map<string, string>;
  duplicatePhones?: Map<string, number>;
  showPartner?: boolean;
  showEditor?: boolean;
  onRowClick?: (order: Order) => void;
  emptyText?: string;
  filterable?: boolean;
}) {
  const { publicSettings, partnerSettings, updateOrderStatus } = useApp();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [govFilter, setGovFilter] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const cleanQ = query.trim().toLowerCase();
    const digits = normalizeIraqiPhone(query);
    return rows.filter((order) => {
      if (filterable && statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (filterable && govFilter && order.gov !== govFilter) return false;
      if (!cleanQ && !digits) return true;
      const hay = `${order.customerName} ${order.orderCode} ${order.customerPhone} ${order.sourceLabel} ${order.sourceCode}`.toLowerCase();
      if (cleanQ && hay.includes(cleanQ)) return true;
      return digits.length >= 4 && normalizeIraqiPhone(order.customerPhone).includes(digits);
    });
  }, [rows, query, statusFilter, govFilter, filterable]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: rows.length };
    ORDER_STATUSES.forEach((st) => {
      map[st] = rows.filter((o) => o.status === st).length;
    });
    return map;
  }, [rows]);

  const getPartnerName = (partnerId?: string | null) => {
    if (!partnerId) return 'الموقع المباشر';
    return partnerNamesById?.get(partnerId) ?? 'شريكة مبيعات';
  };

  const getCommissionDisplay = (order: Order) => {
    if (!order.partnerId) return { text: '—', hint: 'طلب مباشر', cls: 'text-mist' };
    if (order.status === 'delivered') {
      const amount = order.commissionSettled
        ? order.settledPersonalAmount
        : partnerSettings.commissionPersonal;
      return {
        text: formatCurrency(amount, publicSettings.currency),
        hint: 'مستحقة',
        cls: 'text-[#1f6b45]',
      };
    }
    if (order.status === 'cancelled' || order.status === 'returned') {
      return { text: '—', hint: 'ماكو عمولة', cls: 'text-mist/70' };
    }
    return {
      text: formatCurrency(partnerSettings.commissionPersonal, publicSettings.currency),
      hint: 'معلّقة',
      cls: 'text-[#8a6616]',
    };
  };

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingId(orderId);
    try {
      await updateOrderStatus(orderId, nextStatus);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-3">
      {filterable && (
        <>
          <div className="flex flex-col gap-2 sm:flex-row">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="ابحثي بالاسم / الموبايل / رقم الطلب / الكود"
            />
            <Select
              value={govFilter}
              onChange={(e) => setGovFilter(e.target.value)}
              className="sm:w-44"
            >
              <option value="">كل المحافظات</option>
              {GOVERNORATES.map((gov) => (
                <option key={gov} value={gov}>
                  {gov}
                </option>
              ))}
            </Select>
          </div>
          <FilterTabs
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'الكل', count: counts.all },
              ...ORDER_STATUSES.map((st) => ({
                value: st,
                label: ORDER_STATUS_META[st].label,
                count: counts[st],
              })),
            ]}
          />
        </>
      )}

      {filtered.length === 0 ? (
        <EmptyState text={emptyText} icon="receipt" />
      ) : (
        <>
          <ul className="space-y-2 lg:hidden">
            {filtered.map((order) => {
              const comm = getCommissionDisplay(order);
              const dupeCount = duplicatePhones?.get(normalizeIraqiPhone(order.customerPhone)) ?? 0;

              return (
                <li key={order.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onRowClick?.(order)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onRowClick?.(order);
                      }
                    }}
                    className="w-full min-w-0 cursor-pointer rounded-xl border border-sand bg-white/80 p-3 text-right transition active:scale-[0.99]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-1.5 break-words text-[0.86rem] font-semibold text-plum">
                          {order.customerName}
                          {(order.isManualOrder || order.sourceType === 'manual_partner') && (
                            <span className="chip bg-lilac-soft px-2 py-0.5 text-[0.65rem] font-semibold text-orchid-deep ring-1 ring-lilac/70">
                              طلب يدوي
                            </span>
                          )}
                          {dupeCount > 1 && (
                            <span className="chip bg-[#fef3c7] px-2 py-0.5 text-[0.65rem] text-[#92400e]">
                              <AlertTriangle className="size-3" />
                              مكرر ({dupeCount})
                            </span>
                          )}
                        </p>
                        <p className="mark mt-0.5 break-words text-[0.7rem] text-mist">
                          {order.orderCode} · {formatArabicDate(order.createdAt)}
                        </p>
                      </div>
                      <StatusBadge status={order.status} />
                    </div>

                    <div className="mt-2 grid min-w-0 grid-cols-2 gap-2 text-[0.74rem]">
                      <span className="flex min-w-0 items-center gap-1 text-mist">
                        <Icon name="pin" className="size-3.5 shrink-0 text-orchid" />
                        <span className="truncate">
                          {order.gov} — {order.area}
                        </span>
                      </span>
                      <span className="ltr-inline min-w-0 truncate text-left text-mist tabular-nums">
                        {order.customerPhone}
                      </span>
                      <span className="font-semibold text-plum tabular-nums">
                        {formatCurrency(order.totalAmount, publicSettings.currency)}
                      </span>
                      <span className={cn('font-semibold tabular-nums', comm.cls)}>
                        {comm.hint}: {comm.text}
                      </span>
                      {showPartner && (
                        <span className="col-span-2 break-words text-mist">
                          الشريكة: <b className="text-plum">{getPartnerName(order.partnerId)}</b>
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-sand pt-2">
                      <SourceBadge type={order.sourceType} code={order.sourceCode} />
                      {showEditor ? (
                        <div className="w-full min-w-0 sm:w-44" onClick={(e) => e.stopPropagation()}>
                          <Select
                            value={order.status}
                            disabled={updatingId === order.id}
                            aria-label={`حالة طلب ${order.customerName}`}
                            onChange={(e) =>
                              void handleStatusChange(order.id, e.target.value as OrderStatus)
                            }
                            className="w-full !py-1.5 !text-[0.74rem]"
                          >
                            {ORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {ORDER_STATUS_META[st].label}
                              </option>
                            ))}
                          </Select>
                        </div>
                      ) : (
                        <span className="text-[0.7rem] text-mist">
                          {ORDER_SOURCES[order.sourceType]?.label ?? 'الموقع'}
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="no-bar hidden overflow-x-auto lg:block">
            <table className="w-full min-w-[980px] text-right">
              <thead>
                <tr className="border-b border-sand text-[0.72rem] text-mist">
                  {(showPartner
                    ? [
                        'رقم الطلب',
                        'الزبونة',
                        'الهاتف',
                        'الشريكة',
                        'المحافظة',
                        'التاريخ',
                        'الكمية',
                        'الإجمالي',
                        'العمولة',
                        'الحالة',
                        'المصدر',
                      ]
                    : [
                        'رقم الطلب',
                        'الزبونة',
                        'الهاتف',
                        'المحافظة',
                        'التاريخ',
                        'الكمية',
                        'الإجمالي',
                        'العمولة',
                        'الحالة',
                        'المصدر',
                      ]
                  ).map((col) => (
                    <th key={col} className="px-2 py-2.5 font-semibold">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-sand/70">
                {filtered.map((order) => {
                  const comm = getCommissionDisplay(order);
                  const dupeCount =
                    duplicatePhones?.get(normalizeIraqiPhone(order.customerPhone)) ?? 0;

                  return (
                    <tr
                      key={order.id}
                      onClick={() => onRowClick?.(order)}
                      className={cn(
                        'text-[0.78rem] transition',
                        onRowClick && 'cursor-pointer hover:bg-lilac-soft/40',
                      )}
                    >
                      <td className="mark px-2 py-3 text-[0.74rem] text-orchid-deep">
                        {order.orderCode}
                      </td>
                      <td className="px-2 py-3 font-semibold text-plum">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{order.customerName}</span>
                          {(order.isManualOrder || order.sourceType === 'manual_partner') && (
                            <span className="chip bg-lilac-soft px-1.5 py-0.5 text-[0.64rem] font-semibold text-orchid-deep ring-1 ring-lilac/70">
                              طلب يدوي
                            </span>
                          )}
                          {dupeCount > 1 && (
                            <span
                              title="رقم متكرر في أكثر من طلب"
                              className="chip bg-[#fef3c7] px-1.5 py-0.5 text-[0.64rem] text-[#92400e]"
                            >
                              مكرر {dupeCount}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="ltr-inline px-2 py-3 text-right tabular-nums text-mist">
                        {order.customerPhone}
                      </td>
                      {showPartner && (
                        <td className="px-2 py-3 text-plum">{getPartnerName(order.partnerId)}</td>
                      )}
                      <td className="px-2 py-3 text-plum">{order.gov}</td>
                      <td className="px-2 py-3 text-mist">{formatArabicDate(order.createdAt)}</td>
                      <td className="px-2 py-3 text-mist tabular-nums">{order.qty}</td>
                      <td className="px-2 py-3 font-semibold text-plum tabular-nums">
                        {formatCurrency(order.totalAmount, publicSettings.currency)}
                      </td>
                      <td className={cn('px-2 py-3 font-semibold tabular-nums', comm.cls)}>
                        {comm.text}
                        <span className="block text-[0.64rem] font-normal">{comm.hint}</span>
                      </td>
                      <td className="px-2 py-3" onClick={(e) => showEditor && e.stopPropagation()}>
                        {showEditor ? (
                          <Select
                            value={order.status}
                            disabled={updatingId === order.id}
                            onChange={(e) =>
                              void handleStatusChange(order.id, e.target.value as OrderStatus)
                            }
                            className="!w-40 !py-1.5 !text-[0.74rem]"
                          >
                            {ORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {ORDER_STATUS_META[st].label}
                              </option>
                            ))}
                          </Select>
                        ) : (
                          <StatusBadge status={order.status} />
                        )}
                      </td>
                      <td className="px-2 py-3">
                        <SourceBadge type={order.sourceType} code={order.sourceCode} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <p className="text-[0.72rem] text-mist">
        العمولة ثابتة ({formatCurrency(partnerSettings.commissionPersonal)} للطلب الشخصي) وتنضاف
        للرصيد مرة وحدة فقط عند تحويل الطلب إلى «تم التسليم والتحصيل».
      </p>
    </div>
  );
}
