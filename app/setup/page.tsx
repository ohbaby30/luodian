import Link from "next/link";
import SetupForm from "@/components/SetupForm";
import { SourceLink } from "@/components/Ui";

export default function SetupPage() {
  return (
    <main className="shell page-enter">
      <div className="mx-auto max-w-lg pt-8 sm:pt-14">
        <div className="door-header mb-8">
          <Link href="/" className="brand">
            <span className="brand-mark" aria-hidden="true" />
            <span className="brand-word">落点</span>
          </Link>
          <SourceLink />
        </div>
        <h1 className="display-title mb-6 text-2xl sm:text-3xl">初始化落点</h1>
        <SetupForm />
      </div>
    </main>
  );
}
