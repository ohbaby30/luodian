export type HomeIdea = {
  id: string;
  archivedAt?: string | null;
  status?: string;
};

export function isClosedIdea(idea: HomeIdea): boolean {
  return idea.status === "finalized";
}

export function groupIdeas<T extends HomeIdea>(ideas: T[]): { open: T[]; closed: T[] } {
  const visibleIdeas = ideas.filter((idea) => idea.status !== "archived" && !idea.archivedAt);
  return {
    open: visibleIdeas.filter((idea) => !isClosedIdea(idea)),
    closed: visibleIdeas.filter(isClosedIdea),
  };
}

export function groupKanbanIdeas<T extends HomeIdea>(ideas: T[]): { draft: T[]; active: T[]; finalized: T[] } {
  const visibleIdeas = ideas.filter((idea) => idea.status !== "archived" && !idea.archivedAt);
  const draft: T[] = [];
  const active: T[] = [];
  const finalized: T[] = [];

  for (const idea of visibleIdeas) {
    if (idea.status === "draft") draft.push(idea);
    else if (idea.status === "finalized") finalized.push(idea);
    else active.push(idea);
  }

  return { draft, active, finalized };
}
