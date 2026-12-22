"use client";
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  ChevronLeft, ChevronRight, Loader2, Plus, Trash2, Pencil, ImageOff, Search,
  Music2, Megaphone, X, CalendarDays, RefreshCw, Link2, ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useLanguage } from "@/store/language";

interface Employee {
  id: number;
  name: string;
  role: string;
  sort_order: number;
  archived: boolean;
}

interface Post {
  id: number;
  employee_id: number;
  platform: string;
  post_date: string;
  image_urls: string[];
  post_url: string | null;
  status: "pending" | "posted";
  updated_at: string;
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="#1877F2">
      <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5 3.66 9.17 8.44 9.94v-7.03H7.9v-2.9h2.54V9.85c0-2.5 1.49-3.89 3.77-3.89 1.1 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.44 2.9h-2.34v7.03C18.34 21.23 22 17.06 22 12.06Z" />
    </svg>
  );
}
function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="#E4405F" strokeWidth={2}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.3" cy="6.7" r="1.1" fill="#E4405F" stroke="none" />
    </svg>
  );
}
function XiaohongshuIcon({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-center justify-center rounded bg-[#FE2C55] text-white font-bold text-[9px] leading-none ${className}`} style={{ width: "1.1em", height: "1.1em" }}>
      书
    </span>
  );
}
const PLATFORMS: { key: string; label: string; color: string; Icon: (p: { className?: string }) => React.ReactElement }[] = [
  { key: "fb", label: "Facebook", color: "#1877F2", Icon: FacebookIcon },
  { key: "ig", label: "Instagram", color: "#E4405F", Icon: InstagramIcon },
  { key: "tk", label: "TikTok", color: "#1A1A1A", Icon: (p) => <Music2 className={p.className} /> },
  { key: "xiaohongshu", label: "小红书", color: "#FE2C55", Icon: XiaohongshuIcon },
  { key: "douyin", label: "抖音", color: "#1A1A1A", Icon: (p) => <Music2 className={p.className} /> },
];

const STATUS_META = {
  posted: { th: "โพสต์แล้ว", en: "Posted", zh: "已发布", className: "bg-emerald-100 text-emerald-700" },
  pending: { th: "รอโพสต์", en: "Pending", zh: "待发布", className: "bg-orange-100 text-orange-700" },
};

const AVATAR_COLORS = ["#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899", "#06B6D4", "#84CC16"];
function avatarColor(id: number) {
  return AVATAR_COLORS[id % AVATAR_COLORS.length];
}
function initials(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  return trimmed.slice(0, 2).toUpperCase();
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function addDays(dateStr: string, delta: number) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function fmtTime(iso: string) {
  try {
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  } catch {
    return "-";
  }
}
function fmtDateDisplay(dateStr: string, lang: "th" | "en" | "zh" = "th") {
  const d = new Date(dateStr + "T00:00:00");
  if (lang === "zh") {
    return d.toLocaleDateString("zh-CN", { day: "numeric", month: "long", year: "numeric" });
  }
  if (lang === "en") {
    return d.toLocaleDateString("en-US", { day: "2-digit", month: "2-digit", year: "numeric" });
  }
  return d.toLocaleDateString("th-TH-u-ca-gregory", { day: "2-digit", month: "2-digit", year: "numeric" });
}

type RangeKey = "1d" | "7d" | "30d" | "month";

function computeRange(anchor: string, key: RangeKey): { from: string; to: string } {
  const end = new Date(anchor);
  if (key === "1d") return { from: anchor, to: anchor };
  if (key === "7d") {
    const start = new Date(end);
    start.setDate(start.getDate() - 6);
    return { from: start.toISOString().slice(0, 10), to: anchor };
  }
  if (key === "30d") {
    const start = new Date(end);
    start.setDate(start.getDate() - 29);
    return { from: start.toISOString().slice(0, 10), to: anchor };
  }
  const first = new Date(end.getFullYear(), end.getMonth(), 1);
  const last = new Date(end.getFullYear(), end.getMonth() + 1, 0);
  return { from: first.toISOString().slice(0, 10), to: last.toISOString().slice(0, 10) };
}

function daysBetween(from: string, to: string): number {
  const a = new Date(from + "T00:00:00");
  const b = new Date(to + "T00:00:00");
  return Math.round((b.getTime() - a.getTime()) / 86400000) + 1;
}

async function uploadImage(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/products/upload", { method: "POST", body: form });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Upload failed");
  return data.url as string;
}

// Pulls the first pasted image out of a clipboard event, e.g. a screenshot
// copied straight from another app — lets a cell be filled without saving a
// file to disk first. Structurally typed so it accepts both React's
// synthetic ClipboardEvent and the native one from a window-level listener.
function imageFromClipboard(e: { clipboardData: DataTransfer | null }): File | null {
  const items = e.clipboardData?.items;
  if (!items) return null;
  for (let i = 0; i < items.length; i++) {
    if (items[i].type.startsWith("image/")) return items[i].getAsFile();
  }
  return null;
}

type StatusFilter = "all" | "posted" | "pending" | "none";

export default function ContentTrackingPage() {
  const { t, lang } = useLanguage();
  const [date, setDate] = useState(todayStr());
  const [rangeKey, setRangeKey] = useState<RangeKey>("1d");
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [rangePosts, setRangePosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploadingCell, setUploadingCell] = useState<string | null>(null);
  const [dragOverCell, setDragOverCell] = useState<string | null>(null);
  const [hoveredCell, setHoveredCell] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("");
  const [addingEmployee, setAddingEmployee] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState("");
  const [cellDialog, setCellDialog] = useState<{ employeeId: number; platform: string } | null>(null);
  const [linkDialog, setLinkDialog] = useState<{ employeeId: number; platform: string } | null>(null);
  const [linkInput, setLinkInput] = useState("");
  const [linkError, setLinkError] = useState("");
  const [savingLink, setSavingLink] = useState(false);

  async function loadEmployees() {
    const res = await fetch("/api/admin/content-tracking/employees");
    const data = await res.json();
    if (res.ok) setEmployees(data.employees);
  }

  async function loadDayPosts() {
    const res = await fetch(`/api/admin/content-tracking/posts?date=${date}`);
    const data = await res.json();
    if (res.ok) setPosts(data.posts);
  }

  const { from: rangeFrom, to: rangeTo } = useMemo(() => computeRange(date, rangeKey), [date, rangeKey]);

  async function loadRangePosts() {
    if (rangeKey === "1d") {
      setRangePosts([]);
      return;
    }
    const res = await fetch(`/api/admin/content-tracking/posts?from=${rangeFrom}&to=${rangeTo}`);
    const data = await res.json();
    if (res.ok) setRangePosts(data.posts);
  }

  useEffect(() => {
    (async () => {
      await loadEmployees();
    })();
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      await loadDayPosts();
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (cancelled) return;
      await loadRangePosts();
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangeKey, rangeFrom, rangeTo]);

  async function handleRefresh() {
    setRefreshing(true);
    await Promise.all([loadEmployees(), loadDayPosts(), loadRangePosts()]);
    setRefreshing(false);
  }

  const postByCell = useMemo(() => {
    const m = new Map<string, Post>();
    for (const p of posts) m.set(`${p.employee_id}-${p.platform}`, p);
    return m;
  }, [posts]);

  function cellStatus(employeeId: number, platform: string): "posted" | "pending" | "none" {
    const post = postByCell.get(`${employeeId}-${platform}`);
    if (!post || (post.image_urls.length === 0 && !post.post_url)) return "none";
    return post.status;
  }

  const visibleEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      if (q && !emp.name.toLowerCase().includes(q) && !emp.role.toLowerCase().includes(q)) return false;
      if (statusFilter === "all") return true;
      return PLATFORMS.some((p) => cellStatus(emp.id, p.key) === statusFilter);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employees, search, statusFilter, postByCell]);

  const overall = useMemo(() => {
    let posted = 0;
    const total = employees.length * PLATFORMS.length;
    for (const emp of employees) for (const p of PLATFORMS) if (cellStatus(emp.id, p.key) === "posted") posted += 1;
    return { posted, total, pct: total > 0 ? Math.round((posted / total) * 100) : 0 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employees, postByCell]);

  // Same shape as `overall`, but counted across every day in the selected
  // range instead of just the single day the grid below is showing —
  // backs the summary card only; the grid itself always stays per-day.
  const periodOverall = useMemo(() => {
    if (rangeKey === "1d") return overall;
    const posted = rangePosts.filter((p) => p.status === "posted" && (p.image_urls.length > 0 || p.post_url)).length;
    const total = employees.length * PLATFORMS.length * daysBetween(rangeFrom, rangeTo);
    return { posted, total, pct: total > 0 ? Math.round((posted / total) * 100) : 0 };
  }, [rangeKey, rangePosts, employees, rangeFrom, rangeTo, overall]);

  async function addEmployee() {
    const name = newName.trim();
    if (!name) return;
    setAddingEmployee(true);
    const res = await fetch("/api/admin/content-tracking/employees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, role: newRole.trim() }),
    });
    const data = await res.json();
    setAddingEmployee(false);
    if (res.ok) {
      setEmployees((prev) => [...prev, data.employee]);
      setNewName("");
      setNewRole("");
      setAddOpen(false);
    } else {
      toast.error(data.error || t("เพิ่มไม่สำเร็จ", "Could not add", "添加失败"));
    }
  }

  function startEdit(emp: Employee) {
    setEditingId(emp.id);
    setEditName(emp.name);
    setEditRole(emp.role);
  }

  async function saveEdit(emp: Employee) {
    const name = editName.trim();
    if (!name) return;
    setEmployees((prev) => prev.map((e) => (e.id === emp.id ? { ...e, name, role: editRole.trim() } : e)));
    setEditingId(null);
    const res = await fetch(`/api/admin/content-tracking/employees/${emp.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, role: editRole.trim() }),
    });
    if (!res.ok) toast.error(t("บันทึกไม่สำเร็จ", "Save failed", "保存失败"));
  }

  async function removeEmployee(emp: Employee) {
    if (!confirm(t(`ลบ "${emp.name}" ออกจากตารางใช่ไหม?`, `Remove "${emp.name}" from the table?`, `确定要移除 "${emp.name}" 吗？`))) return;
    const prev = employees;
    setEmployees((list) => list.filter((e) => e.id !== emp.id));
    const res = await fetch(`/api/admin/content-tracking/employees/${emp.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ archived: true }),
    });
    if (!res.ok) {
      setEmployees(prev);
      toast.error(t("ลบไม่สำเร็จ", "Delete failed", "删除失败"));
    }
  }

  async function addImageToCell(employeeId: number, platform: string, file: File) {
    const cellKey = `${employeeId}-${platform}`;
    setUploadingCell(cellKey);
    try {
      const url = await uploadImage(file);
      const res = await fetch("/api/admin/content-tracking/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employee_id: employeeId, platform, post_date: date, image_url: url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setPosts((prev) => [...prev.filter((p) => p.id !== data.post.id), data.post]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("อัปโหลดรูปไม่สำเร็จ", "Upload failed", "上传失败"));
    } finally {
      setUploadingCell(null);
    }
  }

  function openLinkDialog(employeeId: number, platform: string) {
    const post = postByCell.get(`${employeeId}-${platform}`);
    setLinkInput(post?.post_url || "");
    setLinkError("");
    setLinkDialog({ employeeId, platform });
  }

  async function saveLink() {
    if (!linkDialog) return;
    const url = linkInput.trim();
    if (!/^https?:\/\/.+/i.test(url)) {
      setLinkError(t("กรุณาใส่ลิงก์ที่ถูกต้อง ขึ้นต้นด้วย http:// หรือ https://", "Enter a valid link starting with http:// or https://", "请输入以 http:// 或 https:// 开头的有效链接"));
      return;
    }
    setSavingLink(true);
    try {
      const existing = postByCell.get(`${linkDialog.employeeId}-${linkDialog.platform}`);
      const res = existing
        ? await fetch(`/api/admin/content-tracking/posts/${existing.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ post_url: url, status: "posted" }),
          })
        : await fetch("/api/admin/content-tracking/posts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ employee_id: linkDialog.employeeId, platform: linkDialog.platform, post_date: date, post_url: url }),
          });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setPosts((prev) => [...prev.filter((p) => p.id !== data.post.id), data.post]);
      setLinkDialog(null);
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : t("บันทึกลิงก์ไม่สำเร็จ", "Could not save link", "保存链接失败"));
    } finally {
      setSavingLink(false);
    }
  }

  async function deleteLink() {
    if (!linkDialog) return;
    const existing = postByCell.get(`${linkDialog.employeeId}-${linkDialog.platform}`);
    if (!existing) {
      setLinkDialog(null);
      return;
    }
    setSavingLink(true);
    try {
      const res = await fetch(`/api/admin/content-tracking/posts/${existing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post_url: null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed");
      setPosts((prev) => [...prev.filter((p) => p.id !== data.post.id), data.post]);
      setLinkDialog(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("ลบลิงก์ไม่สำเร็จ", "Could not remove link", "删除链接失败"));
    } finally {
      setSavingLink(false);
    }
  }

  function copyLink(url: string) {
    navigator.clipboard
      .writeText(url)
      .then(() => toast.success(t("คัดลอกลิงก์แล้ว", "Link copied", "链接已复制")))
      .catch(() => toast.error(t("คัดลอกไม่สำเร็จ", "Could not copy", "复制失败")));
  }

  // Ctrl+V anywhere on the page adds the clipboard's image to whichever cell
  // the mouse is hovering (or the open photo dialog, if one's open) — no
  // need to click into a cell first, which would otherwise pop the native
  // file picker since these cells double as click-to-browse upload targets.
  useEffect(() => {
    function handlePaste(e: ClipboardEvent) {
      const file = imageFromClipboard(e);
      if (!file) return;
      if (cellDialog) {
        e.preventDefault();
        addImageToCell(cellDialog.employeeId, cellDialog.platform, file);
        return;
      }
      if (hoveredCell) {
        const sep = hoveredCell.indexOf("-");
        const employeeId = Number(hoveredCell.slice(0, sep));
        const platform = hoveredCell.slice(sep + 1);
        e.preventDefault();
        addImageToCell(employeeId, platform, file);
      }
    }
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cellDialog, hoveredCell]);

  async function removeImageFromCell(post: Post, imageUrl: string) {
    const nextUrls = post.image_urls.filter((u) => u !== imageUrl);
    setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, image_urls: nextUrls } : p)));
    const res = await fetch(`/api/admin/content-tracking/posts/${post.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image_urls: nextUrls }),
    });
    if (!res.ok) {
      setPosts((prev) => prev.map((p) => (p.id === post.id ? post : p)));
      toast.error(t("ลบรูปไม่สำเร็จ", "Could not remove photo", "删除失败"));
    }
  }

  async function toggleStatus(post: Post) {
    const nextStatus = post.status === "posted" ? "pending" : "posted";
    setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, status: nextStatus } : p)));
    const res = await fetch(`/api/admin/content-tracking/posts/${post.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (!res.ok) {
      setPosts((prev) => prev.map((p) => (p.id === post.id ? post : p)));
      toast.error(t("อัปเดตสถานะไม่สำเร็จ", "Could not update status", "更新状态失败"));
    }
  }

  const STATUS_FILTERS: { key: StatusFilter; th: string; en: string; zh: string }[] = [
    { key: "all", th: "ทั้งหมด", en: "All", zh: "全部" },
    { key: "posted", th: "โพสต์แล้ว", en: "Posted", zh: "已发布" },
    { key: "pending", th: "รอโพสต์", en: "Pending", zh: "待发布" },
    { key: "none", th: "ยังไม่โพสต์", en: "Not started", zh: "未开始" },
  ];

  const cellDialogPost = cellDialog ? postByCell.get(`${cellDialog.employeeId}-${cellDialog.platform}`) : undefined;
  const cellDialogEmployee = cellDialog ? employees.find((e) => e.id === cellDialog.employeeId) : undefined;
  const cellDialogPlatform = cellDialog ? PLATFORMS.find((p) => p.key === cellDialog.platform) : undefined;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-[#C8102E] text-white flex items-center justify-center shrink-0">
            <Megaphone size={20} />
          </span>
          <div>
            <h1 className="text-2xl font-bold text-[#1A1A1A]">{t("ติดตามโพสต์พนักงาน", "Content Tracker", "员工发帖跟踪")}</h1>
            <p className="text-sm text-[#6B6B6B] mt-0.5">
              {t(
                "เช็คและอัปเดตสถานะการโพสต์คอนเทนต์ของพนักงานแต่ละคน ให้ครบทุกแพลตฟอร์ม",
                "Check and update each employee's content posting status across every platform",
                "检查并更新每位员工在各平台的内容发布状态"
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative flex items-center gap-1 bg-white rounded-lg border border-[#E8E5E0] p-1">
            <Button size="icon-sm" variant="ghost" onClick={() => setDate((d) => addDays(d, -1))} aria-label={t("วันก่อนหน้า", "Previous day", "前一天")}>
              <ChevronLeft size={15} />
            </Button>
            <span className="relative flex items-center gap-1.5 px-1">
              <CalendarDays size={13} className="text-[#9CA3AF]" />
              <span className="text-sm font-medium tabular-nums">{fmtDateDisplay(date, lang)}</span>
              <input
                type="date"
                aria-label={t("เลือกวันที่", "Pick a date", "选择日期")}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                value={date}
                onChange={(e) => e.target.value && setDate(e.target.value)}
              />
            </span>
            <Button size="icon-sm" variant="ghost" onClick={() => setDate((d) => addDays(d, 1))} aria-label={t("วันถัดไป", "Next day", "下一天")}>
              <ChevronRight size={15} />
            </Button>
          </div>
          <div className="flex items-center rounded-lg border border-[#E8E5E0] bg-white p-0.5 gap-0.5">
            {([
              {
                key: "yesterday",
                label: t("เมื่อวาน", "Yesterday", "昨天"),
                active: rangeKey === "1d" && date === addDays(todayStr(), -1),
                onClick: () => { setRangeKey("1d"); setDate(addDays(todayStr(), -1)); },
              },
              {
                key: "today",
                label: t("วันนี้", "Today", "今天"),
                active: rangeKey === "1d" && date === todayStr(),
                onClick: () => { setRangeKey("1d"); setDate(todayStr()); },
              },
              { key: "7d", label: t("7 วัน", "7 days", "7天"), active: rangeKey === "7d", onClick: () => setRangeKey("7d") },
              { key: "30d", label: t("30 วัน", "30 days", "30天"), active: rangeKey === "30d", onClick: () => setRangeKey("30d") },
              { key: "month", label: t("เดือนนี้", "This month", "本月"), active: rangeKey === "month", onClick: () => setRangeKey("month") },
            ]).map((btn) => (
              <button
                key={btn.key}
                type="button"
                onClick={btn.onClick}
                className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                  btn.active ? "bg-[#C8102E] text-white font-medium" : "text-[#6B6B6B] hover:bg-[#FAF7F2]"
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
          <Button size="icon-sm" variant="outline" onClick={handleRefresh} disabled={loading || refreshing} aria-label={t("โหลดใหม่", "Refresh", "刷新")} title={t("โหลดใหม่", "Refresh", "刷新")}>
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
          </Button>
          <Button onClick={() => setAddOpen(true)}>
            <Plus size={14} className="mr-1.5" /> {t("เพิ่มแถวพนักงาน", "Add Employee Row", "添加员工行")}
          </Button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
        {loading ? (
          <div className="py-16 text-center text-sm text-[#6B6B6B]">
            <Loader2 size={20} className="mx-auto mb-2 animate-spin" />
            {t("กำลังโหลด...", "Loading...", "加载中...")}
          </div>
        ) : (
          <table className="w-full border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-[#FAF7F2]">
                <th className="text-left text-xs font-semibold text-[#6B6B6B] p-3 border-b border-[#E8E5E0] w-40">
                  {t("พนักงาน", "Employee", "员工")}
                </th>
                {PLATFORMS.map((p) => (
                  <th key={p.key} className="text-center text-xs font-semibold p-3 border-b border-[#E8E5E0]">
                    <span className="inline-flex items-center gap-1.5" style={{ color: p.color }}>
                      <p.Icon className="w-4 h-4" />
                      {p.label}
                    </span>
                  </th>
                ))}
                <th className="text-center text-xs font-semibold text-[#6B6B6B] p-3 border-b border-[#E8E5E0] w-28">
                  {t("สรุป", "Summary", "总结")}
                </th>
                <th className="text-center text-xs font-semibold text-[#6B6B6B] p-3 border-b border-[#E8E5E0] w-20">
                  {t("จัดการ", "Actions", "操作")}
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleEmployees.length === 0 ? (
                <tr>
                  <td colSpan={PLATFORMS.length + 3} className="text-center py-10 text-sm text-[#9CA3AF]">
                    {employees.length === 0
                      ? t('ยังไม่มีพนักงาน — กด "เพิ่มแถวพนักงาน"', 'No employees yet — click "Add Employee Row"', '暂无员工 — 点击"添加员工行"')
                      : t("ไม่พบพนักงานที่ตรงกับตัวกรอง", "No employees match the filter", "没有符合筛选条件的员工")}
                  </td>
                </tr>
              ) : (
                visibleEmployees.map((emp) => {
                  const postedCount = PLATFORMS.filter((p) => cellStatus(emp.id, p.key) === "posted").length;
                  const pct = Math.round((postedCount / PLATFORMS.length) * 100);
                  const isEditing = editingId === emp.id;
                  return (
                    <tr key={emp.id} className="border-b border-[#E8E5E0] align-top">
                      <td className="p-3">
                        {isEditing ? (
                          <div className="space-y-1">
                            <Input className="h-7 text-xs" value={editName} onChange={(e) => setEditName(e.target.value)} placeholder={t("ชื่อ", "Name", "姓名")} autoFocus />
                            <Input className="h-7 text-xs" value={editRole} onChange={(e) => setEditRole(e.target.value)} placeholder={t("แผนก/ตำแหน่ง", "Role", "部门/职位")} />
                            <div className="flex gap-1">
                              <Button size="sm" className="h-6 text-[10px] px-2" onClick={() => saveEdit(emp)}>{t("บันทึก", "Save", "保存")}</Button>
                              <Button size="sm" variant="outline" className="h-6 text-[10px] px-2" onClick={() => setEditingId(null)}>{t("ยกเลิก", "Cancel", "取消")}</Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span
                              className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                              style={{ backgroundColor: avatarColor(emp.id) }}
                            >
                              {initials(emp.name)}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#1A1A1A] truncate">{emp.name}</p>
                              {emp.role && <p className="text-[11px] text-[#9CA3AF] truncate">{emp.role}</p>}
                            </div>
                          </div>
                        )}
                      </td>
                      {PLATFORMS.map((platform) => {
                        const cellKey = `${emp.id}-${platform.key}`;
                        const post = postByCell.get(cellKey);
                        const hasLink = !!post?.post_url;
                        const hasImage = !!post && post.image_urls.length > 0;
                        const isUploading = uploadingCell === cellKey;
                        const meta = hasLink || hasImage ? STATUS_META[post!.status] : null;
                        return (
                          <td key={platform.key} className="p-2">
                            {hasLink ? (
                              <div className="w-20 mx-auto flex flex-col items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-1.5 py-2">
                                <a
                                  href={post!.post_url!}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="w-full inline-flex items-center justify-center gap-1 px-1.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-semibold transition-colors"
                                >
                                  <ExternalLink size={10} />
                                  {t("เปิดลิงก์", "Open", "打开")}
                                </a>
                                <div className="flex items-center justify-center gap-2 text-[10px] font-medium text-emerald-800">
                                  <button type="button" className="hover:underline" onClick={() => openLinkDialog(emp.id, platform.key)}>
                                    {t("แก้", "Edit", "编辑")}
                                  </button>
                                  <span className="text-emerald-300">|</span>
                                  <button type="button" className="hover:underline" onClick={() => copyLink(post!.post_url!)}>
                                    {t("คัดลอก", "Copy", "复制")}
                                  </button>
                                </div>
                              </div>
                            ) : hasImage ? (
                              <button
                                type="button"
                                onClick={() => setCellDialog({ employeeId: emp.id, platform: platform.key })}
                                className="w-full flex flex-col items-center gap-1 group"
                              >
                                <span className="relative w-16 h-16 rounded-lg overflow-hidden border border-[#E8E5E0] bg-[#F5F3EF] mx-auto">
                                  <Image src={post!.image_urls[0]} alt="" fill sizes="64px" className="object-cover group-hover:opacity-80 transition-opacity" />
                                  {post!.image_urls.length > 1 && (
                                    <span className="absolute bottom-0 right-0 bg-black/70 text-white text-[9px] px-1 rounded-tl">
                                      +{post!.image_urls.length - 1}
                                    </span>
                                  )}
                                </span>
                                <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${meta!.className}`}>
                                  {t(meta!.th, meta!.en, meta!.zh)}
                                </span>
                                <span className="text-[10px] text-[#9CA3AF] tabular-nums">{fmtTime(post!.updated_at)}</span>
                              </button>
                            ) : (
                              <div className="flex flex-col items-center gap-1">
                                <label
                                  tabIndex={0}
                                  onMouseEnter={() => setHoveredCell(cellKey)}
                                  onMouseLeave={() => setHoveredCell((k) => (k === cellKey ? null : k))}
                                  onDragOver={(e) => {
                                    e.preventDefault();
                                    setDragOverCell(cellKey);
                                  }}
                                  onDragLeave={() => setDragOverCell((k) => (k === cellKey ? null : k))}
                                  onDrop={(e) => {
                                    e.preventDefault();
                                    setDragOverCell((k) => (k === cellKey ? null : k));
                                    const file = e.dataTransfer.files?.[0];
                                    if (file) addImageToCell(emp.id, platform.key, file);
                                  }}
                                  title={t("วางเมาส์ไว้ตรงนี้แล้วกด Ctrl+V เพื่อแปะรูปได้เลย", "Hover here and press Ctrl+V to paste an image", "鼠标悬停在此处并按 Ctrl+V 粘贴图片")}
                                  className="w-full flex flex-col items-center gap-1 cursor-pointer group mx-auto focus:outline-none"
                                >
                                  <span
                                    className={`relative w-16 h-16 rounded-lg border border-dashed flex items-center justify-center transition-colors mx-auto ${
                                      dragOverCell === cellKey
                                        ? "border-[#C8102E] border-2 bg-[#C8102E]/5"
                                        : "border-[#E8E5E0] bg-[#FAF7F2] group-hover:border-[#C8102E] group-hover:bg-white"
                                    }`}
                                  >
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      disabled={isUploading}
                                      onChange={(e) => {
                                        if (e.target.files?.[0]) addImageToCell(emp.id, platform.key, e.target.files[0]);
                                        e.target.value = "";
                                      }}
                                    />
                                    {isUploading ? <Loader2 size={16} className="animate-spin text-[#9CA3AF]" /> : <Plus size={18} className="text-[#C8C5BE]" />}
                                  </span>
                                  <span className="text-[10px] text-[#9CA3AF]">{t("ยังไม่โพสต์", "Not posted", "未发布")}</span>
                                </label>
                                <button
                                  type="button"
                                  onClick={() => openLinkDialog(emp.id, platform.key)}
                                  className="inline-flex items-center gap-0.5 text-[10px] text-[#9CA3AF] hover:text-[#C8102E] transition-colors"
                                >
                                  <Link2 size={9} />
                                  {t("แปะลิงก์", "Paste link", "粘贴链接")}
                                </button>
                              </div>
                            )}
                          </td>
                        );
                      })}
                      <td className="p-3 text-center">
                        <p className="text-sm font-semibold text-[#1A1A1A] tabular-nums">{postedCount} / {PLATFORMS.length}</p>
                        <div className="h-1.5 w-full bg-[#E8E5E0] rounded-full overflow-hidden mt-1.5">
                          <div
                            className={`h-full rounded-full ${pct === 100 ? "bg-emerald-500" : pct > 0 ? "bg-blue-500" : "bg-[#E8E5E0]"}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center justify-center gap-1">
                          <Button size="icon-sm" variant="ghost" onClick={() => startEdit(emp)} aria-label={t("แก้ไข", "Edit", "编辑")}>
                            <Pencil size={13} className="text-[#6B6B6B]" />
                          </Button>
                          <Button size="icon-sm" variant="ghost" onClick={() => removeEmployee(emp)} aria-label={t("ลบพนักงาน", "Remove employee", "移除员工")}>
                            <Trash2 size={13} className="text-red-400" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}

        <div className="flex items-center justify-between gap-3 flex-wrap p-3 border-t border-[#E8E5E0]">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
              <Input
                className="h-8 pl-7 text-xs w-48"
                placeholder={t("ค้นหาชื่อพนักงาน...", "Search employee name...", "搜索员工姓名...")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setStatusFilter(f.key)}
                className={`h-8 px-3 rounded-lg text-xs font-medium transition-colors ${
                  statusFilter === f.key ? "bg-[#C8102E] text-white" : "bg-[#F0EDE6] text-[#6B6B6B] hover:bg-[#E8E5E0]"
                }`}
              >
                {t(f.th, f.en, f.zh)}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3 bg-[#FAF7F2] rounded-lg px-3 py-2">
            <div>
              <p className="text-[10px] text-[#9CA3AF]">
                {rangeKey === "1d" ? t("สรุปรวมวันนี้", "Today's total", "今日总计") : t("สรุปรวมช่วงนี้", "Total for period", "所选期间总计")}
              </p>
              <p className="text-base font-bold text-[#1A1A1A] tabular-nums">{periodOverall.posted} / {periodOverall.total}</p>
            </div>
            <div className="w-24">
              <div className="h-1.5 w-full bg-[#E8E5E0] rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${periodOverall.pct === 100 ? "bg-emerald-500" : "bg-blue-500"}`} style={{ width: `${periodOverall.pct}%` }} />
              </div>
              <p className="text-[10px] text-[#9CA3AF] mt-0.5 text-right tabular-nums">{periodOverall.pct}%</p>
            </div>
          </div>
        </div>
      </div>

      {/* Add employee */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("เพิ่มแถวพนักงาน", "Add Employee Row", "添加员工行")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-[#6B6B6B]">{t("ชื่อ", "Name", "姓名")}</label>
              <Input className="mt-1" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t("เช่น กมล", "e.g. Kamol", "例如：Kamol")} autoFocus />
            </div>
            <div>
              <label className="text-xs text-[#6B6B6B]">{t("แผนก/ตำแหน่ง", "Department / Role", "部门/职位")}</label>
              <Input className="mt-1" value={newRole} onChange={(e) => setNewRole(e.target.value)} placeholder={t("เช่น ฝ่ายขาย", "e.g. Sales", "例如：销售部")} />
            </div>
            <Button className="w-full" disabled={addingEmployee || !newName.trim()} onClick={addEmployee}>
              {addingEmployee ? <Loader2 size={14} className="mr-1.5 animate-spin" /> : <Plus size={14} className="mr-1.5" />}
              {t("เพิ่ม", "Add", "添加")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Paste / edit post link */}
      <Dialog open={!!linkDialog} onOpenChange={(v) => !v && setLinkDialog(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {linkDialog &&
                `${employees.find((e) => e.id === linkDialog.employeeId)?.name ?? ""} · ${
                  PLATFORMS.find((p) => p.key === linkDialog.platform)?.label ?? ""
                }`}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-[#6B6B6B]">{t("URL ลิงก์โพสต์", "Post link URL", "帖子链接")}</label>
              <Input
                className="mt-1"
                value={linkInput}
                onChange={(e) => {
                  setLinkInput(e.target.value);
                  setLinkError("");
                }}
                placeholder="https://www.facebook.com/..."
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveLink();
                }}
              />
              {linkError && <p className="text-xs text-red-500 mt-1.5">{linkError}</p>}
            </div>
            <div className="flex items-center justify-between gap-2">
              {postByCell.get(`${linkDialog?.employeeId}-${linkDialog?.platform}`)?.post_url ? (
                <Button variant="ghost" className="text-red-500 hover:text-red-600" onClick={deleteLink} disabled={savingLink}>
                  {t("ลบลิงก์", "Remove link", "删除链接")}
                </Button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <Button variant="outline" onClick={() => setLinkDialog(null)} disabled={savingLink}>
                  {t("ยกเลิก", "Cancel", "取消")}
                </Button>
                <Button onClick={saveLink} disabled={savingLink || !linkInput.trim()}>
                  {savingLink ? <Loader2 size={14} className="mr-1.5 animate-spin" /> : null}
                  {t("บันทึก", "Save", "保存")}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Cell detail — photos + status */}
      <Dialog open={!!cellDialog} onOpenChange={(v) => !v && setCellDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {cellDialogEmployee?.name} · {cellDialogPlatform?.label}
            </DialogTitle>
          </DialogHeader>
          {cellDialogPost && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => toggleStatus(cellDialogPost)}
                className={`text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_META[cellDialogPost.status].className}`}
              >
                {t(STATUS_META[cellDialogPost.status].th, STATUS_META[cellDialogPost.status].en, STATUS_META[cellDialogPost.status].zh)}
                {" · "}
                {t("กดเพื่อเปลี่ยนสถานะ", "tap to toggle", "点击切换")}
              </button>
              <div className="grid grid-cols-3 gap-2">
                {cellDialogPost.image_urls.map((url) => (
                  <div key={url} className="relative aspect-square rounded-lg overflow-hidden border border-[#E8E5E0] group">
                    <a href={url} target="_blank" rel="noreferrer" className="block w-full h-full relative">
                      <Image src={url} alt="" fill sizes="120px" className="object-cover" />
                    </a>
                    <button
                      type="button"
                      onClick={() => removeImageFromCell(cellDialogPost, url)}
                      aria-label={t("ลบรูป", "Remove photo", "删除图片")}
                      className="absolute top-1 right-1 bg-black/60 text-white w-5 h-5 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X size={11} />
                    </button>
                  </div>
                ))}
                <label
                  tabIndex={0}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverCell("__dialog__");
                  }}
                  onDragLeave={() => setDragOverCell((k) => (k === "__dialog__" ? null : k))}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverCell((k) => (k === "__dialog__" ? null : k));
                    const file = e.dataTransfer.files?.[0];
                    if (file && cellDialog) addImageToCell(cellDialog.employeeId, cellDialog.platform, file);
                  }}
                  title={t("กด Ctrl+V เพื่อแปะรูปได้เลย", "Press Ctrl+V to paste an image", "按 Ctrl+V 粘贴图片")}
                  className={`relative aspect-square rounded-lg border border-dashed flex items-center justify-center cursor-pointer transition-colors focus:outline-none ${
                    dragOverCell === "__dialog__" ? "border-[#C8102E] border-2 bg-[#C8102E]/5" : "border-[#E8E5E0] hover:border-[#C8102E] hover:bg-[#FAF7F2]"
                  }`}
                >
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.[0] && cellDialog) addImageToCell(cellDialog.employeeId, cellDialog.platform, e.target.files[0]);
                      e.target.value = "";
                    }}
                  />
                  {uploadingCell === `${cellDialog?.employeeId}-${cellDialog?.platform}` ? (
                    <Loader2 size={16} className="animate-spin text-[#9CA3AF]" />
                  ) : (
                    <Plus size={18} className="text-[#C8C5BE]" />
                  )}
                </label>
              </div>
            </div>
          )}
          {!cellDialogPost && (
            <p className="text-sm text-[#9CA3AF] text-center py-4">
              <ImageOff size={20} className="mx-auto mb-2" />
              {t("ยังไม่มีรูป", "No photos yet", "暂无照片")}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
