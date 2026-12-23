"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";

interface FormState {
  shipping_th: string;
  warranty_th: string;
  returns_th: string;
}

export function ProductPageContentSettings() {
  const [values, setValues] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/admin/product-page-content")
      .then((res) => res.json())
      .then((data) => {
        setValues({
          shipping_th: data.content?.shipping_th ?? "",
          warranty_th: data.content?.warranty_th ?? "",
          returns_th: data.content?.returns_th ?? "",
        });
      })
      .catch(() => toast.error("โหลดข้อมูลไม่สำเร็จ"));
  }, []);

  async function handleSave() {
    if (!values) return;
    setSaving(true);
    const res = await fetch("/api/admin/product-page-content", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    setSaving(false);
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.translationFailed) {
        toast.warning("บันทึกสำเร็จ แต่ระบบแปลภาษาไม่ตอบสนอง (คำแปลอังกฤษ/จีนอาจไม่อัปเดต) ลองแก้ไขและบันทึกอีกครั้งภายหลัง");
      } else {
        toast.success("บันทึกแล้ว — หน้าสินค้าทุกชิ้นจะแสดงข้อความใหม่ทันที");
      }
    } else {
      toast.error("บันทึกไม่สำเร็จ");
    }
  }

  return (
    <section className="bg-white rounded-xl p-6 shadow-sm space-y-4">
      <h2 className="font-semibold text-[#1A1A1A]">ข้อความในหน้าสินค้า (ทุกชิ้น)</h2>
      <Separator />
      {!values ? (
        <p className="text-sm text-[#9B9B9B]">กำลังโหลด...</p>
      ) : (
        <>
          <div>
            <Label>การจัดส่งและติดตั้ง</Label>
            <Textarea
              className="mt-1"
              rows={3}
              value={values.shipping_th}
              onChange={(e) => setValues((v) => (v ? { ...v, shipping_th: e.target.value } : v))}
            />
          </div>
          <div>
            <Label>การรับประกัน</Label>
            <Textarea
              className="mt-1"
              rows={3}
              value={values.warranty_th}
              onChange={(e) => setValues((v) => (v ? { ...v, warranty_th: e.target.value } : v))}
            />
          </div>
          <div>
            <Label>การคืนสินค้า</Label>
            <Textarea
              className="mt-1"
              rows={3}
              value={values.returns_th}
              onChange={(e) => setValues((v) => (v ? { ...v, returns_th: e.target.value } : v))}
            />
          </div>
          <p className="text-xs text-[#9B9B9B]">
            กรอกเป็นภาษาไทย ระบบจะแปลเป็นอังกฤษและจีนให้อัตโนมัติตอนบันทึก — ข้อความนี้แสดงเหมือนกันในหน้าสินค้าทุกชิ้น (ส่วน &quot;รายละเอียดสินค้า&quot; ยังแก้แยกตามสินค้าแต่ละชิ้นที่หน้าแก้ไขสินค้าเหมือนเดิม)
          </p>
          <Button onClick={handleSave} disabled={saving} className="bg-[#C8102E] hover:bg-[#a30d25] text-white">
            {saving ? "กำลังแปลและบันทึก..." : "บันทึก"}
          </Button>
        </>
      )}
    </section>
  );
}
