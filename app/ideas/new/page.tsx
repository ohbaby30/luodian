import AppShell from "@/components/AppShell";
import NewIdeaForm from "@/components/NewIdeaForm";

export default function NewIdeaPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl">
        <h1 className="display-title mb-5 text-2xl">新想法</h1>
        <NewIdeaForm />
      </div>
    </AppShell>
  );
}
