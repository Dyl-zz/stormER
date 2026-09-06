import { EmptyState } from "./ui/EmptyState";
import { APP_COPY } from "./copy/states";

export default function App() {
  return (
    <main className="app-shell">
      <aside className="rail" aria-label="Primary navigation">
        <div className="brand-mark">RC</div>
        <div className="rail-section">
          <span className="eyebrow">Workspace</span>
          <div className="rail-item rail-item-active">{APP_COPY.documents}</div>
        </div>
      </aside>
      <section className="workspace">
        <header className="topbar">
          <div>
            <span className="eyebrow">Modular Research Canvas</span>
            <h1>{APP_COPY.workspaceTitle}</h1>
          </div>
          <span className="status-note">{APP_COPY.darkMode}</span>
        </header>
        <div className="workspace-empty">
          <EmptyState title={APP_COPY.emptyTitle} detail={APP_COPY.emptyDetail} />
        </div>
      </section>
    </main>
  );
}
