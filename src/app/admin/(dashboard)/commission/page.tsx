"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Wallet, Loader2 } from "lucide-react";
import {
  Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useLanguage } from "@/store/language";
import { SALESPEOPLE } from "@/lib/saved-quote-options";
import { DateRangePicker } from "@/components/admin/date-range-picker";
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

type RangeKey = "1D" | "5D" | "1M" | "5M" | "ALL";
const RANGES: { key: RangeKey; days: number | null }[] = [
  { key: "1D", days: 1 },
  { key: "5D", days: 5 },
  { key: "1M", days: 30 },
  { key: "5M", days: 150 },
  { key: "ALL", days: null },
];

export default function CommissionPage() {
  const { t } = useLanguage();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [range, setRange] = useState<RangeKey>("1M");
  const [customFrom, setCustomFrom] = useState<string | null>(null);
  const [customTo, setCustomTo] = useState<string | null>(null);
  const [ownerFilter, setOwnerFilter] = useState<string>(ALL);
  const [statusFilter, setStatusFilter] = useState<"all" | "paid" | "unpaid">(ALL);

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

  // Per-owner leads / closed / close-rate for the active date range — the
  // same figure repeats on every order row for that owner (flat table, no
  // merged cells), so it's always visible next to whichever orders you're
  // scrolled to instead of living in a separate summary block.
  const ownerSummary = useMemo(() => {
    const legacy = [...new Set(leads.map((l) => l.owner).filter((o): o is string => !!o && !SALESPEOPLE.includes(o)))];
    const names = [...SALESPEOPLE, ...legacy, NO_OWNER];
    const map = new Map<string, { count: number; converted: number; rate: number }>();
    for (const name of names) {
      const rows = rangeLeads.filter((l) => (name === NO_OWNER ? !l.owner : l.owner === name));
      const converted = rows.filter((l) => l.status === "converted").length;
      map.set(name, { count: rows.length, converted, rate: rows.length ? (converted / rows.length) * 100 : 0 });
    }
    return map;
  }, [rangeLeads, leads]);

  const ownerOptions = useMemo(() => [...new Set(rangeLeads.map((l) => l.owner || NO_OWNER))], [rangeLeads]);

  // Every row here is an actual order (a converted lead has a deal, a
  // customer, a date) — "ยังไม่ได้ชำระครบ/ชำระครบแล้ว" is read off paid_pct
  // since that's the only payment-completion field a lead carries; if this
  // should instead track quote/shipping status say so and it's a quick swap.
  const orderRows = useMemo(() => {
    return rangeLeads
      .filter((l) => l.status === "converted")
      .filter((l) => ownerFilter === ALL || (l.owner || NO_OWNER) === ownerFilter)
      .filter((l) => {
        if (statusFilter === ALL) return true;
        const paid = (l.paid_pct ?? 0) >= 100;
        return statusFilter === "paid" ? paid : !paid;
      })
      .sort((a, b) => (a.lead_date < b.lead_date ? 1 : a.lead_date > b.lead_date ? -1 : 0));
  }, [rangeLeads, ownerFilter, statusFilter]);

  const totalSales = orderRows.reduce((sum, l) => sum + (l.deal_value ?? 0), 0);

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
                "รายการคำสั่งซื้อที่ปิดแล้ว พร้อมยอดลีด/ปิด/อัตราของผู้ดูแลแต่ละคน",
                "Closed orders, alongside each owner's leads / closed / close rate",
                "已成交订单，附各负责人的线索/成交/成交率"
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
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-[#E8E5E0] flex items-center gap-2 flex-wrap">
          <Select value={ownerFilter} onValueChange={(v) => setOwnerFilter(v ?? ALL)}>
            <SelectTrigger className="w-40 h-8 text-xs">
              <SelectValue placeholder={t("ผู้ดูแลทั้งหมด", "All owners", "全部负责人")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("ผู้ดูแลทั้งหมด", "All owners", "全部负责人")}</SelectItem>
              {ownerOptions.map((o) => (
                <SelectItem key={o} value={o}>
                  {o === NO_OWNER ? t("ยังไม่ระบุ", "Not set", "未设置") : o}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter((v ?? ALL) as typeof statusFilter)}>
            <SelectTrigger className="w-44 h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("สถานะทั้งหมด", "All statuses", "全部状态")}</SelectItem>
              <SelectItem value="paid">{t("ชำระครบแล้ว", "Complete", "已完成")}</SelectItem>
              <SelectItem value="unpaid">{t("ยังไม่ครบ", "Incomplete", "未完成")}</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-[11px] text-[#9CA3AF] ml-auto">{t(`ช่วง: ${scopeLabel}`, `Range: ${scopeLabel}`, `范围: ${scopeLabel}`)}</p>
        </div>

        {leadsLoading ? (
          <div className="py-10 text-center text-sm text-[#6B6B6B]">
            <Loader2 size={18} className="mx-auto mb-2 animate-spin" />
            {t("กำลังโหลด...", "Loading...", "加载中...")}
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="bg-[#FAF7F2]">
                  <TableHead className="text-xs">#</TableHead>
                  <TableHead className="text-xs">{t("ผู้ดูแล", "Owner", "负责人")}</TableHead>
                  <TableHead className="text-xs text-right">{t("ลีด", "Leads", "线索")}</TableHead>
                  <TableHead className="text-xs text-right">{t("ปิด", "Closed", "成交")}</TableHead>
                  <TableHead className="text-xs text-right">{t("อัตรา", "Rate", "成交率")}</TableHead>
                  <TableHead className="text-xs">{t("วันที่สั่งซื้อ", "Order date", "下单日期")}</TableHead>
                  <TableHead className="text-xs">{t("ชื่อลูกค้า", "Customer", "客户名称")}</TableHead>
                  <TableHead className="text-xs text-right">{t("ยอดขาย ฿", "Sales ฿", "销售额")}</TableHead>
                  <TableHead className="text-xs">{t("สถานะคำสั่งซื้อ", "Order status", "订单状态")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orderRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-10 text-sm text-[#9CA3AF]">
                      {t("ไม่พบคำสั่งซื้อที่ตรงกับตัวกรอง", "No orders match the filter", "没有符合筛选条件的订单")}
                    </TableCell>
                  </TableRow>
                ) : (
                  orderRows.map((l, i) => {
                    const ownerKey = l.owner || NO_OWNER;
                    const summary = ownerSummary.get(ownerKey);
                    const paid = (l.paid_pct ?? 0) >= 100;
                    return (
                      <TableRow key={l.id} className="hover:bg-[#FAF7F2]/50">
                        <TableCell className="text-xs text-[#9CA3AF]">{i + 1}</TableCell>
                        <TableCell className="text-sm">{ownerKey === NO_OWNER ? t("ยังไม่ระบุ", "Not set", "未设置") : ownerKey}</TableCell>
                        <TableCell className="text-sm text-right">{summary?.count ?? 0}</TableCell>
                        <TableCell className="text-sm text-right">{summary?.converted ?? 0}</TableCell>
                        <TableCell className="text-sm text-right">{summary ? `${summary.rate.toFixed(0)}%` : "-"}</TableCell>
                        <TableCell className="text-sm">{l.lead_date}</TableCell>
                        <TableCell className="text-sm">{l.customer_name}</TableCell>
                        <TableCell className="text-sm text-right">
                          <Link
                            href={`/admin/AdminFutai/sales-detail?${new URLSearchParams({ owner: ownerKey === NO_OWNER ? "all" : ownerKey, from: scopeFrom, to: scopeTo }).toString()}`}
                            target="_blank"
                            className="underline decoration-dotted underline-offset-2 hover:text-[#C8102E]"
                          >
                            ฿{(l.deal_value ?? 0).toLocaleString("th-TH")}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <span
                            className={`text-xs font-medium px-2 py-0.5 rounded ${
                              paid ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {paid ? t("ชำระครบแล้ว", "Complete", "已完成") : t("ยังไม่ครบ", "Incomplete", "未完成")}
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
                    <TableCell colSpan={7} className="text-sm text-right">{t("รวม", "Total", "合计")}</TableCell>
                    <TableCell className="text-sm text-right">฿{totalSales.toLocaleString("th-TH")}</TableCell>
                    <TableCell />
                  </TableRow>
                </TableFooter>
              )}
            </Table>
          </>
        )}
      </div>
    </div>
  );
}
