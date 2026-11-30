"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ErrorNotice, SourceLink } from "./Ui";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [logoutError, setLogoutError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        setLogoutError("退出登录失败，当前会话仍可能有效，请稍后重试。");
        return;
      }
      router.push("/login");
      router.refresh();
    } catch {
      setLogoutError("退出登录失败，当前会话仍可能有效，请检查网络后重试。");
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <main className={`shell ${pathname === "/" ? "page-enter" : ""}`}>
      <div className="shell-inner">
        <header className="topbar">
          <Link href="/" className="brand">
            <span className="brand-mark">落</span>
            <span><span className="brand-word">落点</span><span className="brand-note ml-3">把想法推进到可验证的结果</span></span>
          </Link>
          <nav className="flex items-center gap-1" aria-label="主导航">
            <Link className={`nav-link ${pathname === "/" ? "active" : ""}`} href="/">想法</Link>
            <Link className={`nav-link ${pathname.startsWith("/settings") ? "active" : ""}`} href="/settings">设置</Link>
            <Link className={`nav-link ${pathname.startsWith("/archived") ? "active" : ""}`} href="/archived">已归档</Link>
            <SourceLink />
            <button className="nav-link" disabled={loggingOut} onClick={logout}>{loggingOut ? "退出中…" : "退出"}</button>
          </nav>
        </header>
        {logoutError && <div className="mb-6"><ErrorNotice message={logoutError} /></div>}
        {children}
      </div>
    </main>
  );
}
