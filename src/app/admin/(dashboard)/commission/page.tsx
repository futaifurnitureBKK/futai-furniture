"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Wallet, Loader2, Users, Target, Percent, TrendingUp } from "lucide-react";
import {
  Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useLanguage } from "@/store/language";
import { SALESPEOPLE } from "@/lib/saved-quote-options";
import { DateRangePicker } from "@/components/admin/date-range-picker";
import { CHANNELS } from "@/lib/lead-options";
import { rateOf, DEFAULT_TIERS } from "@/lib/commission";
import type { Lead } from "@/types";

const NO_OWNER = "__none";
const ALL = "all";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}
function daysAgoStr(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}
interface PaymentEligibility {
  leadId: number;
  reason: string | null;
}

type RangeKey = "1D" | "5D" | "1M" | "5M" | "ALL";
const RANGES: { key: RangeKey; days: number | null }[] = [
  { key: "1D", days: 1 },
  { key: "5D", days: 5 },
  { key: "1M", days: 30 },
  { key: "5M", days: 150 },
  { key: "ALL", days: null },
];

function StatTile({
  icon: Icon, label, value,
}: { icon: React.ComponentType<{ size?: number; className?: string }>; label: string; value: string }) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-4 flex items-center gap-3">
      <div className="w-9 h-9 rounded-lg bg-[#FAF7F2] text-[#C8102E] flex items-center justify-center shrink-0">
        <Icon size={16} />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-[#9CA3AF] truncate">{label}</p>
        <p className="text-lg font-bold text-[#1A1A1A] truncate">{value}</p>
      </div>
    </div>
  );
}

export default function CommissionPage() {
  const { t } = useLanguage();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [range, setRange] = useState<RangeKey>("1M");
  const [customFrom, setCustomFrom] = useState<string | null>(null);
  const [customTo, setCustomTo] = useState<string | null>(null);
  const [ownerFilter, setOwnerFilter] = useState<string>(ALL);
  const [statusFilter, setStatusFilter] = useState<"all" | "complete" | "incomplete">(ALL);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLeadsLoading(true);
      const res = await fetch("/api/admin/leads");
      const data = await res.json();
      if (!cancelled && res.ok) setLeads(data.leads);
      setLeadsLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const rangeStart = useMemo(() => {
    const days = RANGES.find((r) => r.key === range)?.days;
    if (days != null) return daysAgoStr(days - 1);
    return leads.reduce((min, l) => (l.lead_date < min ? l.lead_date : min), todayStr());
  }, [range, leads]);

  const rangeEnd = useMemo(() => {
    if (range !== "ALL") return todayStr();
    return leads.reduce((max, l) => (l.lead_date > max ? l.lead_date : max), todayStr());
  }, [range, leads]);

  const hasCustomRange = !!(customFrom && customTo);
  const scopeFrom = hasCustomRange ? (customFrom as string) : rangeStart;
  const scopeTo = hasCustomRange ? (customTo as string) : rangeEnd;
  const scopeLabel = scopeFrom === scopeTo ? scopeFrom : `${scopeFrom} → ${scopeTo}`;

  const rangeLeads = useMemo(
    () => leads.filter((l) => l.lead_date >= scopeFrom && l.lead_date <= scopeTo),
    [leads, scopeFrom, scopeTo]
  );

  // The real "fully paid" signal, reused from the existing commission-claim
  // flow (/api/admin/commission/eligible — the same route the commission-
  // claim page uses to decide what can be batched) instead of reading
  // paid_pct directly. paid_pct is a manually-typed guess on the lead that
  // often stays blank even after a quote-linked order is paid in full —
  // nobody re-types the % by hand — which made owners who close deals
  // through quotes show zero sales/commission here despite having real
  // closed orders. This route checks the actual saved_quote_payments ledger
  // against the quote's real total when a quote is linked, falling back to
  // paid_pct only when there isn't one. "reason" comes back non-null for
  // any reason a batch wouldn't accept the order yet, so "ยังค้างชำระ"
  // (still owing) is the one reason that actually means "not fully paid" —
  // any other reason (e.g. already claimed in a past batch) still means the
  // money is in.
  //
  // Fetched once for every converted lead ever (no from/to — the route
  // skips date filtering when both are blank), same as the /api/admin/leads
  // call above, rather than re-fetched per date range: whether a given lead
  // is fully paid doesn't depend on which range you're viewing, so re-
  // fetching on every range click would just add network latency and a
  // chance of a brief flicker to the paid_pct fallback for leads the
  // previous range's response hadn't included yet.
  const [eligibility, setEligibility] = useState<PaymentEligibility[]>([]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/admin/commission/eligible");
      const data = await res.json();
      if (!cancelled && res.ok) setEligibility(data.orders ?? []);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const paidCompleteByLead = useMemo(
    () => new Map(eligibility.map((o) => [o.leadId, o.reason !== "ยังค้างชำระ"])),
    [eligibility]
  );

  // Falls back to the old paid_pct heuristic only before the eligibility
  // fetch above has resolved for the current range.
  const isComplete = useCallback(
    (l: Lead) => paidCompleteByLead.get(l.id) ?? (l.paid_pct ?? 0) >= 100,
    [paidCompleteByLead]
  );

  // Per-owner leads / closed / close-rate / realized sales / commission for
  // the active date range. Commission follows the same tiered-cumulative
  // math as the existing commission-claim page (/admin/AdminFutai/sales-
  // detail/commission, src/lib/commission.ts DEFAULT_TIERS): each owner's
  // own completed-sales total picks their rate, applied to that total.
  const ownerSummary = useMemo(() => {
    const legacy = [...new Set(leads.map((l) => l.owner).filter((o): o is string => !!o && !SALESPEOPLE.includes(o)))];
    const names = [...SALESPEOPLE, ...legacy, NO_OWNER];
    return names.map((name) => {
      const rows = rangeLeads.filter((l) => (name === NO_OWNER ? !l.owner : l.owner === name));
      const closed = rows.filter((l) => l.status === "converted");
      const completed = closed.filter(isComplete);
      const sales = completed.reduce((sum, l) => sum + (l.deal_value ?? 0), 0);
      const rate = rateOf(sales, DEFAULT_TIERS);
      const commission = Math.round(sales * rate * 100) / 100;
      return {
        name,
        leads: rows.length,
        closed: closed.length,
        closeRate: rows.length ? (closed.length / rows.length) * 100 : 0,
        sales,
        rate,
        commission,
      };
    });
  }, [rangeLeads, leads, isComplete]);

  const ownerOptions = useMemo(() => [...new Set(rangeLeads.map((l) => l.owner || NO_OWNER))], [rangeLeads]);

  // The owner filter (header controls) scopes the whole page — summary
  // table and stat tiles here, plus the order list below — not just the
  // detail table, so picking one salesperson shows only their numbers.
  const filteredOwnerSummary = useMemo(
    () => (ownerFilter === ALL ? ownerSummary : ownerSummary.filter((o) => o.name === ownerFilter)),
    [ownerSummary, ownerFilter]
  );

  const grandTotal = useMemo(
    () =>
      filteredOwnerSummary.reduce(
        (acc, o) => ({
          leads: acc.leads + o.leads,
          closed: acc.closed + o.closed,
          sales: acc.sales + o.sales,
          commission: acc.commission + o.commission,
        }),
        { leads: 0, closed: 0, sales: 0, commission: 0 }
      ),
    [filteredOwnerSummary]
  );
  const grandCloseRate = grandTotal.leads ? (grandTotal.closed / grandTotal.leads) * 100 : 0;

  // Every row here is a closed deal — complete or not, it shows up here so
  // nothing silently disappears; only the ฿ totals above and the footer
  // below restrict themselves to isComplete() rows.
  const orderRows = useMemo(() => {
    return rangeLeads
      .filter((l) => l.status === "converted")
      .filter((l) => ownerFilter === ALL || (l.owner || NO_OWNER) === ownerFilter)
      .filter((l) => {
        if (statusFilter === ALL) return true;
        return statusFilter === "complete" ? isComplete(l) : !isComplete(l);
      })
      .sort((a, b) => (a.lead_date < b.lead_date ? 1 : a.lead_date > b.lead_date ? -1 : 0));
  }, [rangeLeads, ownerFilter, statusFilter, isComplete]);

  const totalSales = orderRows.filter(isComplete).reduce((sum, l) => sum + (l.deal_value ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-[#C8102E] text-white flex items-center justify-center shrink-0">
            <Wallet size={20} />
          </span>
          <div>
            <h1 className="text-2xl font-bold text-[#1A1A1A]">{t("คอมมิชชั่น", "Commission", "提成")}</h1>
            <p className="text-sm text-[#6B6B6B] mt-0.5">
              {t(
                "ยอดขายและคอมมิชชั่นตามผู้ดูแล พร้อมรายการคำสั่งซื้อที่ปิดแล้ว",
                "Sales and commission by owner, with every closed order",
                "各负责人销售额与提成，附已成交订单明细"
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => {
                setRange(r.key);
                setCustomFrom(null);
                setCustomTo(null);
              }}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                !hasCustomRange && range === r.key ? "bg-[#1A1A1A] text-white" : "bg-[#F0EDE6] text-[#6B6B6B] hover:bg-[#E8E5E0]"
              }`}
            >
              {r.key}
            </button>
          ))}
          <DateRangePicker
            from={scopeFrom}
            to={scopeTo}
            onChange={(f, tt) => {
              setCustomFrom(f);
              setCustomTo(tt);
            }}
            onClear={() => {
              setCustomFrom(null);
              setCustomTo(null);
            }}
          />
          <Select value={ownerFilter} onValueChange={(v) => setOwnerFilter(v ?? ALL)}>
            <SelectTrigger className="w-40 h-8 text-xs">
              <SelectValue placeholder={t("พนักงานขายทั้งหมด", "All sales staff", "全部销售员")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("พนักงานขายทั้งหมด", "All sales staff", "全部销售员")}</SelectItem>
              {ownerOptions.map((o) => (
                <SelectItem key={o} value={o}>
                  {o === NO_OWNER ? t("ยังไม่ระบุ", "Not set", "未设置") : o}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <StatTile icon={TrendingUp} label={t("ยอดขายรวม ฿", "Total sales ฿", "累计销售额")} value={`฿${grandTotal.sales.toLocaleString("th-TH")}`} />
        <StatTile icon={Wallet} label={t("คอมมิชชั่นรวม ฿", "Total commission ฿", "累计提成")} value={`฿${grandTotal.commission.toLocaleString("th-TH")}`} />
        <StatTile icon={Users} label={t("ลีดรวม", "Total leads", "线索总数")} value={grandTotal.leads.toLocaleString("th-TH")} />
        <StatTile icon={Target} label={t("ปิดรวม", "Total closed", "成交总数")} value={grandTotal.closed.toLocaleString("th-TH")} />
        <StatTile icon={Percent} label={t("อัตราปิดรวม", "Close rate", "成交率")} value={`${grandCloseRate.toFixed(0)}%`} />
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-[#E8E5E0]">
          <p className="text-sm font-semibold text-[#1A1A1A]">
            {t("สรุปตามผู้ดูแล", "Summary by owner", "按负责人汇总")}
            {ownerFilter !== ALL && (
              <span className="ml-1 font-normal text-[#9CA3AF]">
                — {ownerFilter === NO_OWNER ? t("ยังไม่ระบุ", "Not set", "未设置") : ownerFilter}
              </span>
            )}
          </p>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="bg-[#FAF7F2]">
              <TableHead className="text-xs">{t("ผู้ดูแล", "Owner", "负责人")}</TableHead>
              <TableHead className="text-xs text-right">{t("ลีด", "Leads", "线索")}</TableHead>
              <TableHead className="text-xs text-right">{t("ปิด", "Closed", "成交")}</TableHead>
              <TableHead className="text-xs text-right">{t("อัตรา", "Rate", "成交率")}</TableHead>
              <TableHead className="text-xs text-right">{t("ยอดขาย ฿", "Sales ฿", "销售额")}</TableHead>
              <TableHead className="text-xs text-right">{t("อัตราคอมมิชชั่น", "Comm. rate", "提成比例")}</TableHead>
              <TableHead className="text-xs text-right">{t("คอมมิชชั่น ฿", "Commission ฿", "提成")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredOwnerSummary.map((o) => (
              <TableRow key={o.name} className="hover:bg-[#FAF7F2]/50">
                <TableCell className="text-sm">{o.name === NO_OWNER ? t("ยังไม่ระบุ", "Not set", "未设置") : o.name}</TableCell>
                <TableCell className="text-sm text-right">{o.leads}</TableCell>
                <TableCell className="text-sm text-right">{o.closed}</TableCell>
                <TableCell className="text-sm text-right">{o.leads ? `${o.closeRate.toFixed(0)}%` : "-"}</TableCell>
                <TableCell className="text-sm text-right">
                  {o.sales ? (
                    <Link
                      href={`/admin/AdminFutai/sales-detail?${new URLSearchParams({ owner: o.name, from: scopeFrom, to: scopeTo }).toString()}`}
                      target="_blank"
                      className="underline decoration-dotted underline-offset-2 hover:text-[#C8102E]"
                    >
                      ฿{o.sales.toLocaleString("th-TH")}
                    </Link>
                  ) : (
                    "-"
                  )}
                </TableCell>
                <TableCell className="text-sm text-right">{o.sales ? `${(o.rate * 100).toFixed(1)}%` : "-"}</TableCell>
                <TableCell className="text-sm text-right font-medium">{o.commission ? `฿${o.commission.toLocaleString("th-TH")}` : "-"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="text-[10px] text-[#9CA3AF] px-5 py-2">
          {t(
            `ช่วง: ${scopeLabel} — นับเฉพาะคำสั่งซื้อที่ชำระครบแล้วเข้ายอดขาย/คอมมิชชั่น`,
            `Range: ${scopeLabel} — only fully-paid orders count toward sales/commission`,
            `范围: ${scopeLabel} — 仅已完成付款的订单计入销售额/提成`
          )}
        </p>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-[#E8E5E0] flex items-center gap-2 flex-wrap">
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter((v ?? ALL) as typeof statusFilter)}>
            <SelectTrigger className="w-44 h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("สถานะทั้งหมด", "All statuses", "全部状态")}</SelectItem>
              <SelectItem value="complete">{t("ชำระครบแล้ว", "Complete", "已完成")}</SelectItem>
              <SelectItem value="incomplete">{t("ยังไม่ครบ", "Incomplete", "未完成")}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {leadsLoading ? (
          <div className="py-10 text-center text-sm text-[#6B6B6B]">
            <Loader2 size={18} className="mx-auto mb-2 animate-spin" />
            {t("กำลังโหลด...", "Loading...", "加载中...")}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-[#FAF7F2]">
                <TableHead className="text-xs">#</TableHead>
                <TableHead className="text-xs">{t("ผู้ดูแล", "Owner", "负责人")}</TableHead>
                <TableHead className="text-xs">{t("ช่องทาง", "Channel", "渠道")}</TableHead>
                <TableHead className="text-xs">{t("วันที่ปิด", "Closed date", "成交日期")}</TableHead>
                <TableHead className="text-xs">{t("ลูกค้า", "Customer", "客户")}</TableHead>
                <TableHead className="text-xs text-right">{t("ยอดขาย ฿", "Sales ฿", "销售额")}</TableHead>
                <TableHead className="text-xs">{t("สถานะคำสั่งซื้อ", "Order status", "订单状态")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orderRows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-10 text-sm text-[#9CA3AF]">
                    {t("ไม่พบคำสั่งซื้อที่ตรงกับตัวกรอง", "No orders match the filter", "没有符合筛选条件的订单")}
                  </TableCell>
                </TableRow>
              ) : (
                orderRows.map((l, i) => {
                  const ownerKey = l.owner || NO_OWNER;
                  const channelMeta = CHANNELS.find((c) => c.value === l.channel);
                  const complete = isComplete(l);
                  return (
                    <TableRow key={l.id} className="hover:bg-[#FAF7F2]/50">
                      <TableCell className="text-xs text-[#9CA3AF]">{i + 1}</TableCell>
                      <TableCell className="text-sm">{ownerKey === NO_OWNER ? t("ยังไม่ระบุ", "Not set", "未设置") : ownerKey}</TableCell>
                      <TableCell className="text-sm">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ background: channelMeta?.color || "#9CA3AF" }} />
                          {channelMeta ? t(channelMeta.th, channelMeta.en, channelMeta.zh) : l.channel}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm">{l.lead_date}</TableCell>
                      <TableCell className="text-sm">{l.customer_name}</TableCell>
                      <TableCell className="text-sm text-right">฿{(l.deal_value ?? 0).toLocaleString("th-TH")}</TableCell>
                      <TableCell>
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded ${
                            complete ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {complete ? t("ชำระครบแล้ว", "Complete", "已完成") : t("ยังไม่ครบ", "Incomplete", "未完成")}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
            {orderRows.length > 0 && (
              <TableFooter>
                <TableRow className="bg-[#FAF7F2] font-semibold">
                  <TableCell colSpan={5} className="text-sm text-right">
                    {t("รวม (เฉพาะชำระครบแล้ว)", "Total (complete only)", "合计（仅已完成）")}
                  </TableCell>
                  <TableCell className="text-sm text-right">฿{totalSales.toLocaleString("th-TH")}</TableCell>
                  <TableCell />
                </TableRow>
              </TableFooter>
            )}
          </Table>
        )}
      </div>
    </div>
  );
}
