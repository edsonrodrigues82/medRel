let examesTemp = [];
let usuarioLogado = null;
let confirmResolve = null;

document.addEventListener("DOMContentLoaded", () => {
  const salvo = localStorage.getItem("medRelUser");

  if (salvo) {
    try {
      usuarioLogado = JSON.parse(salvo);
      abrirApp();
    } catch {
      localStorage.removeItem("medRelUser");
    }
  }

  const hoje = new Date().toISOString().substring(0, 10);
  const dataInput = document.getElementById("data");
  if (dataInput) dataInput.value = hoje;

  const loginPass = document.getElementById("loginPass");
  if (loginPass) {
    loginPass.addEventListener("keydown", (e) => {
      if (e.key === "Enter") fazerLogin();
    });
  }

  document.getElementById("buscaExame").addEventListener("keydown", (e) => {
    if (e.key === "Enter") carregarExames();
  });

  document.getElementById("buscaCadastroExame").addEventListener("keydown", (e) => {
    if (e.key === "Enter") carregarCadastroExames();
  });

  document.getElementById("buscaRelatorio").addEventListener("keydown", (e) => {
    if (e.key === "Enter") carregarRelatorios();
  });

  document.getElementById("filtroDataIni").addEventListener("change", carregarRelatorios);
  document.getElementById("filtroDataFim").addEventListener("change", carregarRelatorios);

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }
});

function getCidadeLogada() {
  return usuarioLogado && usuarioLogado.cidadeuser ? usuarioLogado.cidadeuser : "";
}

function authHeaders() {
  return {
    "Content-Type": "application/json",
    "X-User-City": getCidadeLogada(),
  };
}

function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");

  setTimeout(() => {
    el.classList.add("hidden");
  }, 3200);
}

function confirmar(titulo, mensagem) {
  document.getElementById("confirmTitle").textContent = titulo || "Confirmação";
  document.getElementById("confirmMessage").textContent = mensagem || "Deseja continuar?";
  document.getElementById("confirmModal").classList.remove("hidden");

  return new Promise((resolve) => {
    confirmResolve = resolve;
  });
}

function fecharConfirm(resposta) {
  document.getElementById("confirmModal").classList.add("hidden");

  if (confirmResolve) {
    confirmResolve(!!resposta);
    confirmResolve = null;
  }
}

async function fazerLogin() {
  try {
    const nomeuser = document.getElementById("loginUser").value.trim();
    const senhauser = document.getElementById("loginPass").value.trim();

    if (!nomeuser) {
      toast("Informe o usuário.");
      return;
    }

    if (!senhauser) {
      toast("Informe a senha.");
      return;
    }

    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nomeuser, senhauser }),
    });

    const json = await res.json();

    if (!res.ok || !json.ok) {
      throw new Error(json.error || "Falha no login.");
    }

    usuarioLogado = json.user;
    localStorage.setItem("medRelUser", JSON.stringify(usuarioLogado));
    abrirApp();
    toast("Login realizado com sucesso.");
  } catch (error) {
    toast(error.message);
  }
}

function abrirApp() {
  document.getElementById("loginScreen").classList.add("hidden");
  document.getElementById("appShell").classList.remove("hidden");

  const cidade = getCidadeLogada();

  document.getElementById("cidadeLogadaTopo").textContent = cidade;
  document.getElementById("cidadeLogadaLancamento").textContent = cidade;
  document.getElementById("cidadeLogadaRelatorio").textContent = cidade;
  document.getElementById("cidadeLogadaExames").textContent = cidade;
  document.getElementById("cidadeExameModal").textContent = cidade;

  carregarExames();
  carregarCadastroExames();
  carregarRelatorios();
}

async function confirmarLogout() {
  const ok = await confirmar("Sair do sistema", "Deseja realmente sair do sistema?");
  if (ok) logout();
}

function logout() {
  usuarioLogado = null;
  localStorage.removeItem("medRelUser");
  document.getElementById("appShell").classList.add("hidden");
  document.getElementById("loginScreen").classList.remove("hidden");
  toast("Você saiu do sistema.");
}

function dinheiro(v) {
  const n = Number(v || 0);
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function dataBR(v) {
  if (!v) return "";
  const [a, m, d] = String(v).substring(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

function setScreen(screen) {
  ["telaLancamento", "telaExames", "telaRelatorios"].forEach((id) => {
    document.getElementById(id).classList.remove("active");
  });

  ["navLancar", "navExames", "navRelatorios"].forEach((id) => {
    document.getElementById(id).classList.remove("active");
  });

  document.getElementById(screen).classList.add("active");
}

function abrirLancamento() {
  setScreen("telaLancamento");
  document.getElementById("navLancar").classList.add("active");
}

function abrirExames() {
  setScreen("telaExames");
  document.getElementById("navExames").classList.add("active");
  carregarCadastroExames();
}

function abrirRelatorios() {
  setScreen("telaRelatorios");
  document.getElementById("navRelatorios").classList.add("active");
  carregarRelatorios();
}

function voltarTopo() {
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      ...authHeaders(),
      ...(options.headers || {}),
    },
  });

  const json = await res.json().catch(() => ({}));

  if (!res.ok || json.ok === false) {
    throw new Error(json.error || "Erro na operação.");
  }

  return json;
}

async function carregarExames() {
  try {
    if (!usuarioLogado) return;

    const busca = document.getElementById("buscaExame").value.trim();
    const json = await api(`/api/exames?busca=${encodeURIComponent(busca)}`);

    const box = document.getElementById("listaExamesBusca");
    box.innerHTML = "";

    if (!json.data || json.data.length === 0) {
      box.innerHTML = `<div class="empty"><p>Nenhum exame encontrado para a cidade ${getCidadeLogada()}.</p></div>`;
      return;
    }

    json.data.slice(0, 100).forEach((exame) => {
      const div = document.createElement("div");
      div.className = "exam-item";

      div.innerHTML = `
        <div>
          <strong>${exame.codexam || ""} - ${exame.nomeexam || ""}</strong>
          <small>Cidade: ${exame.cidexam || ""} • ${dinheiro(exame.vlrexam)}</small>
        </div>
        <button type="button">Adicionar</button>
      `;

      div.querySelector("button").onclick = () => adicionarExame(exame);
      box.appendChild(div);
    });
  } catch (error) {
    toast(error.message);
  }
}

function adicionarExame(exame) {
  const jaExiste = examesTemp.some((x) => String(x.id) === String(exame.id));

  if (jaExiste) {
    toast("Esse exame já foi adicionado.");
    return;
  }

  examesTemp.push(exame);
  renderTemp();
}

function removerExame(id) {
  examesTemp = examesTemp.filter((x) => String(x.id) !== String(id));
  renderTemp();
}

function renderTemp() {
  const lista = document.getElementById("listaTemp");
  const vazio = document.getElementById("vazioTemp");
  const contador = document.getElementById("contadorExames");

  lista.innerHTML = "";

  contador.textContent =
    examesTemp.length === 0
      ? "Nenhum exame"
      : examesTemp.length === 1
      ? "1 exame"
      : `${examesTemp.length} exames`;

  vazio.style.display = examesTemp.length === 0 ? "block" : "none";

  examesTemp.forEach((exame) => {
    const div = document.createElement("div");
    div.className = "temp-item";

    div.innerHTML = `
      <div>
        <strong>${exame.codexam || ""} - ${exame.nomeexam || ""}</strong>
        <small>Cidade: ${exame.cidexam || ""} • ${dinheiro(exame.vlrexam)}</small>
      </div>
      <button type="button">Remover</button>
    `;

    div.querySelector("button").onclick = () => removerExame(exame.id);
    lista.appendChild(div);
  });
}

async function lancarDados() {
  try {
    const pacientetxt = document.getElementById("pacientetxt").value.trim();
    const nascimento = document.getElementById("nascimento").value;
    const suscpf = document.getElementById("suscpf").value.trim();
    const data = document.getElementById("data").value;

    if (!pacientetxt) {
      toast("Informe o paciente.");
      document.getElementById("pacientetxt").focus();
      return;
    }

    if (!nascimento) {
      toast("Informe a data de nascimento.");
      document.getElementById("nascimento").focus();
      return;
    }

    if (!suscpf) {
      toast("Informe o CPF/SUS.");
      document.getElementById("suscpf").focus();
      return;
    }

    if (!data) {
      toast("Informe a data do exame.");
      document.getElementById("data").focus();
      return;
    }

    if (examesTemp.length === 0) {
      toast("Adicione pelo menos um exame.");
      return;
    }

    const payload = {
      paciente: pacientetxt,
      pacientetxt,
      nascimento,
      data,
      suscpf,
      exames: examesTemp,
      cidadeUsuario: getCidadeLogada(),
    };

    const json = await api("/api/relatorios/lancar", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    toast(`${json.total} exame(s) lançado(s) com sucesso.`);

    examesTemp = [];
    renderTemp();

    document.getElementById("pacientetxt").value = "";
    document.getElementById("nascimento").value = "";
    document.getElementById("suscpf").value = "";

    carregarRelatorios();
  } catch (error) {
    toast(error.message);
  }
}

async function carregarRelatorios() {
  try {
    if (!usuarioLogado) return;

    const busca = document.getElementById("buscaRelatorio").value.trim();
    const dataIni = document.getElementById("filtroDataIni").value;
    const dataFim = document.getElementById("filtroDataFim").value;

    const params = new URLSearchParams();

    if (busca) params.set("busca", busca);
    if (dataIni) params.set("dataIni", dataIni);
    if (dataFim) params.set("dataFim", dataFim);

    const json = await api(`/api/relatorios?${params.toString()}`);

    const lista = document.getElementById("listaRelatorios");
    lista.innerHTML = "";

    if (!json.data || json.data.length === 0) {
      lista.innerHTML = `<div class="empty"><p>Nenhum registro encontrado para essa cidade/período.</p></div>`;
      return;
    }

    json.data.forEach((r) => {
      const div = document.createElement("div");
      div.className = "report-item";

      div.innerHTML = `
        <div>
          <strong>${r.pacientetxt || r.paciente || ""}</strong>
          <small>
            ${r.exametxtcod || ""} - ${r.exametxtnome || ""}<br>
            Nasc.: ${dataBR(r.nascimento)} • Data: ${dataBR(r.data)}<br>
            CPF/SUS: ${r.suscpf || ""} • Cidade: ${r.CIDADE || ""}<br>
            Valor: ${dinheiro(r.valor)}
          </small>
        </div>
        <div class="report-actions">
          <button class="edit-btn">Editar</button>
          <button class="delete-btn">Excluir</button>
        </div>
      `;

      div.querySelector(".edit-btn").onclick = () => abrirModalRelatorio(r);
      div.querySelector(".delete-btn").onclick = () => excluirRegistro(r.id);

      lista.appendChild(div);
    });
  } catch (error) {
    toast(error.message);
  }
}

function imprimirPeriodo() {
  const dataIni = document.getElementById("filtroDataIni").value;
  const dataFim = document.getElementById("filtroDataFim").value;

  if (!dataIni || !dataFim) {
    toast("Informe data inicial e data final para imprimir.");
    return;
  }

  const params = new URLSearchParams();
  params.set("dataIni", dataIni);
  params.set("dataFim", dataFim);
  params.set("cidade", getCidadeLogada());

  window.open(`/api/relatorios/imprimir?${params.toString()}`, "_blank");
}

function abrirModalRelatorio(r) {
  document.getElementById("editId").value = r.id;
  document.getElementById("editPaciente").value = r.pacientetxt || r.paciente || "";
  document.getElementById("editNascimento").value = r.nascimento || "";
  document.getElementById("editSusCpf").value = r.suscpf || "";
  document.getElementById("editData").value = r.data || "";
  document.getElementById("editCod").value = r.exametxtcod || "";
  document.getElementById("editNome").value = r.exametxtnome || "";
  document.getElementById("editValor").value = r.valor || 0;

  document.getElementById("modalRelatorio").classList.remove("hidden");
}

function fecharModalRelatorio() {
  document.getElementById("modalRelatorio").classList.add("hidden");
}

async function salvarEdicaoRelatorio() {
  try {
    const id = document.getElementById("editId").value;

    const payload = {
      paciente: document.getElementById("editPaciente").value.trim(),
      pacientetxt: document.getElementById("editPaciente").value.trim(),
      nascimento: document.getElementById("editNascimento").value,
      suscpf: document.getElementById("editSusCpf").value.trim(),
      data: document.getElementById("editData").value,
      exametxtcod: document.getElementById("editCod").value.trim(),
      exametxtnome: document.getElementById("editNome").value.trim(),
      valor: Number(document.getElementById("editValor").value || 0),
      cidadeUsuario: getCidadeLogada(),
    };

    await api(`/api/relatorios/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });

    fecharModalRelatorio();
    toast("Registro atualizado com sucesso.");
    carregarRelatorios();
  } catch (error) {
    toast(error.message);
  }
}

async function excluirRegistro(id) {
  const ok = await confirmar("Excluir registro", "Deseja excluir este registro?");
  if (!ok) return;

  try {
    await api(`/api/relatorios/${id}`, { method: "DELETE" });
    toast("Registro excluído.");
    carregarRelatorios();
  } catch (error) {
    toast(error.message);
  }
}

async function carregarCadastroExames() {
  try {
    if (!usuarioLogado) return;

    const busca = document.getElementById("buscaCadastroExame").value.trim();
    const json = await api(`/api/exames?busca=${encodeURIComponent(busca)}`);

    const lista = document.getElementById("listaCadastroExames");
    lista.innerHTML = "";

    if (!json.data || json.data.length === 0) {
      lista.innerHTML = `<div class="empty"><p>Nenhum exame cadastrado para a cidade ${getCidadeLogada()}.</p></div>`;
      return;
    }

    json.data.forEach((exame) => {
      const div = document.createElement("div");
      div.className = "report-item";

      div.innerHTML = `
        <div>
          <strong>${exame.codexam || ""} - ${exame.nomeexam || ""}</strong>
          <small>
            Cidade: ${exame.cidexam || ""}<br>
            Valor: ${dinheiro(exame.vlrexam)}
          </small>
        </div>
        <div class="report-actions">
          <button class="edit-btn">Editar</button>
          <button class="delete-btn">Excluir</button>
        </div>
      `;

      div.querySelector(".edit-btn").onclick = () => editarExame(exame);
      div.querySelector(".delete-btn").onclick = () => excluirExame(exame.id);

      lista.appendChild(div);
    });
  } catch (error) {
    toast(error.message);
  }
}

function novoExame() {
  document.getElementById("tituloModalExame").textContent = "Novo Exame";
  document.getElementById("examEditId").value = "";
  document.getElementById("examCod").value = "";
  document.getElementById("examNome").value = "";
  document.getElementById("examValor").value = "0";
  document.getElementById("cidadeExameModal").textContent = getCidadeLogada();
  document.getElementById("modalExame").classList.remove("hidden");
}

function editarExame(exame) {
  document.getElementById("tituloModalExame").textContent = "Editar Exame";
  document.getElementById("examEditId").value = exame.id;
  document.getElementById("examCod").value = exame.codexam || "";
  document.getElementById("examNome").value = exame.nomeexam || "";
  document.getElementById("examValor").value = exame.vlrexam || 0;
  document.getElementById("cidadeExameModal").textContent = getCidadeLogada();
  document.getElementById("modalExame").classList.remove("hidden");
}

function fecharModalExame() {
  document.getElementById("modalExame").classList.add("hidden");
}

async function salvarExame() {
  try {
    const id = document.getElementById("examEditId").value;

    const payload = {
      codexam: document.getElementById("examCod").value.trim(),
      nomeexam: document.getElementById("examNome").value.trim(),
      vlrexam: Number(document.getElementById("examValor").value || 0),
      cidadeUsuario: getCidadeLogada(),
    };

    if (!payload.codexam) {
      toast("Informe o código do exame.");
      document.getElementById("examCod").focus();
      return;
    }

    if (!payload.nomeexam) {
      toast("Informe o nome do exame.");
      document.getElementById("examNome").focus();
      return;
    }

    if (id) {
      await api(`/api/exames/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      toast("Exame atualizado com sucesso.");
    } else {
      await api("/api/exames", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      toast("Exame incluído com sucesso.");
    }

    fecharModalExame();
    carregarCadastroExames();
    carregarExames();
  } catch (error) {
    toast(error.message);
  }
}

async function excluirExame(id) {
  const ok = await confirmar("Excluir exame", "Deseja excluir este exame?");
  if (!ok) return;

  try {
    await api(`/api/exames/${id}`, {
      method: "DELETE",
    });

    toast("Exame excluído.");
    carregarCadastroExames();
    carregarExames();

    examesTemp = examesTemp.filter((x) => String(x.id) !== String(id));
    renderTemp();
  } catch (error) {
    toast(error.message);
  }
}
