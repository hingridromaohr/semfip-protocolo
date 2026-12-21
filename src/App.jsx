import React, { useEffect, useMemo, useRef, useState } from "react";
import { supabase, BUCKET } from "./supabase.js";
import logo from "./logo.js";

const SIT = { aguardando: "Aguardando distribuição", andamento: "Em andamento", saiu: "Saiu" };
const TIPOS = ["Pagamento", "Empenho", "Licitação", "Contrato", "Diárias", "Restituição", "Ofício", "Requerimento"];

const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const br = (s) => {
  if (!s) return "";
  const [a, m, d] = s.split("-");
  return d ? `${d}/${m}/${a}` : s;
};
const agora = () => new Date().toISOString();

// Reduz a foto (celular tira 4–12 MB) para ~1600 px em JPEG antes de enviar.
function reduzir(file, max = 1600) {
  return new Promise((res) => {
    const img = new Image();
    const u = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      c.toBlob((b) => res(b || file), "image/jpeg", 0.82);
    };
    img.onerror = () => { URL.revokeObjectURL(u); res(file); };
    img.src = u;
  });
}
const paraBase64 = (blob) =>
  new Promise((res) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1]);
    r.readAsDataURL(blob);
  });

function useToast() {
  const [msg, setMsg] = useState("");
  const t = useRef();
  const show = (m) => { setMsg(m); clearTimeout(t.current); t.current = setTimeout(() => setMsg(""), 2800); };
  return [msg, show];
}

/* ---------------- Login ---------------- */
function Login() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);
  async function entrar(e) {
    e.preventDefault();
    setBusy(true); setErro("");
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
    if (error) setErro("E-mail ou senha incorretos.");
    setBusy(false);
  }
  return (
    <div className="login">
      <form onSubmit={entrar}>
        <img src={logo} alt="Finanças · Prefeitura de Itacoatiara" />
        <h1>Protocolo de Processos</h1>
        <label>E-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" /></label>
        <label>Senha<input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required autoComplete="current-password" /></label>
        {erro && <div className="erro">{erro}</div>}
        <button className="btn" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
      </form>
    </div>
  );
}

/* ---------------- App ---------------- */
export default function App() {
  const [sessao, setSessao] = useState(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (sessao === undefined) return null;
  if (!sessao) return <Login />;
  return <Sistema sessao={sessao} />;
}

function Sistema({ sessao }) {
  const uid = sessao.user.id;
  const [aba, setAba] = useState(() => (["cadastrar", "processos", "pessoas"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "cadastrar"));
  const [pessoas, setPessoas] = useState([]);
  const [processos, setProcessos] = useState([]);
  const [aviso, setAviso] = useState("");
  const [aberto, setAberto] = useState(null);
  const [toast, mostrar] = useToast();

  async function carregar() {
    const [p, pr] = await Promise.all([
      supabase.from("protocolo_pessoas").select("*").order("criado_em"),
      supabase.from("protocolo_processos").select("*").order("criado_em", { ascending: false }),
    ]);
    if (p.error || pr.error) { setAviso("Não foi possível carregar os dados. Verifique a internet."); return; }
    setAviso("");
    setPessoas(p.data);
    setProcessos(pr.data);
  }
  useEffect(() => { carregar(); }, []);
  useEffect(() => { history.replaceState(null, "", "#" + aba); }, [aba]);

  const nomeDe = (id) => pessoas.find((p) => p.id === id)?.nome || "";
  const ctx = { uid, sessao, pessoas, processos, carregar, mostrar, nomeDe };

  return (
    <>
      <header>
        <div className="wrap top">
          <img className="logo" src={logo} alt="Finanças · Prefeitura de Itacoatiara" />
          <div><h1>Protocolo de Processos</h1><small>Entrada, distribuição e saída · SEMFIP</small></div>
        </div>
        <div className="faixa" aria-hidden="true">
          {["--verde", "--azul", "--laranja", "--teal", "--navy", "--amarelo"].map((c) => <i key={c} style={{ background: `var(${c})` }} />)}
        </div>
      </header>
      <div className="barra"><div className="wrap">
        <nav>
          {[["cadastrar", "Cadastrar"], ["processos", "Processos"], ["pessoas", "Pessoas"]].map(([k, t]) => (
            <button key={k} aria-current={aba === k} onClick={() => setAba(k)}>{t}</button>
          ))}
        </nav>
        <button className="sair" onClick={() => supabase.auth.signOut()}>Sair</button>
      </div></div>
      {aviso && <div className="aviso">{aviso}</div>}
      <main className="wrap">
        {aba === "cadastrar" && <Cadastrar {...ctx} />}
        {aba === "processos" && <Lista {...ctx} abrir={setAberto} />}
        {aba === "pessoas" && <Pessoas {...ctx} />}
      </main>
      {aberto && <Detalhe {...ctx} processo={processos.find((p) => p.id === aberto)} fechar={() => setAberto(null)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}

function OpcoesResp({ pessoas, vazio }) {
  return (
    <>
      <option value="">{vazio}</option>
      {pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}{p.cargo ? ` — ${p.cargo}` : ""}</option>)}
    </>
  );
}

/* ---------------- Cadastrar ---------------- */
const VAZIO = { numero: "", data_entrada: hoje(), interessado: "", assunto: "", origem: "", tipo: "", obs: "", responsavel_id: "", data_distribuicao: "" };

function Cadastrar({ uid, sessao, pessoas, processos, carregar, mostrar, nomeDe }) {
  const [f, setF] = useState(VAZIO);
  const [fotos, setFotos] = useState([]);
  const [lendo, setLendo] = useState(false);
  const [ia, setIa] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [confirmaDup, setConfirmaDup] = useState(false);
  const [over, setOver] = useState(false);
  const inFoto = useRef();
  const inArq = useRef();
  const urls = useMemo(() => fotos.map((b) => URL.createObjectURL(b)), [fotos]);
  useEffect(() => () => urls.forEach(URL.revokeObjectURL), [urls]);

  const set = (k) => (e) => {
    const v = e.target.value;
    setF((o) => ({ ...o, [k]: v, ...(k === "responsavel_id" && v && !o.data_distribuicao ? { data_distribuicao: hoje() } : {}) }));
    if (k === "numero") setConfirmaDup(false);
  };

  async function receber(files) {
    const imgs = [...files].filter((x) => x.type.startsWith("image/"));
    if (!imgs.length) return;
    const novas = [...fotos, ...(await Promise.all(imgs.map((x) => reduzir(x))))].slice(-4);
    setFotos(novas);
    ler(novas);
  }

  async function ler(lista) {
    setLendo(true); setIa("");
    try {
      const imagens = await Promise.all(lista.map(async (b) => ({ tipo: "image/jpeg", dados: await paraBase64(b) })));
      const r = await fetch("/api/extrair", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${sessao.access_token}` },
        body: JSON.stringify({ imagens }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setIa(d.erro || "A leitura falhou. Preencha à mão."); return; }
      setF((o) => ({
        ...o,
        numero: d.numero || o.numero,
        data_entrada: /^\d{4}-\d{2}-\d{2}$/.test(d.dataEntrada || "") ? d.dataEntrada : o.data_entrada,
        interessado: d.interessado || o.interessado,
        assunto: d.assunto || o.assunto,
        origem: d.origem || o.origem,
        tipo: d.tipo || o.tipo,
        obs: d.observacoes || o.obs,
      }));
      const conf = { alta: "com boa confiança", media: "com alguma dúvida", baixa: "com dificuldade — confira com atenção" }[d.confianca] || "";
      setIa(`Campos preenchidos pela leitura da foto ${conf}. Confira antes de salvar.`);
    } catch {
      setIa("Sem conexão para ler a foto. Preencha à mão; a foto será guardada mesmo assim.");
    } finally {
      setLendo(false);
    }
  }

  function limpar() { setF({ ...VAZIO, data_entrada: hoje() }); setFotos([]); setIa(""); setConfirmaDup(false); }

  async function salvar(e) {
    e.preventDefault();
    const numero = f.numero.trim();
    if (!numero) return;
    if (!confirmaDup && processos.some((p) => p.numero === numero)) { setConfirmaDup(true); return; }
    setSalvando(true);
    const id = crypto.randomUUID();
    const caminhos = [];
    for (let i = 0; i < fotos.length; i++) {
      const caminho = `${uid}/${id}/${i + 1}.jpg`;
      const { error } = await supabase.storage.from(BUCKET).upload(caminho, fotos[i], { contentType: "image/jpeg" });
      if (!error) caminhos.push(caminho);
    }
    if (caminhos.length < fotos.length) mostrar("Alguma foto não foi guardada");
    const resp = f.responsavel_id || null;
    const dist = resp ? f.data_distribuicao || hoje() : null;
    const historico = [{ quando: agora(), texto: `Entrada registrada em ${br(f.data_entrada)}` }];
    if (resp) historico.push({ quando: agora(), texto: `Distribuído para ${nomeDe(resp)} em ${br(dist)}` });
    const { error } = await supabase.from("protocolo_processos").insert({
      id, numero,
      data_entrada: f.data_entrada || null,
      interessado: f.interessado.trim(), assunto: f.assunto.trim(), origem: f.origem.trim(),
      tipo: f.tipo.trim(), obs: f.obs.trim(),
      responsavel_id: resp, data_distribuicao: dist,
      status: resp ? "andamento" : "aguardando",
      fotos: caminhos, historico,
    });
    setSalvando(false);
    if (error) { mostrar("Não foi possível salvar. Tente de novo."); return; }
    mostrar(resp ? `Salvo e distribuído para ${nomeDe(resp)}` : "Processo salvo");
    limpar();
    carregar();
  }

  return (
    <section className="lay">
      <div className="shot">
        <h2>Fotografe a capa do processo</h2>
        <p>A leitura preenche os campos ao lado. Você só confere e escolhe para quem vai.</p>
        <div
          className={"drop" + (over ? " over" : "")}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); receber(e.dataTransfer.files); }}
        >
          {urls.length ? (
            <div className="thumbs">{urls.map((u, i) => <img key={u} src={u} alt={`Foto ${i + 1} do processo`} />)}</div>
          ) : (
            <div>Toque em <b>Tirar foto</b> no celular, ou arraste a imagem aqui no computador.</div>
          )}
        </div>
        {lendo && <div className="lendo"><span className="spin" />Lendo o processo…</div>}
        <div className="acts">
          <button className="btn laranja" type="button" onClick={() => inFoto.current.click()}>Tirar foto</button>
          <button className="btn ghost" type="button" onClick={() => inArq.current.click()}>Escolher arquivo</button>
        </div>
        <input ref={inFoto} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { receber(e.target.files); e.target.value = ""; }} />
        <input ref={inArq} type="file" accept="image/*" multiple hidden onChange={(e) => { receber(e.target.files); e.target.value = ""; }} />
      </div>

      <form className="panel" onSubmit={salvar} autoComplete="off">
        {ia && <div className="ia">{ia}</div>}
        <div className="grid">
          <label>Nº do processo<input value={f.numero} onChange={set("numero")} required placeholder="Ex.: 2026/004512" /></label>
          <label>Data de entrada<input type="date" value={f.data_entrada} onChange={set("data_entrada")} required /></label>
          <label className="full">Interessado / requerente<input value={f.interessado} onChange={set("interessado")} /></label>
          <label className="full">Assunto<input value={f.assunto} onChange={set("assunto")} /></label>
          <label>Órgão de origem<input value={f.origem} onChange={set("origem")} /></label>
          <label>Tipo<input value={f.tipo} onChange={set("tipo")} list="tipos" placeholder="Ex.: Pagamento" /></label>
          <label className="full">Observações<textarea value={f.obs} onChange={set("obs")} /></label>
        </div>
        <datalist id="tipos">{TIPOS.map((t) => <option key={t}>{t}</option>)}</datalist>
        <div className="dist" style={{ marginTop: 16 }}>
          <h3>Distribuição</h3>
          <div className="grid">
            <label>Responsável<select value={f.responsavel_id} onChange={set("responsavel_id")}><OpcoesResp pessoas={pessoas} vazio="Ainda não distribuir" /></select></label>
            <label>Distribuído em<input type="date" value={f.data_distribuicao} onChange={set("data_distribuicao")} /></label>
          </div>
          {!pessoas.length && <p className="note">Cadastre as pessoas na aba Pessoas para poder distribuir.</p>}
        </div>
        <div className="acts" style={{ marginTop: 16 }}>
          <button className="btn laranja" disabled={salvando || lendo}>
            {salvando ? "Salvando…" : confirmaDup ? "Já existe esse número — salvar mesmo assim" : "Salvar processo"}
          </button>
          <button className="btn ghost" type="button" onClick={limpar}>Limpar</button>
        </div>
      </form>
    </section>
  );
}

/* ---------------- Lista ---------------- */
function Lista({ processos, pessoas, nomeDe, abrir }) {
  const [q, setQ] = useState("");
  const [resp, setResp] = useState("");
  const [sit, setSit] = useState("");
  const c = { aguardando: 0, andamento: 0, saiu: 0 };
  processos.forEach((p) => (c[p.status] = (c[p.status] || 0) + 1));
  const termo = q.trim().toLowerCase();
  const linhas = processos.filter(
    (p) => (!sit || p.status === sit) && (!resp || p.responsavel_id === resp) &&
      (!termo || [p.numero, p.interessado, p.assunto, p.origem, p.tipo, nomeDe(p.responsavel_id)].join(" ").toLowerCase().includes(termo)),
  );
  const stats = [["", "Todos os processos", processos.length], ["aguardando", "Aguardando distribuição", c.aguardando], ["andamento", "Em andamento", c.andamento], ["saiu", "Já saíram", c.saiu]];
  return (
    <section>
      <div className="stats">
        {stats.map(([k, t, n]) => (
          <button key={k} className={"stat" + (k === "aguardando" && n ? " alerta" : "")} aria-pressed={sit === k} onClick={() => setSit(k)}>
            <b>{n}</b><span>{t}</span>
          </button>
        ))}
      </div>
      <div className="filtros">
        <label>Buscar<input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Número, interessado, assunto…" /></label>
        <label>Responsável<select value={resp} onChange={(e) => setResp(e.target.value)}><OpcoesResp pessoas={pessoas} vazio="Todos" /></select></label>
        <label>Situação<select value={sit} onChange={(e) => setSit(e.target.value)}>
          <option value="">Todas</option>{Object.entries(SIT).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
        </select></label>
      </div>
      {linhas.length ? (
        <table>
          <thead><tr><th>Processo</th><th>Assunto</th><th>Responsável</th><th>Entrada</th><th>Situação</th></tr></thead>
          <tbody>
            {linhas.map((p) => (
              <tr key={p.id} tabIndex={0} onClick={() => abrir(p.id)} onKeyDown={(e) => e.key === "Enter" && abrir(p.id)}>
                <td data-l="Processo"><b>{p.numero}</b><span className="note">{p.interessado}</span></td>
                <td data-l="Assunto">{p.assunto}</td>
                <td data-l="Responsável">{nomeDe(p.responsavel_id) || <span className="note">—</span>}{p.data_distribuicao && <div className="note">desde {br(p.data_distribuicao)}</div>}</td>
                <td data-l="Entrada">{br(p.data_entrada)}</td>
                <td data-l="Situação"><span className={"tag " + p.status}>{SIT[p.status]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="vazio">{processos.length ? "Nenhum processo com esses filtros." : "Nenhum processo cadastrado ainda. Comece pela aba Cadastrar."}</div>
      )}
    </section>
  );
}

/* ---------------- Pessoas ---------------- */
function Pessoas({ pessoas, processos, carregar, mostrar }) {
  const [nome, setNome] = useState("");
  const [cargo, setCargo] = useState("");
  const [confirma, setConfirma] = useState("");
  const abertos = processos.filter((p) => p.status === "andamento");
  const max = Math.max(1, ...pessoas.map((p) => abertos.filter((x) => x.responsavel_id === p.id).length));
  async function adicionar(e) {
    e.preventDefault();
    if (!nome.trim()) return;
    const { error } = await supabase.from("protocolo_pessoas").insert({ nome: nome.trim(), cargo: cargo.trim() });
    if (error) return mostrar("Não foi possível salvar");
    setNome(""); setCargo(""); mostrar("Pessoa adicionada"); carregar();
  }
  async function remover(id) {
    if (confirma !== id) { setConfirma(id); setTimeout(() => setConfirma(""), 3000); return; }
    const { error } = await supabase.from("protocolo_pessoas").delete().eq("id", id);
    if (error) return mostrar("Não foi possível remover");
    mostrar("Pessoa removida"); carregar();
  }
  return (
    <section className="panel">
      <h2 style={{ fontSize: 28, marginBottom: 6 }}>Para quem você distribui</h2>
      <p className="note" style={{ marginTop: 0 }}>O secretário e os servidores que recebem processos. A barra mostra quantos estão com cada pessoa agora.</p>
      <ul className="pessoas">
        {pessoas.length ? pessoas.map((p) => {
          const n = abertos.filter((x) => x.responsavel_id === p.id).length;
          return (
            <li key={p.id}>
              <div className="n"><b>{p.nome}</b><div className="note">{p.cargo}</div></div>
              <span className="note">{n}</span><span className="carga"><i style={{ width: `${(n / max) * 100}%` }} /></span>
              <button className="btn ghost" onClick={() => remover(p.id)}>{confirma === p.id ? "Confirmar" : "Remover"}</button>
            </li>
          );
        }) : <li className="note">Nenhuma pessoa cadastrada ainda. Adicione o secretário e os servidores abaixo.</li>}
      </ul>
      <form className="grid" style={{ marginTop: 16, alignItems: "end" }} onSubmit={adicionar}>
        <label>Nome<input value={nome} onChange={(e) => setNome(e.target.value)} required /></label>
        <label>Cargo<input value={cargo} onChange={(e) => setCargo(e.target.value)} placeholder="Ex.: Secretário" /></label>
        <button className="btn">Adicionar pessoa</button>
      </form>
    </section>
  );
}

/* ---------------- Detalhe ---------------- */
function Detalhe({ processo: p, pessoas, nomeDe, carregar, mostrar, fechar }) {
  const ref = useRef();
  const [f, setF] = useState(() => p && { ...p, data_entrada: p.data_entrada || "", data_distribuicao: p.data_distribuicao || "", responsavel_id: p.responsavel_id || "" });
  const [saida, setSaida] = useState({ data: hoje(), destino: "" });
  const [fotos, setFotos] = useState([]);
  const [confirmaDel, setConfirmaDel] = useState(false);

  useEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => {
    if (!p?.fotos?.length) return;
    supabase.storage.from(BUCKET).createSignedUrls(p.fotos, 3600).then(({ data }) => setFotos((data || []).map((x) => x.signedUrl).filter(Boolean)));
  }, [p?.id]);
  if (!p || !f) return null;

  const set = (k) => (e) => {
    const v = e.target.value;
    setF((o) => ({ ...o, [k]: v, ...(k === "responsavel_id" && v && !o.data_distribuicao ? { data_distribuicao: hoje() } : {}) }));
  };
  async function atualizar(campos, msg) {
    const { error } = await supabase.from("protocolo_processos").update(campos).eq("id", p.id);
    if (error) return mostrar("Não foi possível salvar");
    mostrar(msg); carregar(); fechar();
  }
  function salvar(e) {
    e.preventDefault();
    const resp = f.responsavel_id || null;
    const hist = [...(p.historico || [])];
    if (resp !== (p.responsavel_id || null)) hist.push({ quando: agora(), texto: resp ? `Distribuído para ${nomeDe(resp)} em ${br(f.data_distribuicao || hoje())}` : "Distribuição removida" });
    else hist.push({ quando: agora(), texto: "Dados atualizados" });
    atualizar({
      numero: f.numero.trim(), data_entrada: f.data_entrada || null, interessado: f.interessado, assunto: f.assunto,
      origem: f.origem, tipo: f.tipo, obs: f.obs, responsavel_id: resp,
      data_distribuicao: resp ? f.data_distribuicao || hoje() : null,
      status: p.status === "saiu" ? "saiu" : resp ? "andamento" : "aguardando",
      historico: hist,
    }, "Alterações salvas");
  }
  function registrarSaida() {
    const d = saida.data || hoje();
    atualizar({
      status: "saiu", data_saida: d, destino_saida: saida.destino.trim(),
      historico: [...(p.historico || []), { quando: agora(), texto: `Saída em ${br(d)}${saida.destino.trim() ? " para " + saida.destino.trim() : ""}` }],
    }, "Saída registrada");
  }
  function reabrir() {
    atualizar({
      status: p.responsavel_id ? "andamento" : "aguardando", data_saida: null, destino_saida: null,
      historico: [...(p.historico || []), { quando: agora(), texto: "Processo reaberto" }],
    }, "Processo reaberto");
  }
  async function excluir() {
    if (!confirmaDel) return setConfirmaDel(true);
    if (p.fotos?.length) await supabase.storage.from(BUCKET).remove(p.fotos);
    const { error } = await supabase.from("protocolo_processos").delete().eq("id", p.id);
    if (error) return mostrar("Não foi possível excluir");
    mostrar("Processo excluído"); carregar(); fechar();
  }

  return (
    <dialog ref={ref} onClose={fechar}>
      <div className="dh">
        <div><h2>{p.numero}</h2><div style={{ color: "#c9d4e6" }}>{p.assunto}</div></div>
        <button className="btn ghost" onClick={fechar}>Fechar</button>
      </div>
      <div className="db">
        <div>
          <span className={"tag " + p.status}>{SIT[p.status]}</span>
          {p.data_saida && <span className="note"> saiu em {br(p.data_saida)}{p.destino_saida ? ` para ${p.destino_saida}` : ""}</span>}
        </div>
        <form className="grid" onSubmit={salvar}>
          <label>Nº do processo<input value={f.numero} onChange={set("numero")} required /></label>
          <label>Data de entrada<input type="date" value={f.data_entrada} onChange={set("data_entrada")} /></label>
          <label className="full">Interessado<input value={f.interessado || ""} onChange={set("interessado")} /></label>
          <label className="full">Assunto<input value={f.assunto || ""} onChange={set("assunto")} /></label>
          <label>Origem<input value={f.origem || ""} onChange={set("origem")} /></label>
          <label>Tipo<input value={f.tipo || ""} onChange={set("tipo")} list="tipos" /></label>
          <label>Responsável<select value={f.responsavel_id} onChange={set("responsavel_id")}><OpcoesResp pessoas={pessoas} vazio="Ninguém ainda" /></select></label>
          <label>Distribuído em<input type="date" value={f.data_distribuicao} onChange={set("data_distribuicao")} /></label>
          <label className="full">Observações<textarea value={f.obs || ""} onChange={set("obs")} /></label>
          <div className="acts full"><button className="btn">Salvar alterações</button></div>
        </form>
        <div className="dist">
          {p.status === "saiu" ? (
            <><h3>Reabrir processo</h3><button className="btn ghost" onClick={reabrir}>Voltar para em andamento</button></>
          ) : (
            <>
              <h3>Registrar saída</h3>
              <div className="grid" style={{ alignItems: "end" }}>
                <label>Data de saída<input type="date" value={saida.data} onChange={(e) => setSaida({ ...saida, data: e.target.value })} /></label>
                <label>Enviado para<input value={saida.destino} onChange={(e) => setSaida({ ...saida, destino: e.target.value })} placeholder="Ex.: Controladoria" /></label>
                <button className="btn laranja" onClick={registrarSaida}>Registrar saída</button>
              </div>
            </>
          )}
        </div>
        {fotos.length > 0 && (
          <div className="foto"><h3 style={{ marginBottom: 8 }}>Foto do processo</h3>{fotos.map((u, i) => <img key={i} src={u} alt={`Foto ${i + 1} do processo ${p.numero}`} />)}</div>
        )}
        <div>
          <h3 style={{ marginBottom: 6 }}>Histórico</h3>
          <ul className="hist">
            {[...(p.historico || [])].reverse().map((h, i) => (
              <li key={i}><time>{new Date(h.quando).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</time>{h.texto}</li>
            ))}
          </ul>
        </div>
        <div className="acts"><button className="btn ghost" onClick={excluir}>{confirmaDel ? "Clique de novo para excluir" : "Excluir processo"}</button></div>
      </div>
    </dialog>
  );
}
