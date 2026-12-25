"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { MessageCircle, X } from "lucide-react";
import { FacebookFloatingButton } from "@/components/storefront/FacebookFloatingButton";
import { LineFloatingButton } from "@/components/storefront/LineFloatingButton";
import { WeChatFloatingButton } from "@/components/storefront/WeChatFloatingButton";
import { useLanguage } from "@/store/language";

// The three chat buttons, bottom right on every storefront page. On phones a
// full column of them covers text and buttons, so they fold into one toggle.
export function FloatingContacts() {
  const { t } = useLanguage();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // Below lg, product pages have a sticky "request quote" bar along the bottom.
  const aboveStickyBar = pathname.startsWith("/product/");

  return (
    <div
      className={`fixed right-4 md:right-5 z-40 flex flex-col items-center gap-3 md:gap-5 pointer-events-none ${
        aboveStickyBar ? "bottom-20 lg:bottom-5" : "bottom-4 md:bottom-5"
      }`}
    >
      <div className={`${open ? "flex" : "hidden"} md:flex flex-col gap-3 md:gap-5 pointer-events-auto`}>
        <FacebookFloatingButton />
        <WeChatFloatingButton />
        <LineFloatingButton />
      </div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? t("ปิดช่องทางแชท", "Close chat options", "关闭聊天选项") : t("แชทกับเรา", "Chat with us", "联系我们")}
        className="md:hidden pointer-events-auto flex items-center justify-center w-12 h-12 rounded-full bg-[#06C755] text-white shadow-lg"
      >
        {open ? <X size={22} /> : <MessageCircle size={24} />}
      </button>
    </div>
  );
}
