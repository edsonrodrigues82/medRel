require("dotenv").config();

const express = require("express");
const path = require("path");

const app = express();

const PORT = process.env.PORT || 3000;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || SUPABASE_ANON_KEY === "COLE_SUA_ANON_KEY_AQUI") {
  console.error("Configure SUPABASE_URL e SUPABASE_ANON_KEY corretamente no arquivo .env");
  process.exit(1);
}

app.use(express.json({ limit: "10mb" }));

app.use((req, res, next) => {
  if (req.path.startsWith("/api/")) {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
  }
  next();
});

app.use(express.static(path.join(__dirname, "public")));

function supabaseHeaders(extra = {}) {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
    ...extra,
  };
}

function onlyDate(value) {
  if (!value) return null;
  return String(value).substring(0, 10);
}

function esc(value) {
  return encodeURIComponent(String(value || ""));
}

function cleanCity(value) {
  return String(value || "").trim();
}

async function supabaseRequest(endpoint, options = {}) {
  const baseUrl = SUPABASE_URL.replace(/\/+$/, "");
  const url = `${baseUrl}/rest/v1/${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      ...supabaseHeaders(),
      ...(options.headers || {}),
    },
  });

  const text = await response.text();

  let data = null;

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    const message =
      data && data.message
        ? data.message
        : typeof data === "string"
        ? data
        : `Erro HTTP ${response.status}`;

    throw new Error(message);
  }

  return data;
}

function cidadeObrigatoria(req) {
  const cidade = cleanCity(req.headers["x-user-city"] || req.query.cidade || req.body?.cidadeUsuario);
  return cidade;
}

app.post("/api/login", async (req, res) => {
  try {
    const { nomeuser, senhauser } = req.body || {};

    if (!nomeuser || !String(nomeuser).trim()) {
      return res.status(400).json({ ok: false, error: "Informe o usuário." });
    }

    if (!senhauser || !String(senhauser).trim()) {
      return res.status(400).json({ ok: false, error: "Informe a senha." });
    }

    const nome = esc(String(nomeuser).trim());
    const senha = esc(String(senhauser).trim());

    const endpoint =
      `medUser?select=id,nomeuser,cidadeuser&nomeuser=eq.${nome}&senhauser=eq.${senha}&limit=1`;

    const data = await supabaseRequest(endpoint, { method: "GET" });

    if (!data || data.length === 0) {
      return res.status(401).json({ ok: false, error: "Usuário ou senha inválidos." });
    }

    const user = data[0];

    if (!user.cidadeuser || !String(user.cidadeuser).trim()) {
      return res.status(401).json({ ok: false, error: "Usuário sem cidade cadastrada." });
    }

    res.json({
      ok: true,
      user: {
        id: user.id,
        nomeuser: user.nomeuser,
        cidadeuser: user.cidadeuser,
      },
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.get("/api/exames", async (req, res) => {
  try {
    const cidade = cidadeObrigatoria(req);

    if (!cidade) {
      return res.status(401).json({ ok: false, error: "Cidade do usuário não informada. Faça login novamente." });
    }

    const busca = (req.query.busca || "").trim();

    const params = [
      "select=id,created_at,codexam,nomeexam,vlrexam,cidexam",
      `cidexam=eq.${esc(cidade)}`,
      "order=nomeexam.asc",
      "limit=1000",
    ];

    if (busca) {
      const filtro = encodeURIComponent(
        `codexam.ilike.*${busca}*,nomeexam.ilike.*${busca}*`
      );
      params.push(`or=(${filtro})`);
    }

    const endpoint = `medExames?${params.join("&")}`;

    const data = await supabaseRequest(endpoint, { method: "GET" });
    res.json({ ok: true, data, cidade });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.post("/api/exames", async (req, res) => {
  try {
    const cidade = cidadeObrigatoria(req);
    const body = req.body || {};

    if (!cidade) {
      return res.status(401).json({ ok: false, error: "Cidade do usuário não informada. Faça login novamente." });
    }

    if (!body.codexam || !String(body.codexam).trim()) {
      return res.status(400).json({ ok: false, error: "Informe o código do exame." });
    }

    if (!body.nomeexam || !String(body.nomeexam).trim()) {
      return res.status(400).json({ ok: false, error: "Informe o nome do exame." });
    }

    const payload = {
      codexam: String(body.codexam).trim(),
      nomeexam: String(body.nomeexam).trim(),
      vlrexam: body.vlrexam === "" || body.vlrexam === null || body.vlrexam === undefined ? 0 : Number(body.vlrexam),
      cidexam: cidade,
    };

    const data = await supabaseRequest("medExames", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    res.json({ ok: true, data });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.patch("/api/exames/:id", async (req, res) => {
  try {
    const cidade = cidadeObrigatoria(req);
    const id = Number(req.params.id);

    if (!cidade) {
      return res.status(401).json({ ok: false, error: "Cidade do usuário não informada. Faça login novamente." });
    }

    if (!id) {
      return res.status(400).json({ ok: false, error: "ID inválido." });
    }

    const body = req.body || {};

    if (!body.codexam || !String(body.codexam).trim()) {
      return res.status(400).json({ ok: false, error: "Informe o código do exame." });
    }

    if (!body.nomeexam || !String(body.nomeexam).trim()) {
      return res.status(400).json({ ok: false, error: "Informe o nome do exame." });
    }

    const payload = {
      codexam: String(body.codexam).trim(),
      nomeexam: String(body.nomeexam).trim(),
      vlrexam: body.vlrexam === "" || body.vlrexam === null || body.vlrexam === undefined ? 0 : Number(body.vlrexam),
      cidexam: cidade,
    };

    const data = await supabaseRequest(`medExames?id=eq.${id}&cidexam=eq.${esc(cidade)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });

    res.json({ ok: true, data });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.delete("/api/exames/:id", async (req, res) => {
  try {
    const cidade = cidadeObrigatoria(req);
    const id = Number(req.params.id);

    if (!cidade) {
      return res.status(401).json({ ok: false, error: "Cidade do usuário não informada. Faça login novamente." });
    }

    if (!id) {
      return res.status(400).json({ ok: false, error: "ID inválido." });
    }

    await supabaseRequest(`medExames?id=eq.${id}&cidexam=eq.${esc(cidade)}`, {
      method: "DELETE",
    });

    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.get("/api/relatorios", async (req, res) => {
  try {
    const cidade = cidadeObrigatoria(req);

    if (!cidade) {
      return res.status(401).json({ ok: false, error: "Cidade do usuário não informada. Faça login novamente." });
    }

    const busca = (req.query.busca || "").trim();
    const dataIni = onlyDate(req.query.dataIni);
    const dataFim = onlyDate(req.query.dataFim);

    const params = [
      "select=id,paciente,pacientetxt,nascimento,exametxtcod,exametxtnome,valor,data,suscpf,CIDADE",
      `CIDADE=eq.${esc(cidade)}`,
      "order=pacientetxt.asc",
      "order=data.asc",
      "limit=5000",
    ];

    if (dataIni) params.push(`data=gte.${esc(dataIni)}`);
    if (dataFim) params.push(`data=lte.${esc(dataFim)}`);

    if (busca) {
      const filtro = encodeURIComponent(
        `pacientetxt.ilike.*${busca}*,paciente.ilike.*${busca}*,suscpf.ilike.*${busca}*,exametxtnome.ilike.*${busca}*,exametxtcod.ilike.*${busca}*`
      );
      params.push(`or=(${filtro})`);
    }

    const endpoint = `medRelatorio?${params.join("&")}`;
    const data = await supabaseRequest(endpoint, { method: "GET" });

    res.json({ ok: true, data, cidade });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.post("/api/relatorios/lancar", async (req, res) => {
  try {
    const cidadeLogin = cidadeObrigatoria(req);
    const { paciente, pacientetxt, nascimento, data, suscpf, exames } = req.body;

    if (!cidadeLogin) {
      return res.status(401).json({ ok: false, error: "Cidade do usuário não informada. Faça login novamente." });
    }

    if (!pacientetxt || !String(pacientetxt).trim()) {
      return res.status(400).json({ ok: false, error: "Informe o paciente." });
    }

    if (!nascimento) {
      return res.status(400).json({ ok: false, error: "Informe a data de nascimento." });
    }

    if (!data) {
      return res.status(400).json({ ok: false, error: "Informe a data do exame." });
    }

    if (!suscpf || !String(suscpf).trim()) {
      return res.status(400).json({ ok: false, error: "Informe o CPF/SUS." });
    }

    if (!Array.isArray(exames) || exames.length === 0) {
      return res.status(400).json({ ok: false, error: "Adicione pelo menos um exame." });
    }

    const registros = exames.map((exame) => ({
      paciente: paciente || pacientetxt,
      pacientetxt: pacientetxt,
      nascimento: onlyDate(nascimento),
      exametxtcod: exame.codexam || exame.exametxtcod || "",
      exametxtnome: exame.nomeexam || exame.exametxtnome || "",
      valor: exame.vlrexam ?? exame.valor ?? 0,
      data: onlyDate(data),
      suscpf: suscpf,
      CIDADE: cidadeLogin,
    }));

    const retorno = await supabaseRequest("medRelatorio", {
      method: "POST",
      body: JSON.stringify(registros),
    });

    res.json({ ok: true, data: retorno, total: registros.length, cidade: cidadeLogin });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.patch("/api/relatorios/:id", async (req, res) => {
  try {
    const cidadeLogin = cidadeObrigatoria(req);
    const id = Number(req.params.id);

    if (!cidadeLogin) {
      return res.status(401).json({ ok: false, error: "Cidade do usuário não informada. Faça login novamente." });
    }

    if (!id) {
      return res.status(400).json({ ok: false, error: "ID inválido." });
    }

    const body = req.body || {};

    const payload = {
      paciente: body.paciente || body.pacientetxt || null,
      pacientetxt: body.pacientetxt || null,
      nascimento: onlyDate(body.nascimento),
      exametxtcod: body.exametxtcod || null,
      exametxtnome: body.exametxtnome || null,
      valor: body.valor ?? 0,
      data: onlyDate(body.data),
      suscpf: body.suscpf || null,
      CIDADE: cidadeLogin,
    };

    const retorno = await supabaseRequest(`medRelatorio?id=eq.${id}&CIDADE=eq.${esc(cidadeLogin)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });

    res.json({ ok: true, data: retorno });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.delete("/api/relatorios/:id", async (req, res) => {
  try {
    const cidadeLogin = cidadeObrigatoria(req);
    const id = Number(req.params.id);

    if (!cidadeLogin) {
      return res.status(401).json({ ok: false, error: "Cidade do usuário não informada. Faça login novamente." });
    }

    if (!id) {
      return res.status(400).json({ ok: false, error: "ID inválido." });
    }

    await supabaseRequest(`medRelatorio?id=eq.${id}&CIDADE=eq.${esc(cidadeLogin)}`, {
      method: "DELETE",
    });

    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.get("/api/relatorios/imprimir", async (req, res) => {
  try {
    const cidade = cidadeObrigatoria(req);

    if (!cidade) {
      return res.status(401).send("Cidade do usuário não informada. Faça login novamente.");
    }

    const dataIni = onlyDate(req.query.dataIni);
    const dataFim = onlyDate(req.query.dataFim);

    if (!dataIni || !dataFim) {
      return res.status(400).send("Informe data inicial e data final.");
    }

    const params = [
      "select=id,paciente,pacientetxt,nascimento,exametxtcod,exametxtnome,valor,data,suscpf,CIDADE",
      `CIDADE=eq.${esc(cidade)}`,
      `data=gte.${esc(dataIni)}`,
      `data=lte.${esc(dataFim)}`,
      "order=pacientetxt.asc",
      "order=data.asc",
      "limit=10000",
    ];

    const registros = await supabaseRequest(`medRelatorio?${params.join("&")}`, { method: "GET" });

    const html = gerarHtmlRelatorio(registros || [], dataIni, dataFim, cidade);

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(html);
  } catch (error) {
    res.status(500).send(`Erro ao gerar relatório: ${error.message}`);
  }
});

function formatDateBR(value) {
  if (!value) return "";
  const [a, m, d] = String(value).substring(0, 10).split("-");
  if (!a || !m || !d) return "";
  return `${d}/${m}/${a}`;
}

function formatMoney(value) {
  const n = Number(value || 0);
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function chavePaciente(r) {
  return [
    r.pacientetxt || r.paciente || "",
    r.nascimento || "",
    r.suscpf || "",
  ].join("||");
}

function gerarHtmlRelatorio(registros, dataIni, dataFim, cidade) {
  const grupos = new Map();
  const resumoExames = new Map();

  for (const r of registros) {

    const nomeResumo = String(r.exametxtnome || "").trim().toUpperCase();

    if (nomeResumo) {
      resumoExames.set(
        nomeResumo,
        (resumoExames.get(nomeResumo) || 0) + 1
      );
    }
    const chave = chavePaciente(r);
    if (!grupos.has(chave)) {
      grupos.set(chave, {
        paciente: r.pacientetxt || r.paciente || "",
        nascimento: r.nascimento || "",
        suscpf: r.suscpf || "",
        exames: [],
      });
    }
    grupos.get(chave).exames.push(r);
  }

  let totalGeral = 0;

  const gruposHtml = Array.from(grupos.values()).map((g) => {
    let totalPaciente = 0;

    const linhas = g.exames.map((e) => {
      const valor = Number(e.valor || 0);
      totalPaciente += valor;
      totalGeral += valor;

      return `
        <tr>
          <td class="cod">${escapeHtml(e.exametxtcod)}</td>
          <td class="exame">${escapeHtml(e.exametxtnome)}</td>
          <td class="valor">${formatMoney(valor)}</td>
          <td class="data">${formatDateBR(e.data)}</td>
        </tr>
      `;
    }).join("");

    return `
      <section class="paciente-bloco">
        <div class="linha-paciente">
          <div><strong>Nome Paciente:</strong> ${escapeHtml(g.paciente)}</div>
          <div><strong>SUS/CPF:</strong> ${escapeHtml(g.suscpf)}</div>
        </div>
        <div class="linha-nascimento"><strong>Nascimento:</strong> ${formatDateBR(g.nascimento)}</div>

        <table>
          <thead>
            <tr>
              <th class="cod">Cod Exame</th>
              <th class="exame">Exame</th>
              <th class="valor">Valor</th>
              <th class="data">Data Exame</th>
            </tr>
          </thead>
          <tbody>
            ${linhas}
            <tr class="total">
              <td colspan="2">Total:</td>
              <td>${formatMoney(totalPaciente)}</td>
              <td></td>
            </tr>
          </tbody>
        </table>
      </section>
    `;
  }).join("");

  const resumoHtml = Array.from(resumoExames.entries())
    .sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'))
    .map(([nome, qtd]) => `
      <tr>
        <td>${escapeHtml(nome)}</td>
        <td style="text-align:right;font-weight:bold;">${qtd}</td>
      </tr>
    `)
    .join("");

  return `<!doctype html>
<html lang="pt-br">
<head>
<meta charset="utf-8">
<title>Relatório de Exames</title>
<style>
  @page { size: A4; margin: 8mm 10mm; }

  body {
    font-family: Arial, Helvetica, sans-serif;
    color: #111;
    margin: 0;
    font-size: 10.5px;
  }

  .print-actions {
    position: sticky;
    top: 0;
    background: #ffffff;
    padding: 10px;
    border-bottom: 1px solid #ddd;
    display: flex;
    gap: 8px;
    justify-content: center;
    z-index: 5;
  }

  .print-actions button {
    border: 0;
    background: #008c95;
    color: #fff;
    font-weight: bold;
    border-radius: 7px;
    padding: 9px 14px;
    cursor: pointer;
  }

  .header { text-align: center; margin-bottom: 6px; }
  .logo { font-size: 27px; font-weight: 900; color: #b41515; letter-spacing: 1.5px; line-height: 1; }
  .sublogo { color: #555; font-size: 8.5px; margin-top: 1px; }
  .titulo { font-size: 10px; margin-top: 4px; letter-spacing: .2px; }
  .periodo { margin-top: 3px; font-size: 10.5px; font-weight: bold; }
  .cidade { margin-top: 2px; font-size: 10px; }
  .paciente-bloco { margin-top: 6px; page-break-inside: avoid; }

  .linha-paciente {
    display: grid;
    grid-template-columns: 1fr 180px;
    border-top: 1px solid #555;
    padding-top: 3px;
    gap: 8px;
  }

  .linha-nascimento { margin: 2px 0 3px; }

  table { width: 100%; border-collapse: collapse; table-layout: fixed; }

  th, td {
    border: 1px solid #888;
    padding: 1.8px 4px;
    vertical-align: top;
  }

  th { text-align: center; font-weight: bold; background: #f4f4f4; }

  .cod { width: 78px; }
  .valor { width: 82px; text-align: right; }
  .data { width: 90px; text-align: center; }
  .exame { width: auto; }

  tr.total td { font-weight: bold; border-left: 0; border-right: 0; }
  tr.total td:first-child { text-align: right; }

  .resumo-final {
    margin-top: 10px;
    border-top: 2px solid #333;
    padding-top: 6px;
    font-size: 12px;
    font-weight: bold;
    text-align: right;
  }

  @media print {
    .print-actions { display: none; }
    body { font-size: 9.5px; }
    .logo { font-size: 25px; }
  }
</style>
</head>
<body>
  <div class="print-actions">
    <button onclick="window.print()">Imprimir / Salvar PDF</button>
    <button onclick="window.close()">Fechar</button>
  </div>

  <div class="header">
    <div class="logo">ODONTOLAB</div>
    <div class="sublogo">A sua saúde é importante para nós</div>
    <div class="titulo">RELATÓRIO ODONTOLAB REFERENTE AOS EXAMES REALIZADOS DURANTE O PERÍODO DE:</div>
    <div class="periodo">${formatDateBR(dataIni)} &nbsp;&nbsp; A &nbsp;&nbsp; ${formatDateBR(dataFim)}</div>
    <div class="cidade">Cidade: ${escapeHtml(cidade)}</div>
  </div>

  ${gruposHtml || '<p>Nenhum registro encontrado para este período.</p>'}

  <section style="margin-top:18px;page-break-inside:avoid;">
    <h2 style="
      margin:0 0 8px;
      padding:6px 8px;
      background:#f0f0f0;
      border:1px solid #999;
      font-size:14px;
      text-align:center;
    ">
      RESUMO
    </h2>

    <table>
      <thead>
        <tr>
          <th style="text-align:left;">NOME DO EXAME</th>
          <th style="width:120px;">QUANTIDADE</th>
        </tr>
      </thead>
      <tbody>
        ${resumoHtml}
      </tbody>
    </table>
  </section>

  <div class="resumo-final">Total geral: ${formatMoney(totalGeral)}</div>

  <script>
    window.addEventListener("load", () => {
      setTimeout(() => window.print(), 500);
    });
  </script>
</body>
</html>`;
}

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Med Relatorio Ajustado rodando em http://localhost:${PORT}`);
});
