"use client";

/*
  COMPANY PAGE
    not in a company  create one, or join with a code
    member            see which company they are in, and leave
    manager           join code, completion report, member table, CSV export
  The server decides who may see what (Backend/orgs.py).
*/

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CyberShell from "@/components/layout/CyberShell";
import { TerminalHeader } from "@/components/ui/CyberInteractive";
import { API_BASE_URL } from "@/lib/api";
import { useI18n, type TranslationKey } from "@/lib/i18n";
import { serverText } from "@/lib/serverText";

const MONO = { fontFamily: "var(--font-mono), ui-monospace, monospace" };
const CARD = "rounded-2xl border border-white/10 bg-[#0c0e22]/90 p-5 sm:p-6";
const INPUT = "mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none";
const BUTTON = "rounded-lg border border-cyan-300/50 bg-cyan-300/10 px-4 py-2 text-sm font-bold text-cyan-100 transition hover:bg-cyan-300/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:opacity-50";

const REALM_KEYS: Record<number, TranslationKey> = {
  1: "profile.module.vault", 2: "profile.module.phish", 3: "profile.module.social", 4: "profile.module.ai", 6: "profile.module.work",
};

type Org = { name: string; role: "member" | "manager"; department: string | null; join_code: string | null };
type Member = {
  id: number; username: string; email: string | null; department: string | null; role: "member" | "manager";
  levels_done: number; levels_total: number; finished: boolean; last_completed_at: string | null;
};
type Report = {
  members: Member[];
  completion: number;
  realms: { module: number; completion: number }[];
  departments: { name: string | null; members: number; completion: number; weakest_module: number }[];
};

/* One labelled bar. Length and the written number say the same thing, so colour carries no meaning. */
function Bar({ label, value, detail }: { label: string; value: number; detail?: string }) {
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-slate-200">{label}{detail && <span className="ms-2 text-xs text-slate-400">{detail}</span>}</span>
        <span className="font-bold tabular-nums text-white">{value}%</span>
      </div>
      <div className="mt-1 h-2 rounded bg-white/10" aria-hidden="true">
        <div className="h-full rounded bg-cyan-400" style={{ width: `${value}%` }} />
      </div>
    </li>
  );
}

export default function CompanyPage() {
  const { locale, t } = useI18n();
  const router = useRouter();
  const tx = useCallback((en: string, ar: string) => (locale === "ar" ? ar : en), [locale]);
  const [org, setOrg] = useState<Org | null | undefined>(undefined);   // undefined = still loading
  const [report, setReport] = useState<Report | null>(null);
  const [notice, setNotice] = useState<{ good: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [department, setDepartment] = useState("");

  const call = useCallback(async (path: string, method = "GET", body?: object): Promise<Response> => {
    const res = await fetch(`${API_BASE_URL}/api${path}`, {
      method,
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body && JSON.stringify(body),
    });
    if (res.status === 401) router.push("/login");
    if (!res.ok) throw new Error(serverText((await res.json().catch(() => ({}))).detail, locale, tx("That did not work. Try again.", "لم ينجح ذلك. حاول مجددًا.")));
    return res;
  }, [locale, router, tx]);

  const load = useCallback(async () => {
    const next: Org | null = (await (await call("/org")).json()).org;
    setReport(next?.role === "manager" ? await (await call("/org/report")).json() : null);
    setOrg(next);
  }, [call]);

  useEffect(() => {
    if (!localStorage.getItem("token")) { router.push("/login"); return; }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load() only sets state after the network answers
    load().catch((e: Error) => { setNotice({ good: false, text: e.message }); });
  }, [load, router]);

  /* Every button: do the work, reload, and say what happened. */
  async function act(work: () => Promise<unknown>, done: string) {
    setBusy(true);
    setNotice(null);
    try {
      await work();
      await load();
      setNotice({ good: true, text: done });
    } catch (e) {
      setNotice({ good: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  }

  async function downloadCsv() {
    const url = URL.createObjectURL(await (await call("/org/report.csv")).blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = "cyberguard-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  const leave = () => {
    if (window.confirm(tx("Leave this company? Your progress stays with you.", "هل تريد مغادرة الشركة؟ سيبقى تقدّمك معك."))) {
      act(() => call("/org/leave", "POST"), tx("You left the company.", "غادرت الشركة."));
    }
  };
  const finished = report?.members.filter((m) => m.finished).length ?? 0;
  const noDepartment = tx("No department", "بلا قسم");

  return (
    <CyberShell variant="app" accent="cyan">
      <TerminalHeader
        title={tx("company", "الشركة")} status="ONLINE" statusLabel={t("profile.online")} statusPrefix={t("terminal.statusPrefix")}
        clearance={t("profile.agentClearance")} clearancePrefix={t("terminal.clearancePrefix")}
        right={<Link href="/map" className="me-24 rounded-full border border-cyan-300/40 px-3 py-1 text-[11px] font-bold text-cyan-100 hover:border-cyan-200" style={MONO}>{t("nav.map")}</Link>}
      />
      <div className="mt-6 space-y-5 text-slate-200">
        {notice && (
          <p role={notice.good ? "status" : "alert"} className={`rounded-lg border px-4 py-3 text-sm ${notice.good ? "border-emerald-400/50 bg-emerald-400/10 text-emerald-200" : "border-red-400/50 bg-red-400/10 text-red-200"}`}>
            {notice.good ? "✔ " : "✖ "}{notice.text}
          </p>
        )}

        {org === undefined && !notice && <p className="animate-pulse text-cyan-200">{tx("Loading…", "جارٍ التحميل…")}</p>}

        {org === null && (
          <div className="grid gap-5 md:grid-cols-2">
            <form className={CARD} onSubmit={(e) => { e.preventDefault(); act(() => call("/org/join", "POST", { code, department }), tx("Welcome to the team!", "أهلًا بك في الفريق!")); }}>
              <h1 className="text-lg font-bold text-white">{tx("Join your company", "انضم إلى شركتك")}</h1>
              <p className="mt-1 text-sm text-slate-400">{tx("Your manager has a 10-letter code.", "لدى مديرك رمز من 10 خانات.")}</p>
              <label className="mt-4 block text-sm">{tx("Code", "الرمز")}
                <input required value={code} onChange={(e) => setCode(e.target.value)} maxLength={20} autoComplete="off" dir="ltr" className={INPUT + " uppercase tracking-[0.2em]"} />
              </label>
              <label className="mt-3 block text-sm">{tx("Department (optional)", "القسم (اختياري)")}
                <input value={department} onChange={(e) => setDepartment(e.target.value)} maxLength={60} className={INPUT} />
              </label>
              <p className="mt-3 rounded-lg bg-white/5 p-3 text-xs text-slate-300">
                {tx("Managers will see your username, email, department and which levels you finished. They never see your chats or your answers.", "سيرى المديرون اسم المستخدم وبريدك وقسمك والمستويات التي أنهيتها، ولن يروا محادثاتك أو إجاباتك أبدًا.")}
              </p>
              <button type="submit" disabled={busy} className={BUTTON + " mt-4"}>{tx("Join", "انضم")}</button>
            </form>

            <form className={CARD} onSubmit={(e) => { e.preventDefault(); act(() => call("/org", "POST", { name }), tx("Your company is ready. Share the code with your team.", "شركتك جاهزة. شارك الرمز مع فريقك.")); }}>
              <h2 className="text-lg font-bold text-white">{tx("Train your team", "درّب فريقك")}</h2>
              <p className="mt-1 text-sm text-slate-400">{tx("Create a company, share one code, and follow everyone's progress.", "أنشئ شركة، وشارك رمزًا واحدًا، وتابع تقدّم الجميع.")}</p>
              <label className="mt-4 block text-sm">{tx("Company name", "اسم الشركة")}
                <input required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
              </label>
              <button type="submit" disabled={busy} className={BUTTON + " mt-4"}>{tx("Create company", "أنشئ الشركة")}</button>
            </form>
          </div>
        )}

        {org && (
          <section className={CARD + " flex flex-wrap items-center justify-between gap-4"}>
            <div>
              <h1 className="text-2xl font-bold text-white">{org.name}</h1>
              <p className="text-sm text-slate-400">
                {org.role === "manager" ? tx("You are a manager", "أنت مدير") : tx("You are a member", "أنت عضو")}{org.department && ` · ${org.department}`}
              </p>
            </div>
            {org.join_code && (
              <div className="rounded-xl border border-cyan-300/30 bg-cyan-300/5 px-4 py-2 text-center">
                <p className="text-xs text-slate-400">{tx("Join code", "رمز الانضمام")}</p>
                <p className="select-all text-xl font-bold tracking-[0.2em] text-cyan-200" dir="ltr" style={MONO}>{org.join_code}</p>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {org.join_code && <button type="button" disabled={busy} className={BUTTON} onClick={() => act(() => call("/org/code", "POST"), tx("New code ready. The old one no longer works.", "الرمز الجديد جاهز، ولم يعد القديم يعمل."))}>{tx("New code", "رمز جديد")}</button>}
              <button type="button" disabled={busy} className={BUTTON} onClick={leave}>{tx("Leave", "مغادرة")}</button>
            </div>
          </section>
        )}

        {report && (
          <>
            <dl className="grid gap-4 sm:grid-cols-3">
              {[
                [tx("People", "الأشخاص"), String(report.members.length)],
                [tx("Training completed", "نسبة إنجاز التدريب"), `${report.completion}%`],
                [tx("Finished everything", "أنهوا كل المستويات"), `${finished} / ${report.members.length}`],
              ].map(([label, value]) => (
                <div key={label} className={CARD}><dt className="text-sm text-slate-400">{label}</dt><dd className="mt-1 text-3xl font-bold text-white"><span dir="ltr">{value}</span></dd></div>
              ))}
            </dl>

            <div className="grid gap-5 md:grid-cols-2">
              <section className={CARD}>
                <h2 className="font-bold text-white">{tx("Completion by topic", "الإنجاز حسب الموضوع")}</h2>
                <ul className="mt-4 space-y-3">
                  {report.realms.map((r) => <Bar key={r.module} label={t(REALM_KEYS[r.module])} value={r.completion} />)}
                </ul>
              </section>
              <section className={CARD}>
                <h2 className="font-bold text-white">{tx("Completion by department", "الإنجاز حسب القسم")}</h2>
                <ul className="mt-4 space-y-3">
                  {report.departments.map((d) => (
                    <Bar key={d.name ?? ""} label={d.name ?? noDepartment} value={d.completion}
                      detail={d.completion < 100 ? `${tx("Next to train:", "التدريب التالي:")} ${t(REALM_KEYS[d.weakest_module])}` : undefined} />
                  ))}
                </ul>
              </section>
            </div>

            <section className={CARD}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-bold text-white">{tx("People", "الأشخاص")}</h2>
                <button type="button" disabled={busy} className={BUTTON} onClick={() => act(downloadCsv, tx("Report downloaded.", "تم تنزيل التقرير."))}>{tx("Download report (CSV)", "تنزيل التقرير (CSV)")}</button>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[640px] text-start text-sm">
                  <thead className="text-slate-400">
                    <tr>{[tx("Name", "الاسم"), tx("Department", "القسم"), tx("Levels", "المستويات"), tx("Last finished", "آخر إنجاز"), ""].map((h, i) => <th key={i} scope="col" className="px-2 py-2 text-start font-normal">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {report.members.map((m) => (
                      <tr key={m.id} className="border-t border-white/10">
                        <td className="px-2 py-2"><bdi className="font-bold text-white">{m.username}</bdi>{m.role === "manager" && <span className="ms-2 text-xs text-cyan-200">{tx("manager", "مدير")}</span>}<br /><bdi className="break-all text-xs text-slate-400">{m.email}</bdi></td>
                        <td className="px-2 py-2">
                          <input defaultValue={m.department ?? ""} maxLength={60} placeholder={noDepartment} aria-label={`${tx("Department of", "قسم")} ${m.username}`}
                            className="w-36 rounded border border-transparent bg-transparent px-2 py-1 hover:border-white/20 focus:border-cyan-400 focus:outline-none"
                            onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                            onBlur={(e) => { const next = e.target.value.trim(); if (next !== (m.department ?? "")) act(() => call(`/org/members/${m.id}`, "PATCH", { department: next }), tx("Saved.", "تم الحفظ.")); }} />
                        </td>
                        <td className="whitespace-nowrap px-2 py-2 tabular-nums">{m.finished && "✔ "}<span dir="ltr">{m.levels_done} / {m.levels_total}</span></td>
                        <td className="px-2 py-2">{m.last_completed_at ? new Date(m.last_completed_at + "Z").toLocaleDateString(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB") : "–"}</td>
                        <td className="whitespace-nowrap px-2 py-2 text-end text-xs">
                          <button type="button" disabled={busy} className="rounded px-2 py-1 text-cyan-200 hover:underline" onClick={() => act(() => call(`/org/members/${m.id}`, "PATCH", { role: m.role === "manager" ? "member" : "manager" }), tx("Saved.", "تم الحفظ."))}>
                            {m.role === "manager" ? tx("Make member", "اجعله عضوًا") : tx("Make manager", "اجعله مديرًا")}
                          </button>
                          <button type="button" disabled={busy} className="rounded px-2 py-1 text-red-300 hover:underline"
                            onClick={() => { if (window.confirm(tx(`Remove ${m.username} from the company?`, `هل تريد إزالة ${m.username} من الشركة؟`))) act(() => call(`/org/members/${m.id}`, "DELETE"), tx("Removed.", "تمت الإزالة.")); }}>
                            {tx("Remove", "إزالة")}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </CyberShell>
  );
}
