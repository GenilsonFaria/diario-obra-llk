// Diário de Obra LLK: telas, gravação no celular, fotos e assinaturas.
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const hoje = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const slug = s => (s || 'obra').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'obra';
const FUNCOES = ['Encarregado', 'Pedreiro', 'Servente', 'Carpinteiro', 'Armador', 'Azulejista', 'Gesseiro', 'Pintor', 'Eletricista', 'Encanador'];
const PASSOS = [['dados', 'Dados'], ['equipe', 'Equipe'], ['servicos', 'Serviços'], ['recursos', 'Materiais'], ['seguranca', 'Segurança'], ['fotos', 'Fotos'], ['fim', 'Assinar e enviar']];

/* ---------- banco de dados no celular ---------- */
const DB = (() => {
  let p;
  const abrir = () => p ||= new Promise((ok, er) => {
    const r = indexedDB.open('diario-obra-llk', 2);
    r.onupgradeneeded = () => ['diarios', 'fotos', 'obras', 'colaboradores', 'presencas'].forEach(s => { if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); });
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => er(r.error);
  });
  const op = async (loja, modo, f) => {
    const db = await abrir();
    return new Promise((ok, er) => { const t = db.transaction(loja, modo), r = f(t.objectStore(loja)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => er(t.error); });
  };
  return { todos: l => op(l, 'readonly', s => s.getAll()), ler: (l, id) => op(l, 'readonly', s => s.get(id)), gravar: (l, o) => op(l, 'readwrite', s => s.put(o)), apagar: (l, id) => op(l, 'readwrite', s => s.delete(id)) };
})();

/* ---------- utilidades de tela ---------- */
let tAviso;
function avisar(t, ms = 4000) { const a = $('#aviso'); a.textContent = t; a.className = 'v'; clearTimeout(tAviso); tAviso = setTimeout(() => a.className = '', ms); }
const topo = (titulo, volta, dir = '') => $('#topo').innerHTML = `<div class="barra">${volta ? `<a href="${volta}" aria-label="Voltar">&#8592;</a>` : ''}<h1>${esc(titulo)}</h1>${dir}</div>`;
const abas = at => {
  topo('LLK Obras', '', '<a href="#/ajustes">Ajustes</a>');
  $('#topo').insertAdjacentHTML('beforeend', `<nav class="passos" aria-label="Seções">${[['diarios', 'Diários'], ['colaboradores', 'Equipe'], ['obras', 'Obras']].map(([k, n]) => `<a data-r href="#/${k}" ${k === at ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`);
};
const ir = h => { location.hash = h; };
const inp = (p, r, v, ex = '') => `<label>${r}<input data-p="${p}" value="${esc(v)}" ${ex}></label>`;
const area = (p, r, v, ex = '') => `<label>${r}<textarea data-p="${p}" ${ex}>${esc(v)}</textarea></label>`;
const sel = (p, r, v, ops) => `<label>${r}<select data-p="${p}">${ops.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
const radios = (p, v, ops, rot) => `<div class="op" role="radiogroup" aria-label="${esc(rot)}">${ops.map(o => `<label><input type="radio" name="${p}" data-p="${p}" value="${esc(o)}" ${o === v ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>`;

/* ---------- diário aberto ---------- */
let D = null, tSalvar = null, salvando = Promise.resolve();
const travado = d => !!(d.ass.sup || d.ass.eng);
function mudou() { D.rev++; D.alterado = Date.now(); clearTimeout(tSalvar); tSalvar = setTimeout(salvar, 350); }
function salvar() {
  clearTimeout(tSalvar); tSalvar = null;
  if (!D) return salvando;
  const copia = structuredClone(D);
  return salvando = salvando.catch(() => { }).then(() => DB.gravar('diarios', copia)).catch(e => { avisar('Não consegui salvar no celular. Verifique o espaço livre.', 8000); throw e; });
}
document.addEventListener('visibilitychange', () => { if (document.hidden && tSalvar) salvar(); });
const definir = (o, p, v) => { const k = p.split('.'), u = k.pop(); k.reduce((a, c) => a[c], o)[u] = v; };

async function novoDiario(obra) {
  const ja = (await DB.todos('diarios')).find(x => x.obraId === obra.id && x.data === hoje());
  if (ja && confirm(`Já existe o diário de hoje desta obra (RDO ${String(ja.numero).padStart(3, '0')}). Abrir esse em vez de criar outro?`)) return ir(`#/d/${ja.id}/equipe`);
  await trazerPres(obra.id, hoje());
  const pres = await efetivoDaPresenca(obra.id, hoje()), nomes = await presentesDoDia(obra.id, hoje());
  const ds = (await DB.todos('diarios')).filter(d => d.obraId === obra.id).sort((a, b) => b.data.localeCompare(a.data) || b.numero - a.numero), u = ds[0];
  const cl = () => ({ t: '', parado: false });
  const d = {
    v: 1, id: uid(), obraId: obra.id, obra: { nome: obra.nome, contratante: obra.contratante, endereco: obra.endereco }, data: hoje(),
    numero: ds.reduce((m, x) => Math.max(m, +x.numero || 0), 0) + 1, responsavel: u?.responsavel || obra.supervisor || '',
    inicio: u?.inicio || '07:00', intervalo: u?.intervalo || '1 hora', termino: u?.termino || '17:00',
    clima: { manha: cl(), tarde: cl(), noite: cl() },
    efetivo: pres || [], presentes: nomes || [],
    servicos: [{ local: '', desc: '', qtd: '', sit: 'Em andamento' }], equipamentos: structuredClone(u?.equipamentos || []), materiais: [],
    seg: { dds: '', tema: '', epi: '', area: '', acidente: '', acidenteDesc: '' }, ocorrencias: '', programacao: '', obsEng: '',
    fotos: [], ass: { sup: null, eng: null }, rev: 1, criado: Date.now(), alterado: Date.now(), sync: null, fila: false
  };
  await DB.gravar('diarios', d); ir(`#/d/${d.id}/equipe`);
}

const etiquetas = d => {
  const n = !!d.ass.sup + !!d.ass.eng;
  return `<span class="et ${n === 2 ? 'ok' : ''}">${n === 2 ? 'Assinado' : n ? 'Falta 1 assinatura' : 'Sem assinatura'}</span>` +
    (d.sync?.rev === d.rev ? '<span class="et ok">Transmitido</span>' : d.fila ? '<span class="et al">Aguardando internet</span>' : d.sync ? '<span class="et al">Alterado depois de transmitir</span>' : '<span class="et al">Só neste celular</span>');
};

/* ---------- telas ---------- */
async function telaInicio() {
  const h = location.hash; abas('diarios');
  const ds = (await DB.todos('diarios')).sort((a, b) => b.data.localeCompare(a.data) || b.criado - a.criado), obras = await ativos('obras'); if (location.hash !== h) return;
  if (GH.pronto() && localStorage.getItem('diariollk.expirou')) setTimeout(() => $('#tela')?.insertAdjacentHTML('afterbegin', '<div class="cartao" style="border-color:var(--erro)"><b>Acesso ao GitHub expirado</b>Os diários continuam salvos aqui, mas não são transmitidos. Peça um novo link de acesso ao supervisor.</div>'), 0);
  const filtro = sessionStorage.getItem('filtro') || '', lista = ds.filter(d => !filtro || d.obraId === filtro);
  $('#tela').innerHTML = (obras.length > 1 ? `<label>Mostrar obra<select id="filtro"><option value="">Todas</option>${obras.map(o => `<option value="${esc(o.id)}" ${o.id === filtro ? 'selected' : ''}>${esc(o.nome)}</option>`).join('')}</select></label><br>` : '') +
    (lista.map(d => `<a class="cartao" href="#/d/${d.id}/dados"><b>${esc(d.obra.nome)}</b>${dataBR(d.data)}, ${diaSemana(d.data)}. RDO ${String(d.numero).padStart(3, '0')}<br>${etiquetas(d)}</a>`).join('') ||
      `<h2>Nenhum diário ainda</h2><p>${obras.length ? 'Toque em Novo diário para registrar o dia de hoje.' : 'Cadastre a primeira obra. Depois é só criar um diário por dia.'}</p>`) +
    (ds.length ? '<a class="b l" href="#/mes">Presença do mês em Excel</a>' : '') + (GH.pronto() ? '<a class="b l" href="#/buscar">Buscar diários no GitHub</a>' : '<p class="leve">A transmissão para o GitHub ainda não foi configurada. Toque em Ajustes.</p>');
  $('#rodape').innerHTML = `<div><button class="b p" data-a="novo">${obras.length ? 'Novo diário' : 'Cadastrar obra'}</button></div>`;
  const f = $('#filtro'); if (f) f.onchange = () => { sessionStorage.setItem('filtro', f.value); rota(); };
}
async function telaObras() {
  const h = location.hash; abas('obras');
  const os = await ativos('obras'); if (location.hash !== h) return;
  $('#tela').innerHTML = os.map(o => `<a class="cartao" href="#/obra/${esc(o.id)}"><b>${esc(o.nome)}</b>${esc(o.contratante || 'Sem contratante')}</a>`).join('') || '<p>Nenhuma obra cadastrada.</p>';
  $('#rodape').innerHTML = '<div><a class="b p" href="#/obra/nova">Cadastrar obra</a></div>';
}
async function telaObra(id) {
  if (!await exigirSenha()) return ir('#/obras');
  const h = location.hash;
  const o = (id !== 'nova' && await DB.ler('obras', id)) || { nome: '', contratante: '', endereco: '', supervisor: '', engenheiro: '', crea: '' };
  if (location.hash !== h) return;
  topo(id === 'nova' ? 'Nova obra' : 'Editar obra', '#/obras');
  $('#tela').innerHTML = `<form id="f">${[['nome', 'Nome da obra', 'required'], ['contratante', 'Contratante'], ['endereco', 'Endereço da obra'], ['supervisor', 'Supervisor da LLK'], ['engenheiro', 'Engenheiro da obra'], ['crea', 'CREA do engenheiro (opcional)']].map(([k, r, e]) => `<label>${r}<input name="${k}" value="${esc(o[k])}" ${e || ''} autocomplete="off"></label>`).join('')}</form>
  ${id === 'nova' ? '' : '<p class="leve">A mudança vale para os próximos diários. Os já criados continuam como estão.</p><button class="b x l" id="tirar">Tirar obra da lista</button>'}`;
  $('#rodape').innerHTML = '<div><button class="b p" form="f">Salvar obra</button></div>';
  $('#f').onsubmit = async e => { e.preventDefault(); for (const [k, v] of new FormData(e.target)) o[k] = v.trim(); if (!o.nome) return avisar('Informe o nome da obra.');
    const igual = (await DB.todos('obras')).find(x => x.id !== o.id && semAcento(x.nome) === semAcento(o.nome));
    if (igual) { if (igual.ativo !== false) return avisar('Já existe uma obra com esse nome.'); o.id = igual.id; }
    o.id ||= await novoId('obras', o.nome); o.ativo = true; o.alterado = Date.now(); await DB.gravar('obras', o); ir('#/obras'); sincFundo('#/obras'); };
  const t = $('#tirar'); if (t) t.onclick = async () => { if (confirm('Tirar esta obra da lista? Os diários dela continuam guardados.')) { o.ativo = false; o.alterado = Date.now(); await DB.gravar('obras', o); ir('#/obras'); sincFundo('#/obras'); } };
}
async function telaAjustes() {
  const h = location.hash, sup = !temSenha() || liberado();
  if (!sup) {
    topo('Ajustes', '#/'); const c = GH.cfg();
    $('#tela').innerHTML = `<h2>Situação</h2><div class="cartao"><b>${GH.pronto() ? (localStorage.getItem('diariollk.expirou') ? 'Acesso ao GitHub expirado' : 'Ligado ao GitHub') : 'Sem acesso ao GitHub'}</b>${GH.pronto() ? (localStorage.getItem('diariollk.expirou') ? 'Peça um novo link de acesso ao supervisor.' : `Usuário: ${esc(c.nome || 'sem nome')}`) : 'Peça o link de acesso ao supervisor e abra no Chrome deste celular.'}</div>
    <h2>Backup em arquivo</h2><p class="leve">Guarda obras, equipe, diários, fotos e assinaturas deste aparelho.</p><button class="b l" id="bk">Salvar backup</button>`;
    $('#bk').onclick = fazerBackup;
    $('#rodape').innerHTML = '<div><button class="b p" id="ent">Entrar como supervisor</button></div>';
    $('#ent').onclick = async () => { if (await exigirSenha() && location.hash === h) telaAjustes(); };
    return;
  }
  const c = GH.cfg(); if (!c.dono && location.hostname.endsWith('.github.io')) c.dono = location.hostname.split('.')[0];
  topo('Ajustes', '#/');
  $('#tela').innerHTML = `<form id="f"><label>Seu nome (sai em quem marcou a presença)<input name="nome" value="${esc(c.nome)}" autocomplete="off"></label><h2>Transmissão para o GitHub</h2>
  <label>Usuário do GitHub<input name="dono" value="${esc(c.dono)}" required autocapitalize="none" autocomplete="off"></label>
  <label>Repositório privado dos dados<input name="repo" value="${esc(c.repo)}" required autocapitalize="none" autocomplete="off"></label>
  <label>Chave de acesso (token)<input name="token" type="password" placeholder="${c.token ? 'Já cadastrada. Preencha só para trocar' : 'github_pat_...'}" autocomplete="off"></label></form>
  <p class="leve">A chave fica guardada só neste aparelho. Use uma chave limitada a este repositório, e não a senha da sua conta.</p>
  <p id="res" role="status"></p>${c.token ? '<button class="b x l" id="sair">Apagar a chave deste celular</button>' : ''}
  <h2>Senha do supervisor</h2><p class="leve">${temSenha() ? 'Pedida para alterar obras, equipe e estes ajustes. Vale em todos os celulares.' : '<b>Ainda não criada.</b> Sem ela, qualquer pessoa altera obras, equipe e ajustes.'}</p><button class="b l ${temSenha() ? '' : 'p'}" id="ds">${temSenha() ? 'Trocar senha' : 'Criar senha do supervisor'}</button>
  ${c.token ? '<h2>Acesso dos celulares</h2><p class="leve">Gere um link para cada pessoa: ao abrir, o app já fica ligado ao GitHub.</p><a class="b l" href="#/link">Gerar link de acesso</a>' : ''}
  <h2>Backup em arquivo</h2><p class="leve">Guarda obras, equipe, presenças, diários, fotos e assinaturas deste aparelho.</p><button class="b l" id="bk">Salvar backup</button><button class="b l" id="cg">Gerar carga inicial do app</button><label class="b l">Restaurar backup<input class="oculto" type="file" accept=".json,application/json" id="rs"></label>`;
  $('#ds').onclick = definirSenha; $('#bk').onclick = fazerBackup; $('#cg').onclick = gerarCarga; $('#rs').onchange = e => { const a = e.target.files[0]; e.target.value = ''; if (a) restaurarBackup(a); };
  $('#rodape').innerHTML = '<div><button class="b p" form="f">Salvar e testar</button></div>';
  $('#f').onsubmit = async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    GH.salvarCfg({ nome: f.nome.trim(), dono: f.dono.trim(), repo: f.repo.trim(), token: f.token.trim() || c.token }); $('#res').textContent = 'Testando a conexão...';
    if (!GH.pronto()) return $('#res').textContent = 'Falta colar a chave de acesso.';
    try { const r = await GH.repo(); $('#res').textContent = !r.private ? 'Atenção: este repositório é PÚBLICO. Qualquer pessoa veria os diários e as fotos. Troque para privado no GitHub antes de transmitir.' : r.permissions && !r.permissions.push ? 'Conectou, mas sem permissão para gravar. Na chave, marque Contents: Read and write.' : 'Conexão certa. Pode transmitir.'; if (r.private) sincFundo(''); }
    catch (x) { $('#res').textContent = x.status === 401 ? 'Chave inválida ou vencida. Gere outra no GitHub e cole aqui.' : x.message; }
  };
  const s = $('#sair'); if (s) s.onclick = () => { if (confirm('Apagar a chave deste celular?')) { GH.salvarCfg({ ...c, token: '' }); rota(); } };
}
async function telaBuscar() {
  topo('Diários no GitHub', '#/'); $('#rodape').innerHTML = ''; $('#tela').innerHTML = '<p>Buscando...</p>';
  try {
    const cam = await GH.caminhos(), tem = new Set((await DB.todos('diarios')).map(d => d.sync?.pasta).filter(Boolean));
    if (!location.hash.startsWith('#/buscar')) return;
    const ps = cam.filter(p => /^diarios\/.+\/diario\.json$/.test(p)).map(p => p.slice(0, -12)).filter(p => !tem.has(p)).sort((a, b) => b.split('/')[2].localeCompare(a.split('/')[2]));
    $('#tela').innerHTML = ps.length ? '<p>Toque para baixar um diário que não está neste celular.</p>' + ps.map(p => { const [, o, n] = p.split('/'), [dt, r] = n.split('_'); return `<button class="cartao" data-a="baixar" data-v="${esc(p)}"><b>${esc(o.replace(/-/g, ' '))}</b>${dataBR(dt)}, ${esc(r)}</button>`; }).join('') : '<p>Todos os diários do GitHub já estão neste celular.</p>';
  } catch (e) { $('#tela').innerHTML = `<p>${esc(e.message)}</p>`; }
}
async function baixarDiario(pasta, bt) {
  bt.disabled = true; avisar('Baixando...', 60000);
  try {
    const d = JSON.parse(await (await GH.baixar(pasta + '/diario.json')).text()), fs = [];
    for (const f of d.fotos) { const b = await GH.baixar(`${pasta}/${f.arquivo}`); fs.push({ id: f.id, src: await lerURL(new Blob([b], { type: 'image/jpeg' })), w: f.w, h: f.h }); }
    if (await DB.ler('diarios', d.id)) throw new Error('Este diário já está no celular.');
    for (const f of fs) await DB.gravar('fotos', f);
    d.fotos = d.fotos.map(({ id, legenda }) => ({ id, legenda })); d.sync = { rev: d.rev, pasta, em: Date.now() }; d.fila = false;
    await DB.gravar('diarios', d); avisar('Diário baixado.'); ir(`#/d/${d.id}/dados`);
  } catch (e) { bt.disabled = false; avisar(e.message); }
}

/* ---------- etapas do diário ---------- */
const itens = (lista, nome, corpo, vazio, add) => D[lista].map((x, i) => `<div class="cartao"><div class="topoitem"><strong>${nome} ${i + 1}</strong><button class="rem" data-a="rem" data-l="${lista}" data-i="${i}">Remover</button></div>${corpo(x, i)}</div>`).join('') + (D[lista].length ? '' : `<p class="leve">${vazio}</p>`) + `<button class="b l" data-a="add" data-l="${lista}">${add}</button>`;
let CTX = { p: null };
function resumoEf() {
  const ef = D.efetivo.filter(e => +e.p || +e.x);
  return ef.length ? `<div class="cartao">${ef.map(e => `<div class="topoitem"><span>${esc(e.f)}</span><span>${+e.p || 0} presentes${+e.x ? `, ${e.x} ${+e.x === 1 ? 'falta' : 'faltas'}` : ''}</span></div>`).join('')}</div><div class="total"><span>Total na obra</span><span id="tot">${totalEq()}</span></div>` : '<p class="leve">Marque a presença acima e o efetivo se monta sozinho.</p>';
}
const ETAPAS = {
  dados: () => `<div class="col">${inp('data', 'Data', D.data, 'type="date" required')}${inp('numero', 'RDO nº', D.numero, 'type="number" inputmode="numeric" min="1"')}</div>
    ${inp('obra.nome', 'Obra', D.obra.nome)}${inp('obra.contratante', 'Contratante', D.obra.contratante)}${inp('obra.endereco', 'Endereço da obra', D.obra.endereco)}${inp('responsavel', 'Responsável pelo preenchimento', D.responsavel)}
    <div class="col col3">${inp('inicio', 'Início', D.inicio, 'type="time"')}${inp('intervalo', 'Intervalo', D.intervalo)}${inp('termino', 'Término', D.termino, 'type="time"')}</div>
    <h2>Tempo</h2>${PERIODOS.map(([k, n]) => `<div class="cartao"><strong>${n}</strong>${radios(`clima.${k}.t`, D.clima[k].t, CLIMA, n)}<div class="op"><label class="par"><input type="checkbox" data-p="clima.${k}.parado" ${D.clima[k].parado ? 'checked' : ''}><span>Trabalho parado</span></label></div></div>`).join('')}`,
  equipe: () => (travado(D) ? (D.presentes?.length ? `<h2>Relação de presentes</h2>${D.presentes.map(p => `<div class="cartao"><b>${esc(p.nome)}</b>${esc(p.funcao)}. <span class="et ${p.st === 'F' ? 'al' : 'ok'}">${SIT[p.st]}</span>${p.obs ? `<br><span class="leve">${esc(p.obs)}</span>` : ''}</div>`).join('')}` : '<p>Nenhuma presença registrada neste diário.</p>')
    : `<p class="leve">Marque quem trabalhou na obra neste dia. O efetivo e a relação de presentes do diário se montam sozinhos.</p>${htmlPresenca(CTX)}`) + `<h2>Efetivo do dia</h2><div id="efres">${resumoEf()}</div>`,
  servicos: () => itens('servicos', 'Serviço', (s, i) => area(`servicos.${i}.desc`, 'O que foi feito', s.desc) + inp(`servicos.${i}.local`, 'Local ou pavimento', s.local) + `<div class="col">${inp(`servicos.${i}.qtd`, 'Quantidade', s.qtd, 'placeholder="Ex.: 35 m²"')}${sel(`servicos.${i}.sit`, 'Situação', s.sit, ['Em andamento', 'Concluído', 'Iniciado', 'Paralisado'])}</div>`, 'Nenhum serviço registrado.', 'Adicionar serviço') +
    `<h2>Ocorrências</h2>${area('ocorrencias', 'Ocorrências, paralisações e pendências', D.ocorrencias)}${area('programacao', 'Programação para o próximo dia', D.programacao)}`,
  recursos: () => `<h2>Materiais recebidos</h2>` + itens('materiais', 'Material', (m, i) => inp(`materiais.${i}.desc`, 'Material', m.desc) + `<div class="col">${inp(`materiais.${i}.qtd`, 'Quantidade', m.qtd)}${inp(`materiais.${i}.nf`, 'Nota fiscal', m.nf)}</div>` + inp(`materiais.${i}.forn`, 'Fornecedor', m.forn), 'Nenhum material recebido.', 'Adicionar material') +
    `<h2>Equipamentos</h2>` + itens('equipamentos', 'Equipamento', (e, i) => inp(`equipamentos.${i}.nome`, 'Equipamento', e.nome) + `<div class="col">${inp(`equipamentos.${i}.qtd`, 'Quantidade', e.qtd)}${sel(`equipamentos.${i}.sit`, 'Situação', e.sit, ['Em uso', 'Parado', 'Em manutenção'])}</div>`, 'Nenhum equipamento registrado.', 'Adicionar equipamento'),
  seguranca: () => [['dds', 'DDS realizado?'], ['epi', 'EPIs conferidos?'], ['area', 'Área sinalizada e isolada?'], ['acidente', 'Houve acidente ou incidente?']].map(([k, r]) => `<div class="cartao"><strong>${r}</strong>${radios('seg.' + k, D.seg[k], ['Sim', 'Não'], r)}${k === 'dds' ? inp('seg.tema', 'Tema do DDS', D.seg.tema) : k === 'acidente' ? area('seg.acidenteDesc', 'Se sim, descreva o que aconteceu', D.seg.acidenteDesc) : ''}</div>`).join(''),
  fotos: () => `<div class="lado" style="margin-top:0"><label class="b p" style="margin:0">Tirar foto<input class="oculto" type="file" accept="image/*" capture="environment" data-foto></label><label class="b" style="margin:0">Escolher da galeria<input class="oculto" type="file" accept="image/*" multiple data-foto></label></div>
    ${D.fotos.length ? '' : '<p class="leve">Nenhuma foto. As fotos são reduzidas pelo app para ocupar pouco espaço.</p>'}<div class="fotos">${D.fotos.map((f, i) => `<figure><img data-img="${esc(f.id)}" alt="Foto ${i + 1}"><div>${inp(`fotos.${i}.legenda`, `Legenda da foto ${i + 1}`, f.legenda)}<button class="rem" data-a="remfoto" data-i="${i}">Remover</button></div></figure>`).join('')}</div>`,
  fim: () => `<h2>Assinaturas</h2><p class="leve">Depois da primeira assinatura, o diário fica travado para edição.</p>${[['sup', 'Supervisor'], ['eng', 'Engenheiro da obra']].map(([k, r]) => { const a = D.ass[k]; return `<div class="cartao ass"><b>${r}</b>${a ? `<img src="${esc(a.img)}" alt="Assinatura de ${esc(a.nome)}">${esc(a.nome)}<br><span class="leve">${a.reg ? esc(a.reg) + '. ' : ''}Assinado em ${new Date(a.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>` : `<button class="b p l" data-a="assinar" data-v="${k}">Assinar</button>`}</div>`; }).join('')}
    ${D.obsEng ? `<div class="cartao"><b>Observações do engenheiro</b>${esc(D.obsEng).replace(/\n/g, '<br>')}</div>` : ''}
    <h2>Relatório</h2>${D.sync?.rev === D.rev ? '<button class="b p l" data-a="pdf">Enviar PDF pelo WhatsApp</button>' : '<button class="b p l" data-a="pdf">Transmitir e enviar pelo WhatsApp</button><p class="leve">O PDF só é liberado depois que o diário chega ao GitHub, para a administração receber tudo.</p><button class="b l" data-a="enviar">Só transmitir</button>'}<p>${etiquetas(D)}</p>
    ${D.sync ? `<p class="leve">Última transmissão: ${new Date(D.sync.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</p>` : ''}<h2>Outras opções</h2><button class="b x l" data-a="excluir">Excluir diário deste celular</button>`
};
const totalEq = () => D.efetivo.reduce((s, e) => s + (+e.p || 0), 0);
async function telaDiario(id, passo) {
  const h = location.hash;
  if (D?.id !== id) { if (tSalvar) await salvar(); await salvando.catch(() => { }); const x = await DB.ler('diarios', id); if (location.hash !== h) return; D = x; }
  if (D && await casarPresenca(D)) { mudou(); if (location.hash !== h) return; }
  if (D && passo === 'equipe') { CTX = await dadosPresenca(D); if (location.hash !== h) return; if (!travado(D) && GH.pronto() && navigator.onLine) casarPresenca(D, true).then(async m => { if (m && location.hash === h && !/INPUT/.test(document.activeElement?.tagName)) { mudou(); redesenhar(); avisar('Atualizado com o que outro celular marcou.'); } }); }
  if (!D) { avisar('Diário não encontrado.'); return ir('#/'); }
  const i = Math.max(0, PASSOS.findIndex(p => p[0] === passo)); passo = PASSOS[i][0]; const tr = travado(D);
  topo(`${dataBR(D.data)} ${D.obra.nome}`, '#/');
  $('#topo').insertAdjacentHTML('beforeend', `<nav class="passos" aria-label="Etapas">${PASSOS.map(p => `<a href="#/d/${id}/${p[0]}" data-r ${p[0] === passo ? 'aria-current="step"' : ''}>${p[1]}</a>`).join('')}</nav>`);
  $('.passos [aria-current]').scrollIntoView({ inline: 'center', block: 'nearest' });
  $('#tela').innerHTML = (tr ? `<div class="trava">Diário assinado e travado. <button class="rem" data-a="reabrir">Reabrir e apagar assinaturas</button></div>` : '') + (passo === 'fim' ? ETAPAS.fim() : `<fieldset ${tr ? 'disabled' : ''}>${ETAPAS[passo]()}</fieldset>`);
  $('#rodape').innerHTML = `<div>${i ? `<a class="b" data-r href="#/d/${id}/${PASSOS[i - 1][0]}">Anterior</a>` : ''}${i < PASSOS.length - 1 ? `<a class="b p" data-r href="#/d/${id}/${PASSOS[i + 1][0]}">Próximo</a>` : '<a class="b p" href="#/">Concluir</a>'}</div>`;
  if (passo === 'equipe' && CTX.p) { mostrarContas(CTX.p); ligarBusca(); }
  if (passo === 'fotos') for (const im of document.querySelectorAll('[data-img]')) DB.ler('fotos', im.dataset.img).then(f => { if (f) im.src = f.src; });
}
async function rota() {
  if (location.hash.startsWith('#acesso=')) { if (lerLinkAcesso()) { avisar('Acesso configurado. Agora instale: três pontinhos do Chrome > Instalar app.', 9000); sincFundo('#/'); } return rota(); }
  const [, a, b, c] = location.hash.split('/');
  if (a !== 'd' && D) { if (tSalvar) await salvar().catch(() => { }); await salvando.catch(() => { }); D = null; }
  const j = $('#janela'); if (j.open) j.close();
  await ({ d: () => telaDiario(b, c), diarios: telaInicio, colaboradores: telaColaboradores, colab: () => telaColab(b), importar: telaImportar, mes: telaMes, obras: telaObras, obra: () => telaObra(b), ajustes: telaAjustes, link: telaLink, buscar: telaBuscar }[a] || telaInicio)();
  scrollTo(0, 0);
}
addEventListener('hashchange', rota);

/* ---------- fotos ---------- */
const lerURL = b => new Promise((ok, er) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => er(f.error); f.readAsDataURL(b); });
async function reduzir(arq) {
  const u = URL.createObjectURL(arq);
  try {
    const im = new Image(); im.src = u; await im.decode();
    const e = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * e); c.height = Math.round(im.naturalHeight * e);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    return { src: c.toDataURL('image/jpeg', .72), w: c.width, h: c.height };
  } finally { URL.revokeObjectURL(u); }
}
async function receberFotos(arqs) {
  const d = D; let ruins = 0; avisar('Preparando as fotos...', 60000);
  for (const a of arqs) { try { const f = { id: uid(), ...await reduzir(a) }; await DB.gravar('fotos', f); d.fotos.push({ id: f.id, legenda: '' }); } catch { ruins++; } }
  if (D === d) { mudou(); await salvar(); telaDiario(d.id, 'fotos'); } else { d.rev++; await DB.gravar('diarios', d); }
  avisar(ruins ? `${ruins} foto(s) não puderam ser lidas. Tente em formato JPG.` : 'Fotos guardadas.');
}

/* ---------- assinatura na tela ---------- */
async function assinar(k) {
  const d = D;
  if (!travado(d) && await casarPresenca(d, true)) { mudou(); await salvar(); }
  if (!d.obra.nome.trim() || !d.data) return avisar('Preencha a obra e a data antes de assinar.');
  if (!d.presentes?.some(p => p.st !== 'F')) return avisar('Marque a presença da equipe (etapa Equipe) antes de assinar.', 6000);
  if (!d.servicos.some(s => s.desc.trim()) && !d.ocorrencias.trim()) return avisar('Registre um serviço ou uma ocorrência antes de assinar.');
  const o = await DB.ler('obras', d.obraId) || {}, eng = k === 'eng', j = $('#janela');
  j.innerHTML = `<h2>${eng ? 'Engenheiro da obra' : 'Supervisor'}</h2><label>Nome completo<input id="an" value="${esc(eng ? o.engenheiro : d.responsavel || o.supervisor)}" autocomplete="off"></label><label>${eng ? 'CREA (opcional)' : 'Cargo'}<input id="ar" value="${esc(eng ? o.crea : 'Supervisor')}" autocomplete="off"></label>
  ${eng ? `<label>Observações do engenheiro (opcional)<textarea id="ao" style="min-height:64px">${esc(d.obsEng)}</textarea></label>` : ''}<label style="margin-bottom:-6px">Assine com o dedo no quadro</label><canvas id="quadro" aria-label="Quadro de assinatura"></canvas>
  <div class="lado"><button class="b" id="al">Limpar</button><button class="b" id="ac">Cancelar</button></div><button class="b p l" id="ok">Confirmar assinatura</button>`;
  j.showModal();
  const c = $('#quadro'), g = c.getContext('2d'), ES = 2; let tr = [], at = null;
  const pintar = () => { const r = c.getBoundingClientRect(); c.width = r.width * ES; c.height = r.height * ES; g.setTransform(ES, 0, 0, ES, 0, 0); tr.forEach(t => traco(g, t)); };
  const traco = (g, t) => { g.lineWidth = 2.6; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = '#10244a'; g.beginPath(); if (t.length < 2) { g.arc(...t[0], 1.6, 0, 7); g.fill(); return; } g.moveTo(...t[0]); for (let i = 1; i < t.length - 1; i++) g.quadraticCurveTo(...t[i], (t[i][0] + t[i + 1][0]) / 2, (t[i][1] + t[i + 1][1]) / 2); g.lineTo(...t.at(-1)); g.stroke(); };
  const pt = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left - c.clientLeft, e.clientY - r.top - c.clientTop]; };
  c.onpointerdown = e => { if (at) return; e.preventDefault(); c.setPointerCapture(e.pointerId); at = { id: e.pointerId, t: [pt(e)] }; tr.push(at.t); pintar(); };
  c.onpointermove = e => { if (at?.id !== e.pointerId) return; (e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]).forEach(v => at.t.push(pt(v))); pintar(); };
  c.onpointerup = c.onpointercancel = e => { if (at?.id === e.pointerId) at = null; };
  const ob = new ResizeObserver(pintar); ob.observe(c);
  j.onclose = () => { ob.disconnect(); j.innerHTML = ''; };
  $('#al').onclick = () => { tr = []; pintar(); }; $('#ac').onclick = () => j.close();
  $('#ok').onclick = async () => {
    const nome = $('#an').value.trim(), ps = tr.flat(); if (!nome) return avisar('Informe o nome de quem assina.');
    const xs = ps.map(p => p[0]), ys = ps.map(p => p[1]), x0 = Math.min(...xs) - 6, y0 = Math.min(...ys) - 6, w = Math.max(...xs) - x0 + 6, h = Math.max(...ys) - y0 + 6;
    if (ps.length < 8 || w < 40) return avisar('Faça a assinatura no quadro antes de confirmar.');
    const s = document.createElement('canvas'); s.width = Math.ceil(w * 2); s.height = Math.ceil(h * 2); const q = s.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, s.width, s.height); q.setTransform(2, 0, 0, 2, -x0 * 2, -y0 * 2); tr.forEach(t => traco(q, t));
    d.ass[k] = { nome, reg: eng && $('#ar').value.trim() && !/crea/i.test($('#ar').value) ? 'CREA ' + $('#ar').value.trim() : $('#ar').value.trim(), img: s.toDataURL('image/jpeg', .9), w: s.width, h: s.height, em: Date.now() };
    if (eng) d.obsEng = $('#ao').value.trim();
    mudou(); await salvar(); j.close(); telaDiario(d.id, 'fim'); avisar('Assinatura registrada.');
  };
}

/* ---------- PDF e transmissão ---------- */
const nomePDF = d => `Diario_${slug(d.obra.nome)}_${d.data}_RDO-${String(d.numero).padStart(3, '0')}.pdf`;
const fotosDe = async d => (await Promise.all(d.fotos.map(async f => { const x = await DB.ler('fotos', f.id); return x && { ...x, legenda: f.legenda }; }))).filter(Boolean);
async function abrirPDF() {
  if (D.sync?.rev !== D.rev) return avisar('Transmita o diário antes de enviar o PDF.');
  await salvar(); const d = structuredClone(D); avisar('Montando o PDF...', 60000); await new Promise(r => setTimeout(r, 30));
  entregar(new File([gerarPDF(d, await fotosDe(d))], nomePDF(d), { type: 'application/pdf' }), 'PDF pronto', d.ass.sup && d.ass.eng ? '' : 'Ainda falta assinatura neste diário.');
}
function entregar(arq, titulo, nota) {
  const u = URL.createObjectURL(arq), j = $('#janela'), pode = !!navigator.canShare?.({ files: [arq] });
  $('#aviso').className = '';
  j.innerHTML = `<h2>${titulo}</h2><p class="leve" style="overflow-wrap:anywhere">${esc(arq.name)} (${Math.max(1, Math.round(arq.size / 1024))} KB)</p>${nota ? `<p>${esc(nota)}</p>` : ''}
  ${pode ? '<button class="b p l" id="cp">Enviar pelo WhatsApp</button><p class="leve">Na lista que abrir, escolha o WhatsApp e depois o contato.</p>' : '<p class="leve">O navegador não envia este arquivo direto. Baixe e anexe na conversa do WhatsApp como documento.</p>'}
  <a class="b l" id="bx" href="${u}" download="${esc(arq.name)}">Baixar arquivo</a><button class="b l" id="fe">Fechar</button>`;
  j.showModal(); j.onclose = () => { j.innerHTML = ''; setTimeout(() => URL.revokeObjectURL(u), 60000); };
  $('#fe').onclick = () => j.close();
  if (pode) $('#cp').onclick = async () => { try { await navigator.share({ files: [arq], title: arq.name }); } catch (e) { if (e.name !== 'AbortError') avisar('O celular não abriu o envio. Baixe o arquivo e anexe no WhatsApp.', 7000); } };
}
let enviando = false;
async function transmitir(id, silencioso) {
  if (enviando) return silencioso || avisar('Já há uma transmissão em andamento.');
  if (!GH.pronto()) return avisar('Configure o GitHub em Ajustes primeiro.');
  enviando = true; let ok = false;
  const marcar = async f => { if (D?.id === id) { f(D); await salvar(); } else { const x = await DB.ler('diarios', id); if (x) { f(x); await DB.gravar('diarios', x); } } };
  try {
    if (D?.id === id) { if (await casarPresenca(D, true)) mudou(); await salvar(); }
    const d = await DB.ler('diarios', id), fs = await fotosDe(d);
    if (fs.length !== d.fotos.length) throw new Error('Uma foto deste diário sumiu do celular. Remova-a e tente de novo.');
    if (!(await GH.repo()).private) throw new Error('O repositório de dados está público. Troque para privado no GitHub.');
    const pasta = d.sync?.pasta || d.pasta || `diarios/${slug(d.obra.nome)}/${d.data}_RDO-${String(d.numero).padStart(3, '0')}_${d.id.slice(-4)}`;
    await marcar(x => { x.pasta = pasta; });
    const { sync, fila, pasta: _, ...dados } = d; dados.fotos = fs.map((f, i) => ({ id: f.id, legenda: f.legenda, w: f.w, h: f.h, arquivo: `foto-${String(i + 1).padStart(2, '0')}.jpg` }));
    const arqs = []; for (let i = 0; i < fs.length; i++) arqs.push({ nome: dados.fotos[i].arquivo, blob: await (async s => new Blob([Uint8Array.from(atob(s.split(',')[1]), c => c.charCodeAt(0))]))(fs[i].src) });
    arqs.push({ nome: 'relatorio.pdf', blob: gerarPDF(d, fs) }, { nome: 'diario.json', blob: new Blob([JSON.stringify(dados, null, 1)]) });
    const msg = `RDO ${d.numero} ${d.obra.nome} ${dataBR(d.data)}`;
    await GH.enviarPasta(pasta, arqs, msg, (n, t) => avisar(`Transmitindo ${n} de ${t}...`, 120000));
    await marcar(x => { x.sync = { rev: d.rev, pasta, em: Date.now() }; x.fila = false; }); const pid = `${d.data}_${d.obraId}`, pr = await DB.ler('presencas', pid); if (pr && !(pr.sync && pr.sync.ate >= ultimo(pr.itens))) await transmitirPres(pid, true);
    avisar(pr ? 'Diário e presença do dia transmitidos para o GitHub.' : 'Diário transmitido para o GitHub.'); sincFundo(''); ok = true;
  } catch (e) {
    if (e.rede) { await marcar(x => { x.fila = true; }); avisar('Sem internet. O diário está salvo e será transmitido quando a conexão voltar, com o app aberto.', 7000); }
    else avisar(e.message, 8000);
  } finally { enviando = false; if (D?.id === id && location.hash.endsWith('/fim') && !$('#janela').open) telaDiario(id, 'fim'); else if (/^(#\/(diarios)?)?$/.test(location.hash)) telaInicio(); }
  return ok;
}
async function fila() { if (!navigator.onLine || !GH.pronto()) return; for (const d of await DB.todos('diarios')) if (d.fila) await transmitir(d.id, true); for (const p of await DB.todos('presencas')) if (p.fila) await transmitirPres(p.id, true); sincFundo(location.hash); }
addEventListener('online', fila);

/* ---------- toques e digitação ---------- */
$('#tela').addEventListener('input', e => {
  const p = e.target.dataset.p; if (!p || !D || travado(D)) return;
  const antes = D.data;
  definir(D, p, e.target.type === 'checkbox' ? e.target.checked : e.target.value); mudou();
  if (p === 'data' && /^\d{4}-\d{2}-\d{2}$/.test(D.data)) { const d = D; moverPresenca(d.obraId, d.obra.nome, antes, d.data).then(() => casarPresenca(d)).then(m => { if (m && D === d) mudou(); }); }
});
$('#tela').addEventListener('change', e => { if ('foto' in e.target.dataset && e.target.files.length) { receberFotos([...e.target.files]); e.target.value = ''; } });
const NOVO = { efetivo: () => ({ f: '', p: 0, x: 0 }), servicos: () => ({ local: '', desc: '', qtd: '', sit: 'Em andamento' }), materiais: () => ({ desc: '', qtd: '', forn: '', nf: '' }), equipamentos: () => ({ nome: '', qtd: '', sit: 'Em uso' }) };
const ACOES = {
  async novo() {
    const os = await ativos('obras'); if (!os.length) return ir('#/obra/nova'); if (os.length === 1) return novoDiario(os[0]);
    const j = $('#janela'); j.innerHTML = `<h2>Qual obra?</h2>${os.map((o, i) => `<button class="cartao" data-i="${i}"><b>${esc(o.nome)}</b>${esc(o.contratante)}</button>`).join('')}<button class="b l" data-i="-1">Cancelar</button>`; j.onclose = null; j.showModal();
    j.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { j.close(); if (+b.dataset.i >= 0) novoDiario(os[b.dataset.i]); });
  },
  add(b) { D[b.dataset.l].push(NOVO[b.dataset.l]()); mudou(); redesenhar(); },
  rem(b) { const l = D[b.dataset.l], x = l[b.dataset.i]; if ((x.desc || x.nome || +x.p) && !confirm('Remover este item?')) return; l.splice(b.dataset.i, 1); mudou(); redesenhar(); },
  async remfoto(b) { if (!confirm('Remover esta foto?')) return; const [f] = D.fotos.splice(b.dataset.i, 1); mudou(); await salvar(); await DB.apagar('fotos', f.id); redesenhar(); },
  async reabrir() { if (!confirm('Reabrir apaga as duas assinaturas. Será preciso assinar de novo. Continuar?')) return; D.ass = { sup: null, eng: null }; mudou(); await salvar(); redesenhar(); },
  assinar: b => assinar(b.dataset.v), async pdf() {
    if (D.sync?.rev !== D.rev) {
      if (!(D.ass.sup && D.ass.eng) && !confirm('Ainda falta assinatura. Transmitir assim mesmo?')) return;
      if (!GH.pronto()) return avisar('O GitHub ainda não foi configurado neste aparelho. O PDF só é liberado depois da transmissão.', 8000);
      const id = D.id;
      if (!await transmitir(id)) return avisar(navigator.onLine ? 'O PDF só é liberado depois da transmissão. Tente de novo.' : 'Sem internet. O diário fica salvo e é transmitido quando o sinal voltar; depois disso o PDF é liberado.', 8000);
      if (D?.id !== id || D.sync?.rev !== D.rev) return;
    }
    abrirPDF();
  },
  enviar() { if (D.ass.sup && D.ass.eng || confirm('Ainda falta assinatura. Transmitir assim mesmo?')) transmitir(D.id); },
  async excluir() {
    if (!confirm(D.sync?.rev === D.rev ? 'Excluir deste celular? A cópia no GitHub continua lá.' : 'ATENÇÃO: a versão atual deste diário ainda não foi transmitida e será perdida. Excluir mesmo assim?')) return;
    if (enviando) return avisar('Espere a transmissão terminar.');
    const d = D; clearTimeout(tSalvar); tSalvar = null; await salvando.catch(() => { }); D = null; for (const f of d.fotos) await DB.apagar('fotos', f.id); await DB.apagar('diarios', d.id); ir('#/');
  },
  baixar: b => baixarDiario(b.dataset.v, b), ...ACOES_PRESENCA
};
const redesenhar = () => telaDiario(D.id, location.hash.split('/')[3]);
document.addEventListener('click', e => {
  const r = e.target.closest('a[data-r]'); if (r) { e.preventDefault(); location.replace(r.getAttribute('href')); return; } // etapas não enchem o botão Voltar
  const b = e.target.closest('[data-a]'); if (b) Promise.resolve(ACOES[b.dataset.a](b)).catch(x => { console.error(x); avisar('Algo deu errado: ' + x.message, 8000); });
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
navigator.storage?.persist?.();
const veioLink = lerLinkAcesso();
if (veioLink) setTimeout(() => avisar('Acesso configurado. Agora instale: três pontinhos do Chrome > Instalar app.', 9000), 300);
rota().then(async () => { if (await aplicarCarga()) { avisar('Obras e equipe carregadas.'); if (!/^#\/(d|obra|colab|presenca|importar)\//.test(location.hash + '/')) rota(); } }).then(fila);
