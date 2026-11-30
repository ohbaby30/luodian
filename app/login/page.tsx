import Link from "next/link";
import LoginForm from "@/components/LoginForm";
import { SourceLink } from "@/components/Ui";

export default function LoginPage() {
  return (
    <main className="shell page-enter">
      <div className="mx-auto max-w-sm pt-16 sm:pt-24">
        <div className="door-header mb-10">
          <Link href="/" className="brand">
            <span className="brand-mark" aria-hidden="true" />
            <span className="brand-word">落点</span>
          </Link>
          <SourceLink />
        </div>
        <h1 className="display-title mb-6 text-2xl sm:text-3xl">登录工作台</h1>
        <LoginForm />
      </div>
    </main>
  );
}
