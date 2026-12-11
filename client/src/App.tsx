import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, Bell, CalendarDays, Check, CheckCheck, ClipboardList,
  Copy, FileText, Home as HomeIcon, LayoutGrid, LogOut, MapPin,
  Megaphone, Plus, RefreshCw, Search, Sparkles, Users, UsersRound,
  XCircle,
} from "lucide-react";
import { api, getToken, setToken, type AuditEntry, type Draft, type Task, type TaskKind, type User } from "./api";

// Nome do condomínio: o Figma usa "Residencial Exemplo", mas o seed do
// backend usa "Condomínio Parque das Flores" — o frontend usa o do backend.
const CONDO = "Condomínio Parque das Flores";

type View = "home" | "detail" | "create" | "ai" | "report" | "audit";
type Filter = "todos" | "aberta" | "em_andamento" | "concluida";

const KIND_LABEL: Record<TaskKind, string> = {
  limpeza: "Limpeza",
  arrecadacao: "Arrecadação",
  reparo: "Reparo",
  ajuda: "Ajuda a vizinho",
  outro: "Outro",
};
const STATUS_LABEL: Record<string, string> = {
  aberta: "Aberto",
  em_andamento: "Em andamento",
  concluida: "Concluído",
  cancelada: "Cancelado",
};
const STATUS_PILL: Record<string, string> = {
  aberta: "pill-open",
  em_andamento: "pill-progress",
  concluida: "pill-done",
  cancelada: "pill-done",
};

const DEMO_ACCOUNTS = [
  { email: "sindica@demo.local", label: "Ana Síndica", role: "Síndica" },
  { email: "bruno@demo.local", label: "Bruno Morador", role: "Morador" },
  { email: "carla@demo.local", label: "Carla Moradora", role: "Moradora" },
];

export function fmtDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" })
    + " • " + d.toLocaleTimeString("pt-BR", { hour: "numeric", minute: "2-digit" }).replace(":", "h").replace(/h\d+$/, "h");
}

function initials(id: number, me?: User) {
  if (me && me.id === id) return me.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return `V${id}`;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<View>("home");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>("todos");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Rascunho do formulário de criação: vive no App para sobreviver a
  // navegação e a erros — nada do que foi digitado é perdido.
  const [form, setForm] = useState({
    title: "", description: "", kind: "limpeza" as TaskKind,
    place: "", date: "", peopleNeeded: 4,
  });
  const [reportText, setReportText] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftTab, setDraftTab] = useState<"notice" | "rota" | "minutes">("notice");
  const [audit, setAudit] = useState<AuditEntry[]>([]);

  const selected = useMemo(
    () => tasks.find((t) => t.id === selectedId) ?? null,
    [tasks, selectedId],
  );

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTasks(await api.tasks());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível carregar os mutirões.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Sessão restaurada do token salvo.
  useEffect(() => {
    if (!getToken()) return;
    setLoading(true);
    api.me()
      .then((u) => { setUser(u); return loadTasks(); })
      .catch(() => { setToken(null); setLoading(false); });
  }, [loadTasks]);

  async function doLogin(email: string, password: string) {
    setBusy(true);
    setError(null);
    try {
      const { token, user: u } = await api.login(email, password);
      setToken(token);
      setUser(u);
      setView("home");
      await loadTasks();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha no login.");
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    setToken(null);
    setUser(null);
    setTasks([]);
    setView("home");
    setSelectedId(null);
  }

  function go(view: View, taskId?: number) {
    setNotice(null);
    setError(null);
    if (taskId !== undefined) setSelectedId(taskId);
    setView(view);
  }

  async function refreshTask(id: number) {
    const all = await api.tasks();
    setTasks(all);
    return all.find((t) => t.id === id);
  }

  async function handleVolunteer(task: Task) {
    setBusy(true);
    try {
      await api.volunteer(task.id);
      await refreshTask(task.id);
      setNotice("Você está dentro! Confirme sua presença quando chegar o dia.");
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível se inscrever."); }
    finally { setBusy(false); }
  }

  async function handleConfirm(task: Task) {
    setBusy(true);
    try {
      await api.confirm(task.id);
      await refreshTask(task.id);
      setNotice("Presença confirmada. Até lá!");
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível confirmar presença."); }
    finally { setBusy(false); }
  }

  async function handleAttend(task: Task, userId: number) {
    setBusy(true);
    try {
      await api.attend(task.id, userId);
      await refreshTask(task.id);
      setNotice("Presença registrada.");
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível registrar presença."); }
    finally { setBusy(false); }
  }

  async function handleAiDraft(task: Task) {
    setBusy(true);
    setError(null);
    try {
      const d = await api.aiDraft(task.id);
      setDraft(d);
      setDraftTab("notice");
      go("ai", task.id);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível gerar o rascunho."); }
    finally { setBusy(false); }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const iso = new Date(form.date).toISOString();
      const { id } = await api.createTask({
        title: form.title.trim(),
        description: form.description.trim(),
        kind: form.kind,
        place: form.place.trim(),
        date: iso,
        peopleNeeded: form.peopleNeeded,
      });
      setForm({ title: "", description: "", kind: "limpeza", place: "", date: "", peopleNeeded: 4 });
      await loadTasks();
      setNotice("Mutirão criado! Agora convide os vizinhos.");
      go("detail", id);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível criar o mutirão."); }
    finally { setBusy(false); }
  }

  async function handleClose(task: Task) {
    setBusy(true);
    setError(null);
    try {
      const res = await api.close(task.id, reportText.trim());
      await refreshTask(task.id);
      setNotice(
        `Mutirão encerrado: ${res.report.volunteersAttended} de ${res.report.volunteersSignedUp} voluntários compareceram.`,
      );
      go("report", task.id);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível encerrar o mutirão."); }
    finally { setBusy(false); }
  }

  async function loadAudit() {
    setLoading(true);
    setError(null);
    try { setAudit(await api.audit()); } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível carregar a auditoria.");
    } finally { setLoading(false); }
  }

  const filtered = tasks.filter((t) => {
    if (filter !== "todos" && t.status !== filter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!`${t.title} ${t.description} ${t.place}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });
  const needsYou = tasks.filter((t) => t.status === "aberta" && !t.volunteers.some((v) => v.user_id === user?.id)).length;

  if (!user) return <Login onLogin={doLogin} busy={busy} error={error} onRetry={() => setError(null)} />;

  return (
    <div className="shell">
      <header className="topnav">
        <div className="topnav-inner">
          <span className="brand"><UsersRound size={22} /> Mutirão</span>
          <nav>
            <button className={view === "home" ? "active" : ""} onClick={() => go("home")}>Mural</button>
            <button className={view === "create" ? "active" : ""} onClick={() => go("create")}>Criar</button>
            {user.role === "sindico" && (
              <button className={view === "audit" ? "active" : ""} onClick={() => { go("audit"); loadAudit(); }}>Auditoria</button>
            )}
          </nav>
          <span className="who">{user.name} · {user.role === "sindico" ? "Síndica" : "Morador(a)"}</span>
          <button className="btn-ghost" style={{ color: "#fff" }} onClick={logout} aria-label="Sair">
            <LogOut size={20} />
          </button>
        </div>
      </header>

      {view === "home" && (
        <>
          <div className="hero">
            <h1>Olá, {user.name.split(" ")[0]}</h1>
            <p>{CONDO} • {user.role === "sindico" ? "Síndica" : "Morador(a)"}</p>
            <p className="sub">{tasks.length} mutirões esta semana • {needsYou} precisam de você</p>
          </div>
          <main className="container">
            {notice && <div className="panel" role="status" style={{ borderColor: "#a7d8c8", background: "#eaf6f1" }}><p>{notice}</p></div>}
            {error && <ErrorBox message={error} onRetry={loadTasks} />}
            <div className="search-wrap">
              <Search size={20} />
              <input className="search" type="search" placeholder="Buscar mutirão…" value={search}
                onChange={(e) => setSearch(e.target.value)} aria-label="Buscar mutirão" />
            </div>
            <div className="chips" role="tablist" aria-label="Filtrar por status">
              {(["todos", "aberta", "em_andamento", "concluida"] as Filter[]).map((f) => (
                <button key={f} role="tab" aria-selected={filter === f}
                  className={`chip ${filter === f ? "active" : ""}`} onClick={() => setFilter(f)}>
                  {f === "todos" ? "Todos" : STATUS_LABEL[f]}
                </button>
              ))}
            </div>
            {loading ? (
              <div className="grid" aria-busy="true">
                <div className="skeleton" /><div className="skeleton" /><div className="skeleton" />
              </div>
            ) : filtered.length === 0 ? (
              <EmptyState
                hasAny={tasks.length > 0}
                onCreate={() => go("create")}
                onShowDone={() => setFilter("concluida")}
              />
            ) : (
              <div className="grid">
                {filtered.map((t) => (
                  <TaskCard key={t.id} task={t} me={user} onOpen={() => go("detail", t.id)} />
                ))}
              </div>
            )}
            <p className="footer-note">{CONDO} · dados fictícios de demonstração</p>
          </main>
        </>
      )}

      {view === "detail" && selected && (
        <main className="container">
          <button className="backlink" onClick={() => go("home")}><ArrowLeft size={20} /> Voltar</button>
          {notice && <div className="panel" role="status" style={{ borderColor: "#a7d8c8", background: "#eaf6f1" }}><p>{notice}</p></div>}
          {error && <ErrorBox message={error} onRetry={() => refreshTask(selected.id)} />}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
            <h1 style={{ fontSize: 21, margin: "8px 0 12px", flex: 1 }}>{selected.title}</h1>
            <span className={`pill ${STATUS_PILL[selected.status]}`}>{STATUS_LABEL[selected.status]}</span>
          </div>
          <div className="panel">
            <div style={{ display: "grid", gap: 10 }}>
              <div className="kv"><CalendarDays size={20} /><span><strong>{fmtDate(selected.date)}</strong></span></div>
              <div className="kv"><MapPin size={20} /><span><strong>{selected.place}</strong> · {CONDO}</span></div>
              <div className="kv"><Users size={20} /><span><strong>{selected.volunteers.length} de {selected.people_needed} vagas</strong> preenchidas · {KIND_LABEL[selected.kind]}</span></div>
            </div>
            <div className="progress-row" style={{ marginTop: 16 }}>
              <div className="progress"><div style={{ width: `${Math.min(100, (selected.volunteers.length / selected.people_needed) * 100)}%` }} /></div>
              <span>{selected.volunteers.length}/{selected.people_needed}</span>
            </div>
            <p style={{ marginTop: 16 }}>{selected.description}</p>
          </div>

          <div className="panel">
            <h2>Voluntários</h2>
            {selected.volunteers.length === 0 ? (
              <p style={{ color: "var(--muted)" }}>Ninguém se inscreveu ainda. Seja o primeiro!</p>
            ) : selected.volunteers.map((v) => {
              const isMe = v.user_id === user.id;
              return (
                <div className="vol-row" key={v.user_id}>
                  <div className="avatar">{initials(v.user_id, user)}</div>
                  <div>
                    <div className="name">{isMe ? `${user.name} (você)` : `Voluntário ${v.user_id}`}</div>
                    <div className="role">{isMe && user.role === "sindico" ? "Síndica" : "Morador(a)"}</div>
                  </div>
                  <span className={`pill status ${v.attended ? "pill-open" : v.confirmed ? "pill-open" : "pill-progress"}`}>
                    {v.attended ? "Compareceu" : v.confirmed ? "Confirmado" : "Pendente"}
                  </span>
                  {user.role === "sindico" && !v.attended && selected.status !== "concluida" && (
                    <button className="btn btn-outline" style={{ minHeight: 44, padding: "8px 12px", fontSize: 14 }}
                      disabled={busy} onClick={() => handleAttend(selected, v.user_id)}>
                      <Check size={18} /> Presença
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="panel" style={{ background: "#fff8e6", borderColor: "#f0d9a0" }}>
            <span className="pill pill-ai"><Sparkles size={20} /> Aviso gerado pela IA</span>
            <p style={{ marginTop: 12 }}>
              Gere o aviso para o grupo, a escala de voluntários e a ata — revise antes de enviar.
              Nenhum dado pessoal é enviado à IA.
            </p>
            <button className="btn btn-outline btn-block" disabled={busy} onClick={() => handleAiDraft(selected)}>
              <Sparkles size={20} /> Gerar aviso, escala e ata
            </button>
          </div>

          {selected.status === "concluida" && selected.report && (
            <div className="panel">
              <h2>Relatório de encerramento</h2>
              <p>{selected.report}</p>
              <button className="btn btn-outline btn-block" onClick={() => go("report", selected.id)}>
                <FileText size={20} /> Ver relatório completo
              </button>
            </div>
          )}

          <div className="actions">
            {selected.status !== "concluida" && !selected.volunteers.some((v) => v.user_id === user.id) && (
              <button className="btn btn-primary" disabled={busy} onClick={() => handleVolunteer(selected)}>
                <Users size={20} /> Quero ajudar
              </button>
            )}
            {selected.status !== "concluida" && selected.volunteers.some((v) => v.user_id === user.id) && (
              <button className="btn btn-outline" disabled={busy} onClick={() => handleConfirm(selected)}>
                <CheckCheck size={20} /> Confirmar presença
              </button>
            )}
            {user.role === "sindico" && selected.status !== "concluida" && (
              <button className="btn btn-outline" onClick={() => go("report", selected.id)}>
                <ClipboardList size={20} /> Encerrar e gerar relatório
              </button>
            )}
          </div>
        </main>
      )}

      {view === "create" && (
        <main className="container">
          <button className="backlink" onClick={() => go("home")}><ArrowLeft size={20} /> Voltar</button>
          <h1 style={{ fontSize: 22, margin: "8px 0 4px" }}>Criar mutirão</h1>
          <p style={{ color: "var(--muted)", margin: "0 0 20px", fontSize: 14 }}>
            Descreva o trabalho, a data e quantas pessoas são necessárias. Os vizinhos verão no mural.
          </p>
          {error && <ErrorBox message={error} onRetry={() => setError(null)} retryLabel="Fechar erro e continuar editando" />}
          <form onSubmit={handleCreate}>
            <div className="field">
              <label htmlFor="f-title">Título</label>
              <input id="f-title" value={form.title} required minLength={3} maxLength={120}
                placeholder="Ex.: Mutirão de limpeza do salão de festas"
                onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="f-desc">Descrição</label>
              <textarea id="f-desc" value={form.description} required minLength={10} maxLength={2000}
                placeholder="O que será feito, o que trazer, quem organiza…"
                onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="f-kind">Tipo</label>
              <select id="f-kind" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as TaskKind })}>
                {(Object.keys(KIND_LABEL) as TaskKind[]).map((k) => (
                  <option key={k} value={k}>{KIND_LABEL[k]}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="f-place">Lugar</label>
              <input id="f-place" value={form.place} required minLength={2} maxLength={120}
                placeholder="Ex.: Salão de festas"
                onChange={(e) => setForm({ ...form, place: e.target.value })} />
              <span className="hint">Área comum do condomínio — o endereço exato nunca é compartilhado.</span>
            </div>
            <div className="field">
              <label htmlFor="f-date">Data e hora</label>
              <input id="f-date" type="datetime-local" value={form.date} required
                onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="f-people">Pessoas necessárias (1–50)</label>
              <input id="f-people" type="number" min={1} max={50} value={form.peopleNeeded}
                onChange={(e) => setForm({ ...form, peopleNeeded: Number(e.target.value) })} />
            </div>
            <div className="actions">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? <RefreshCw size={20} /> : <Plus size={20} />} Criar mutirão
              </button>
              <button type="button" className="btn btn-outline" onClick={() => go("home")}>Cancelar</button>
            </div>
          </form>
        </main>
      )}

      {view === "ai" && selected && (
        <main className="container">
          <button className="backlink" onClick={() => go("detail", selected.id)}><ArrowLeft size={20} /> Voltar ao mutirão</button>
          <h1 style={{ fontSize: 22, margin: "8px 0 4px" }}>Aviso, escala e ata</h1>
          <p style={{ color: "var(--muted)", margin: "0 0 16px", fontSize: 14 }}>{selected.title}</p>
          {error && <ErrorBox message={error} onRetry={() => handleAiDraft(selected)} />}
          {draft ? (
            <>
              <span className="pill pill-ai">
                <Sparkles size={20} />
                {draft.source === "ai" ? "Gerado por IA" : "Rascunho local (sem chave de IA)"}
              </span>
              <div className="tabs" role="tablist" aria-label="Tipo de rascunho">
                <button role="tab" aria-selected={draftTab === "notice"} className={`tab ${draftTab === "notice" ? "active" : ""}`} onClick={() => setDraftTab("notice")}>
                  <Megaphone size={20} style={{ verticalAlign: "-4px", marginRight: 6 }} /> Aviso
                </button>
                <button role="tab" aria-selected={draftTab === "rota"} className={`tab ${draftTab === "rota" ? "active" : ""}`} onClick={() => setDraftTab("rota")}>
                  <Users size={20} style={{ verticalAlign: "-4px", marginRight: 6 }} /> Escala
                </button>
                <button role="tab" aria-selected={draftTab === "minutes"} className={`tab ${draftTab === "minutes" ? "active" : ""}`} onClick={() => setDraftTab("minutes")}>
                  <FileText size={20} style={{ verticalAlign: "-4px", marginRight: 6 }} /> Ata
                </button>
              </div>
              <div className="draft">{draft[draftTab]}</div>
              <p style={{ fontSize: 13, color: "var(--muted)" }}>
                Revise antes de enviar ao grupo. O texto não contém telefone, endereço ou dados pessoais.
              </p>
              <div className="actions">
                <button className="btn btn-primary" onClick={() => {
                  navigator.clipboard?.writeText(draft[draftTab]).then(() => setNotice("Texto copiado. Cole no grupo do condomínio."));
                }}>
                  <Copy size={20} /> Copiar texto
                </button>
                <button className="btn btn-outline" disabled={busy} onClick={() => handleAiDraft(selected)}>
                  <RefreshCw size={20} /> Gerar novamente
                </button>
              </div>
              {notice && <div className="panel" role="status" style={{ marginTop: 16, borderColor: "#a7d8c8", background: "#eaf6f1" }}><p>{notice}</p></div>}
            </>
          ) : (
            <div className="grid"><div className="skeleton" /></div>
          )}
        </main>
      )}

      {view === "report" && selected && (
        <main className="container">
          <button className="backlink" onClick={() => go("detail", selected.id)}><ArrowLeft size={20} /> Voltar ao mutirão</button>
          <h1 style={{ fontSize: 22, margin: "8px 0 4px" }}>Encerrar e relatório</h1>
          <p style={{ color: "var(--muted)", margin: "0 0 16px", fontSize: 14 }}>{selected.title}</p>
          {error && <ErrorBox message={error} onRetry={() => setError(null)} retryLabel="Fechar erro e continuar editando" />}
          <div className="stat-row">
            <div className="stat"><b>{selected.volunteers.length}</b><span>inscritos</span></div>
            <div className="stat"><b>{selected.volunteers.filter((v) => v.attended).length}</b><span>compareceram</span></div>
          </div>
          {selected.status === "concluida" ? (
            <div className="panel">
              <h2>Relatório do mutirão</h2>
              <p>{selected.report ?? "Sem relatório."}</p>
              <p style={{ color: "var(--muted)", fontSize: 13 }}>
                {selected.volunteers.filter((v) => v.attended).length} de {selected.volunteers.length} voluntários compareceram.
              </p>
              <button className="btn btn-primary btn-block" onClick={() => go("home")}>Voltar ao mural</button>
            </div>
          ) : user.role !== "sindico" ? (
            <div className="panel"><p>Só a síndica pode encerrar o mutirão.</p></div>
          ) : (
            <div className="panel">
              <h2>Relatório de encerramento</h2>
              <div className="field">
                <label htmlFor="f-report">O que foi feito e como foi</label>
                <textarea id="f-report" value={reportText} minLength={10} maxLength={2000} required
                  placeholder="Ex.: Limpeza concluída com 5 voluntários; salão e churrasqueira prontos para a festa."
                  onChange={(e) => setReportText(e.target.value)} />
                <span className="hint">Mínimo de 10 caracteres. O relatório fica registrado no mural.</span>
              </div>
              <button className="btn btn-primary btn-block" disabled={busy || reportText.trim().length < 10}
                onClick={() => handleClose(selected)}>
                <ClipboardList size={20} /> Encerrar mutirão
              </button>
            </div>
          )}
        </main>
      )}

      {view === "audit" && (
        <main className="container">
          <button className="backlink" onClick={() => go("home")}><ArrowLeft size={20} /> Voltar</button>
          <h1 style={{ fontSize: 22, margin: "8px 0 4px" }}>Auditoria</h1>
          <p style={{ color: "var(--muted)", margin: "0 0 16px", fontSize: 14 }}>Só a síndica vê este registro.</p>
          {error && <ErrorBox message={error} onRetry={loadAudit} />}
          {loading ? <div className="skeleton" /> : (
            <div className="panel">
              {audit.length === 0 ? <p style={{ color: "var(--muted)" }}>Nenhum registro ainda.</p> : audit.map((a) => (
                <div className="audit-row" key={a.id}>
                  <div><strong>{a.action}</strong> — {a.detail}</div>
                  <div className="when">{new Date(a.created_at + "Z").toLocaleString("pt-BR")} · usuário {a.user_id ?? "—"}</div>
                </div>
              ))}
            </div>
          )}
        </main>
      )}

      <nav className="bottomnav" aria-label="Navegação principal">
        <button className={view === "home" ? "active" : ""} onClick={() => go("home")}><LayoutGrid size={20} /> Mural</button>
        <button className={view === "create" ? "active" : ""} onClick={() => go("create")}><Plus size={20} /> Criar</button>
        <button className={view === "ai" ? "active" : ""} disabled={!selected} onClick={() => selected && handleAiDraft(selected)}><Sparkles size={20} /> Escala</button>
        <button className={view === "audit" ? "active" : ""} disabled={user.role !== "sindico"} onClick={() => { go("audit"); loadAudit(); }}><Bell size={20} /> Perfil</button>
      </nav>
    </div>
  );
}

function TaskCard({ task, me, onOpen }: { task: Task; me: User; onOpen: () => void }) {
  const pct = Math.min(100, (task.volunteers.length / task.people_needed) * 100);
  const joined = task.volunteers.some((v) => v.user_id === me.id);
  return (
    <article className="card" onClick={onOpen} role="button" tabIndex={0}
      onKeyDown={(e) => { if (e.key === "Enter") onOpen(); }}>
      <span className={`pill ${STATUS_PILL[task.status]}`}>{STATUS_LABEL[task.status]}</span>
      <h3>{task.title}</h3>
      <span className="meta"><CalendarDays size={20} /> {fmtDate(task.date)}</span>
      <span className="meta"><MapPin size={20} /> {task.place}</span>
      <div className="progress-row">
        <div className="progress"><div style={{ width: `${pct}%` }} /></div>
        <span>{task.volunteers.length}/{task.people_needed} vagas{joined ? " · você está dentro" : ""}</span>
      </div>
    </article>
  );
}

function EmptyState({ hasAny, onCreate, onShowDone }: { hasAny: boolean; onCreate: () => void; onShowDone: () => void }) {
  return (
    <div className="empty">
      <div className="icon-circle"><UsersRound size={28} /></div>
      <h2>Nenhum mutirão por aqui</h2>
      <p>{hasAny
        ? "Nenhum mutirão corresponde a este filtro. Tente outro filtro ou crie um novo."
        : "Ainda não há mutirões abertos neste condomínio. Crie o primeiro e convide os vizinhos."}</p>
      <button className="btn btn-primary" onClick={onCreate}><Plus size={20} /> Criar o primeiro mutirão</button>
      <br />
      <button className="btn btn-outline" onClick={onShowDone}>Ver mutirões concluídos</button>
      <p style={{ fontSize: 12, color: "var(--muted)", marginTop: 16 }}>Estado vazio: sem lista, sem erro — uma ação clara.</p>
    </div>
  );
}

function ErrorBox({ message, onRetry, retryLabel }: { message: string; onRetry: () => void; retryLabel?: string }) {
  return (
    <div className="error-box" role="alert">
      <strong>Algo deu errado.</strong>
      <div>{message}</div>
      <button className="btn btn-outline" onClick={onRetry}>
        <RefreshCw size={20} /> {retryLabel ?? "Tentar novamente"}
      </button>
    </div>
  );
}

function Login({ onLogin, busy, error, onRetry }: {
  onLogin: (email: string, password: string) => void;
  busy: boolean; error: string | null; onRetry: () => void;
}) {
  const [email, setEmail] = useState("sindica@demo.local");
  const [password, setPassword] = useState("demo1234");
  return (
    <div className="login-wrap">
      <div className="login-brand">
        <div className="logo"><UsersRound size={36} /></div>
        <h1>Mutirão</h1>
        <p>{CONDO}</p>
        <p>Organize os trabalhos comunitários do condomínio.</p>
      </div>
      {error && <ErrorBox message={error} onRetry={onRetry} retryLabel="Fechar erro e tentar de novo" />}
      <form onSubmit={(e) => { e.preventDefault(); onLogin(email.trim(), password); }}>
        <div className="field">
          <label htmlFor="login-email">E-mail</label>
          <input id="login-email" type="email" value={email} required autoComplete="email"
            onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="login-pass">Senha</label>
          <input id="login-pass" type="password" value={password} required autoComplete="current-password"
            onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? "Entrando…" : "Entrar"}
        </button>
      </form>
      <div className="demo-accounts" aria-label="Contas de demonstração">
        <p style={{ fontSize: 13, color: "var(--muted)", margin: "8px 0 0" }}>Contas de demonstração (senha demo1234):</p>
        {DEMO_ACCOUNTS.map((a) => (
          <button key={a.email} type="button" onClick={() => { setEmail(a.email); setPassword("demo1234"); }}>
            <HomeIcon size={20} /> {a.label} <small>· {a.role} · {a.email}</small>
          </button>
        ))}
      </div>
      <p className="footer-note">Dados 100% fictícios, só para demonstração. <XCircle size={20} style={{ verticalAlign: "-4px" }} /> Nenhum dado real é usado.</p>
    </div>
  );
}
