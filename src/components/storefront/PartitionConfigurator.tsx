"use client";
import Link from "next/link";
import {
  CUSTOM_LEAD_TIME,
  FABRIC_FINISHES,
  PARTITION_MODELS,
  WOOD_FINISHES,
  dimsText,
  partitionModelHref,
  pick,
  type FabricFinish,
  type PartitionLayout,
  type PartitionModel,
  type WoodFinish,
} from "@/lib/partition-desk";

type T = (th: string, en: string, zh: string) => string;

const cardClass = (active: boolean) =>
  `rounded-xl border-2 transition-colors ${
    active ? "border-[#1A1A1A] bg-[#F8F7F5]" : "border-[#E8E5E0] bg-white hover:border-[#C9A876]"
  }`;

function LayoutIcon({ layout, active }: { layout: PartitionLayout; active: boolean }) {
  const shape = { fill: "currentColor", fillOpacity: 0.18, stroke: "currentColor", strokeWidth: 1.6, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={`w-9 h-9 shrink-0 ${active ? "text-[#1e3a5f]" : "text-[#78716c]"}`}>
      {layout === "single" && <path d="M5 5H27V13H13V27H5V5Z" {...shape} />}
      {layout === "double" && <path d="M2 5H15V27H9V13H2V5Z M17 5H30V13H23V27H17V5Z" {...shape} />}
      {layout === "cross" && (
        <>
          <path d="M16 3V29M3 16H29" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M6 6H14V14H6V6Z M18 6H26V14H18V6Z M6 18H14V26H6V18Z M18 18H26V26H18V18Z" {...shape} strokeWidth={1.2} />
        </>
      )}
    </svg>
  );
}

function Swatches<F extends { id: string; name: { th: string; en: string; zh: string }; fill: string; ready?: boolean }>({
  title,
  options,
  value,
  onChange,
  inStock,
  t,
}: {
  title: string;
  options: F[];
  value: F;
  onChange: (f: F) => void;
  inStock: boolean;
  t: T;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-2 text-xs">
        <p className="font-semibold text-[#1A1A1A]">{title}</p>
        <span className="text-[#6B6B6B]">{pick(value.name, t)}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={o.id === value.id}
            onClick={() => onChange(o)}
            className={`${cardClass(o.id === value.id)} p-2 flex flex-col items-center gap-1.5`}
          >
            <span className="w-6 h-6 rounded-full border border-black/15" style={{ backgroundColor: o.fill }} />
            <span className="text-[11px] font-semibold text-[#1A1A1A]">{pick(o.name, t)}</span>
            {o.ready ? (
              inStock && (
                <span className="text-[10px] font-medium text-green-700">{t("พร้อมส่ง", "Ready to ship", "现货")}</span>
              )
            ) : (
              <span className="text-[10px] font-medium text-[#7a6040] text-center leading-tight">{pick(CUSTOM_LEAD_TIME, t)}</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

export function PartitionConfigurator({
  model,
  sku,
  availableSkus,
  inStock,
  blueprint,
  wood,
  fabric,
  onModel,
  onWood,
  onFabric,
  t,
}: {
  model: PartitionModel;
  // SKU of the page being viewed; models ordered under it switch in place,
  // the others link to their own product page.
  sku: string;
  availableSkus: string[];
  inStock: boolean;
  // Whether the blueprint is open, so a link to another model keeps the view.
  blueprint: boolean;
  wood: WoodFinish;
  fabric: FabricFinish;
  onModel: (m: PartitionModel) => void;
  onWood: (w: WoodFinish) => void;
  onFabric: (f: FabricFinish) => void;
  t: T;
}) {
  const models = PARTITION_MODELS.filter((m) => availableSkus.includes(m.orderSku));
  return (
    <div className="mb-6 bg-white rounded-xl border border-[#E8E5E0] p-4 sm:p-5 space-y-5">
      <div>
        <div className="flex items-center justify-between gap-2 mb-2 text-xs">
          <p className="font-semibold text-[#1A1A1A]">
            {t("1. เลือกรุ่นและรูปแบบการจัดวาง", "1. Model and layout", "1. 选择型号和布局")}
          </p>
          <span className="text-[#6B6B6B]">
            {models.length} {t("รุ่นมาตรฐาน", "standard models", "种标准型号")}
          </span>
        </div>
        <div className="grid gap-2">
          {models.map((m) => {
            const active = m.id === model.id;
            const className = `${cardClass(active)} w-full p-3 flex items-center gap-3 text-left`;
            const body = (
              <>
                <LayoutIcon layout={m.layout} active={active} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-[#1A1A1A]">
                      {m.id} · {pick(m.title, t)}
                    </span>
                    <span className="shrink-0 text-[11px] font-semibold text-[#1e3a5f] px-1.5 py-0.5 rounded border border-[#E8E5E0] bg-white">
                      {m.seats} {t("ที่นั่ง", "seats", "座")}
                    </span>
                  </span>
                  <span className="block text-[11px] font-mono font-medium text-[#b45309] mt-0.5">{dimsText(m)}</span>
                  <span className="block text-[11px] text-[#6B6B6B] mt-0.5">{pick(m.desc, t)}</span>
                </span>
              </>
            );
            return m.orderSku === sku ? (
              <button key={m.id} type="button" aria-pressed={active} onClick={() => onModel(m)} className={className}>
                {body}
              </button>
            ) : (
              <Link key={m.id} href={partitionModelHref(m, wood, fabric, blueprint)} className={className}>
                {body}
              </Link>
            );
          })}
        </div>
      </div>
      <Swatches title={t("2. สีท็อปโต๊ะไม้ (Desktop)", "2. Desktop finish", "2. 桌面颜色")} options={WOOD_FINISHES} value={wood} onChange={onWood} inStock={inStock} t={t} />
      <Swatches title={t("3. สีผ้าพาร์ทิชั่น (Partition)", "3. Partition fabric", "3. 屏风布料颜色")} options={FABRIC_FINISHES} value={fabric} onChange={onFabric} inStock={inStock} t={t} />
    </div>
  );
}
