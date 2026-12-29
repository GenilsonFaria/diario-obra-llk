// Colaboradores, presença por obra e relatório mensal.
const SIT={P:'Presente',M:'Meio dia',F:'Falta'};
const semAcento=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
const ativos=async l=>(await DB.todos(l)).filter(x=>x.ativo!==false).sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
async function novoId(loja,nome){const id=slug(nome).toLowerCase();return await DB.ler(loja,id)?id+'-'+uid().slice(-4):id}
// Junta dois conjuntos {id:registro}: vale sempre a alteração mais recente de cada registro.
function juntar(a,b,c='alterado'){const r={...a};for(const k in b)if(!r[k]||(b[k][c]||0)>(r[k][c]||0))r[k]=b[k];return r}
const iguais=(a,b,c='alterado')=>{const k=Object.keys(a);return k.length===Object.keys(b).length&&k.every(i=>b[i]&&(a[i][c]||0)===(b[i][c]||0))};

/* ---------- cadastros compartilhados ---------- */
let sinc=null,sincDeNovo=false;
async function exigirPrivado(){if(!(await GH.repo()).private)throw new Error('O repositório de dados está público. Troque para privado no GitHub.')}
async function rodarSinc(){
  await exigirPrivado();let mudou=false;
  for(const l of ['colaboradores','obras']){
    const cam=`cadastro/${l}.json`,mapa=await GH.mesclar(cam,async rem=>{const loc=Object.fromEntries((await DB.todos(l)).map(x=>[x.id,x])),m=juntar(loc,rem?.itens||{});return{dados:{v:1,itens:m},mudou:!iguais(m,rem?.itens||{})}},`Cadastro de ${l}`);
    for(const x of Object.values(mapa.itens)){const a=await DB.ler(l,x.id);if(!a||(x.alterado||0)>(a.alterado||0)){await DB.gravar(l,x);mudou=true}}
  }
  localStorage.setItem('diariollk.sinc',Date.now());return mudou;
}
// Uma sincronização por vez; se alguém salvar no meio, roda outra logo em seguida.
function sincronizar(){
  if(!GH.pronto())return Promise.resolve(false);
  if(sinc){sincDeNovo=true;return sinc}
  return sinc=(async()=>{let m=false;try{do{sincDeNovo=false;m=await rodarSinc()||m}while(sincDeNovo);return m}finally{sinc=null}})();
}
const sincFundo=h=>sincronizar().then(m=>{if(m&&location.hash===h&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName))rota()}).catch(e=>{if(!e.rede)avisar(e.message,7000)});

async function telaColaboradores(){
  const h=location.hash;abas('colaboradores');const cs=await DB.todos('colaboradores');if(location.hash!==h)return;const at=cs.filter(c=>c.ativo!==false).sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR')),in_=cs.filter(c=>c.ativo===false);
  const cart=c=>`<a class="cartao" data-busca="${esc(semAcento(c.nome+' '+c.funcao))}" href="#/colab/${esc(c.id)}"><b>${esc(c.nome)}</b>${esc(c.funcao||'Sem função')}</a>`;
  $('#tela').innerHTML=(at.length?`<label>Procurar<input id="busca" type="search" placeholder="Nome ou função"></label><p class="leve">${at.length} ativos</p>${at.map(cart).join('')}`:'<h2>Nenhum colaborador</h2><p>Cadastre um por um ou cole a lista inteira do Excel.</p>')+`<a class="b l" href="#/importar">Colar lista do Excel</a>`+(in_.length?`<details><summary>Desligados (${in_.length})</summary>${in_.map(cart).join('')}</details>`:'')+(GH.pronto()?'':'<p class="leve">Sem o GitHub configurado em Ajustes, a lista fica só neste celular.</p>');
  $('#rodape').innerHTML='<div><a class="b p" href="#/colab/novo">Cadastrar colaborador</a></div>';ligarBusca();
}
function ligarBusca(){const b=$('#busca');if(b)b.oninput=()=>{const t=semAcento(b.value);document.querySelectorAll('[data-busca]').forEach(e=>e.hidden=!e.dataset.busca.includes(t))}}
async function telaColab(id){
  const h=location.hash,novo=id==='novo',c=(!novo&&await DB.ler('colaboradores',id))||{nome:'',funcao:'',ativo:true},volta=sessionStorage.getItem('voltaColab')||'#/colaboradores';
  if(location.hash!==h)return;topo(novo?'Novo colaborador':'Editar colaborador',volta);const des=c.ativo===false;
  $('#tela').innerHTML=`<form id="f"><label>Nome completo<input name="nome" value="${esc(c.nome)}" required autocomplete="off" autocapitalize="words"></label><label>Função<input name="funcao" value="${esc(c.funcao)}" list="fs" required autocomplete="off"></label><datalist id="fs">${FUNCOES.map(f=>`<option value="${f}">`).join('')}</datalist></form>${novo?'':`<p class="leve">${des?'Este colaborador está desligado e não aparece na presença.':'Desligar tira da lista de presença, mas mantém o histórico.'}</p><button class="b l ${des?'':'x'}" id="lig">${des?'Reativar':'Desligar colaborador'}</button>`}`;
  $('#rodape').innerHTML='<div><button class="b p" form="f">Salvar colaborador</button></div>';
  const fim=async()=>{c.alterado=Date.now();await DB.gravar('colaboradores',c);sessionStorage.removeItem('voltaColab');ir(volta);sincFundo(volta)};
  $('#f').onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),nome=f.nome.trim().replace(/\s+/g,' ');if(!nome||!f.funcao.trim())return avisar('Informe nome e função.');
    const igual=(await DB.todos('colaboradores')).find(x=>x.id!==c.id&&semAcento(x.nome)===semAcento(nome));if(igual)return avisar(igual.ativo===false?'Esse nome já existe entre os desligados. Abra o cadastro e reative.':'Já existe colaborador com esse nome. Inclua o sobrenome para diferenciar.',6000);
    if(novo)c.id=await novoId('colaboradores',nome);c.nome=nome;c.funcao=f.funcao.trim();await fim()};
  const l=$('#lig');if(l)l.onclick=async()=>{if(des||confirm(`Desligar ${c.nome}?`)){c.ativo=des;await fim()}};
}
function telaImportar(){
  topo('Colar lista do Excel','#/colaboradores');
  $('#tela').innerHTML=`<p>No Excel, copie duas colunas lado a lado: <b>nome</b> e <b>função</b>. Cole abaixo.</p><label>Lista<textarea id="li" style="min-height:240px" placeholder="João da Silva; Pedreiro"></textarea></label><p id="res" role="status" class="leve">Quem já estiver cadastrado só tem a função atualizada.</p>`;
  $('#rodape').innerHTML='<div><button class="b p" id="imp">Importar lista</button></div>';
  $('#imp').onclick=async()=>{
    const ls=$('#li').value.split('\n').map(l=>l.split(/\t|;/).map(x=>x.trim().replace(/\s+/g,' '))).filter(l=>l[0]&&!/^nome\b/i.test(l[0]));if(!ls.length)return avisar('Cole a lista primeiro.');
    const todos=new Map((await DB.todos('colaboradores')).map(c=>[semAcento(c.nome),c]));let n=0,u=0,sem=0;
    for(const[nome,fu]of ls){const k=semAcento(nome),c=todos.get(k);if(!fu)sem++;
      if(!c){const o={id:await novoId('colaboradores',nome),nome,funcao:fu||'',ativo:true,alterado:Date.now()};await DB.gravar('colaboradores',o);todos.set(k,o);n++}
      else if(fu&&fu!==c.funcao){c.funcao=fu;c.alterado=Date.now();await DB.gravar('colaboradores',c);u++}}
    avisar(`${n} cadastrados, ${u} atualizados${sem?`, ${sem} sem função`:''}.`,7000);ir('#/colaboradores');sincFundo('#/colaboradores');
  };
}

/* ---------- presença ---------- */
const camPres=p=>`presencas/${p.data.slice(0,7)}/${p.data}_${p.obraId}.json`;
const contas=p=>Object.values(p.itens).reduce((r,i)=>(i.st&&r[i.st]++,r),{P:0,M:0,F:0});
const ultimo=itens=>Math.max(0,...Object.values(itens).map(i=>i.em||0));
const etPres=p=>p.sync&&p.sync.ate>=ultimo(p.itens)?'<span class="et ok">Transmitida</span>':p.fila?'<span class="et al">Aguardando internet</span>':p.sync?'<span class="et al">Alterada depois de transmitir</span>':'<span class="et al">Só neste celular</span>';
async function telaPresencas(){
  const h=location.hash;abas('presencas');const ps=(await DB.todos('presencas')).sort((a,b)=>b.data.localeCompare(a.data)||a.obra.localeCompare(b.obra));if(location.hash!==h)return;
  $('#tela').innerHTML=(ps.slice(0,90).map(p=>{const c=contas(p);return`<a class="cartao" href="#/presenca/${esc(p.id)}"><b>${esc(p.obra)}</b>${dataBR(p.data)}, ${diaSemana(p.data)}<br>${c.P+c.M} na obra${c.M?` (${c.M} meio dia)`:''}, ${c.F} ${c.F===1?'falta':'faltas'}<br>${etPres(p)}</a>`}).join('')||'<h2>Nenhuma presença marcada</h2><p>Toque em Marcar presença, escolha a obra e toque em cada colaborador.</p>')+'<a class="b l" href="#/mes">Relatório do mês em Excel</a>';
  $('#rodape').innerHTML='<div><button class="b p" data-a="marcar">Marcar presença</button></div>';
}
async function abrirPresenca(obra,data){
  const id=`${data}_${obra.id}`;if(!await DB.ler('presencas',id))await DB.gravar('presencas',{v:1,id,obraId:obra.id,obra:obra.nome,data,itens:{},sync:null,fila:false});ir('#/presenca/'+id);
}
let gravPres=Promise.resolve();
// Toda mudança relê o registro antes de gravar, para não atropelar a sincronização.
const alterarPres=(id,f)=>gravPres=gravPres.catch(()=>{}).then(async()=>{const p=await DB.ler('presencas',id);if(p){f(p);await DB.gravar('presencas',p)}return p});
async function buscarPres(p){ // traz o que outro celular marcou na mesma obra e dia
  const r=await GH.lerJSON(camPres(p));if(!r)return false;let m=false;
  await alterarPres(p.id,l=>{const j=juntar(l.itens,r.dados.itens,'em');m=!iguais(j,l.itens,'em');const tudo=iguais(j,r.dados.itens,'em');l.itens=j;if(tudo)l.sync={ate:ultimo(j),em:Date.now()}});return m;
}
async function telaPresenca(id,semBusca){
  const h=location.hash,p=await DB.ler('presencas',id);if(location.hash!==h)return;if(!p){avisar('Presença não encontrada.');return ir('#/presencas')}
  const ant=(await DB.todos('presencas')).filter(x=>x.obraId===p.obraId&&x.data<p.data).sort((a,b)=>b.data.localeCompare(a.data)).find(x=>Object.values(x.itens).some(i=>i.st));
  const outras=(await DB.todos('presencas')).filter(x=>x.data===p.data&&x.id!==p.id),cs=await DB.todos('colaboradores'),lista=cs.filter(c=>c.ativo!==false||p.itens[c.id]?.st);
  for(const k in p.itens)if(p.itens[k].st&&!cs.some(c=>c.id===k))lista.push({id:k,nome:p.itens[k].nome,funcao:p.itens[k].funcao});
  lista.sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
  const eq=lista.filter(c=>ant?.itens[c.id]?.st||p.itens[c.id]?.st),re=lista.filter(c=>!eq.includes(c));
  const linha=c=>{const i=p.itens[c.id]||{},o=outras.filter(x=>/[PM]/.test(x.itens[c.id]?.st||' ')).map(x=>x.obra);
    return`<div class="cartao pr" data-busca="${esc(semAcento(c.nome+' '+c.funcao))}"><div><b>${esc(c.nome)}</b>${esc(c.funcao||'Sem função')}${o.length?`<br><span class="et al">Também em ${esc(o.join(', '))}</span>`:''}</div><div class="op" role="group" aria-label="Situação de ${esc(c.nome)}">${Object.entries(SIT).map(([k,n])=>`<button class="st ${k}" data-a="st" data-v="${k}" data-c="${esc(c.id)}" aria-pressed="${i.st===k}">${n}</button>`).join('')}</div><label ${i.st==='F'||i.st==='M'?'':'hidden'}>Observação (opcional)<input data-obs="${esc(c.id)}" value="${esc(i.obs)}"></label></div>`};
  if(location.hash!==h)return;topo(`${dataBR(p.data)} ${p.obra}`,'#/presencas');
  $('#tela').innerHTML=`<div class="total" id="cont"></div><p>${etPres(p)}</p>${lista.length?`<label>Procurar<input id="busca" type="search" placeholder="Nome ou função"></label>`:'<p>Cadastre os colaboradores para marcar a presença.</p>'}
  ${eq.length?`<h2>Equipe desta obra</h2>${eq.some(c=>!p.itens[c.id]?.st)?'<button class="b l" style="margin:0 0 10px" data-a="todos">Marcar os que faltam como presentes</button>':''}${eq.map(linha).join('')}`:''}
  ${re.length?`<h2>${eq.length?'Outros colaboradores':'Colaboradores'}</h2><p class="leve">Marque só quem é desta obra hoje. Quem ficar sem marcação não entra.</p>${re.map(linha).join('')}`:''}<button class="b l" data-a="novocolab">Cadastrar colaborador</button>`;
  $('#tela').dataset.eq=JSON.stringify(eq.map(c=>c.id));mostrarContas(p);ligarBusca();
  $('#rodape').innerHTML='<div><button class="b p" data-a="transpres">Transmitir presença</button></div>';
  if(!semBusca&&GH.pronto()&&navigator.onLine){buscarPres(p).then(m=>{if(m&&location.hash===h&&!/INPUT/.test(document.activeElement?.tagName)){telaPresenca(id,true);avisar('Atualizado com o que outro celular marcou.')}}).catch(()=>{})}
}
function mostrarContas(p){const c=contas(p);$('#cont').innerHTML=`<span>Presentes ${c.P}</span><span>Meio dia ${c.M}</span><span>Faltas ${c.F}</span>`}
const presAtual=()=>decodeURIComponent(location.hash.split('/')[2]||'');
const marcarItem=(p,c,st)=>{p.itens[c.id]={nome:c.nome,funcao:c.funcao||'',st,obs:st==='F'||st==='M'?p.itens[c.id]?.obs||'':'',por:GH.cfg().nome||'',em:Math.max(Date.now(),(p.itens[c.id]?.em||0)+1)}};
async function transmitirPres(id,silencioso){
  if(!GH.pronto())return avisar('Configure o GitHub em Ajustes primeiro.');
  const p=await DB.ler('presencas',id);if(!p)return;if(!Object.values(p.itens).some(i=>i.st)&&!p.sync)return avisar('Marque pelo menos um colaborador.');
  try{
    if(!silencioso)avisar('Transmitindo presença...',60000);await exigirPrivado();
    const f=await GH.mesclar(camPres(p),async r=>{const l=await DB.ler('presencas',id),itens=juntar(l.itens,r?.itens||{},'em');return{dados:{v:1,id,obraId:l.obraId,obra:l.obra,data:l.data,itens},mudou:!iguais(itens,r?.itens||{},'em')}},`Presença ${dataBR(p.data)} ${p.obra}`);
    await alterarPres(id,l=>{l.itens=juntar(l.itens,f.itens,'em');l.sync={ate:ultimo(f.itens),em:Date.now()};l.fila=false});avisar('Presença transmitida para o GitHub.');sincFundo('');
  }catch(e){if(e.rede){await alterarPres(id,l=>{l.fila=true});avisar('Sem internet. A presença está salva e será transmitida quando a conexão voltar, com o app aberto.',7000)}else avisar(e.message,8000)}
  if(presAtual()===id&&location.hash.startsWith('#/presenca/')&&!/INPUT/.test(document.activeElement?.tagName))telaPresenca(id,true);else if(location.hash==='#/presencas')telaPresencas();
}
// Traz do GitHub a presença que outro celular marcou para a obra e o dia.
async function trazerPres(obraId,data){
  const id=`${data}_${obraId}`,l=await DB.ler('presencas',id);if(!GH.pronto()||!navigator.onLine)return;
  try{if(l)return await buscarPres(l);const r=await GH.lerJSON(camPres({data,obraId}));if(r)await DB.gravar('presencas',{...r.dados,sync:{ate:ultimo(r.dados.itens),em:Date.now()},fila:false})}catch(e){}
}
const ORD=f=>{const i=FUNCOES.indexOf(f);return i<0?99:i};
// Lista nominal da presença do dia, para o diário.
async function presentesDoDia(obraId,data){
  const p=await DB.ler('presencas',`${data}_${obraId}`);if(!p)return null;
  const r=Object.values(p.itens).filter(i=>i.st).map(i=>({nome:i.nome,funcao:i.funcao||'',st:i.st,obs:i.obs||''})).sort((a,b)=>ORD(a.funcao)-ORD(b.funcao)||a.nome.localeCompare(b.nome,'pt-BR'));return r.length?r:null;
}
// Enquanto o diário não for assinado, o efetivo e a relação de presentes acompanham a presença.
async function casarPresenca(d,buscar){
  if(travado(d)||d.efetivoManual)return false;if(buscar)await trazerPres(d.obraId,d.data);
  const n=await presentesDoDia(d.obraId,d.data);if(!n)return false;
  const ef=await efetivoDaPresenca(d.obraId,d.data);if(JSON.stringify(n)===JSON.stringify(d.presentes)&&JSON.stringify(ef)===JSON.stringify(d.efetivo))return false;
  d.presentes=n;d.efetivo=ef;return true;
}
// Soma a presença do dia por função, para o efetivo do diário.
async function efetivoDaPresenca(obraId,data){
  const p=await DB.ler('presencas',`${data}_${obraId}`);if(!p)return null;const m={};
  for(const i of Object.values(p.itens))if(i.st){const f=i.funcao||'Outros';m[f]||={f,p:0,x:0};m[f][i.st==='F'?'x':'p']++}
  const r=Object.values(m).sort((a,b)=>ORD(a.f)-ORD(b.f));return r.length?r:null;
}

/* ---------- relatório do mês ---------- */
async function telaMes(){
  const h=location.hash;topo('Relatório do mês','#/presencas');const os=await ativos('obras');if(location.hash!==h)return;
  $('#tela').innerHTML=`<label>Mês<input id="mes" type="month" value="${hoje().slice(0,7)}"></label><label>Obra<select id="ob"><option value="">Todas as obras</option>${os.map(o=>`<option value="${esc(o.id)}">${esc(o.nome)}</option>`).join('')}</select></label><p class="leve">Presente conta 1 diária, meio dia conta 0,5 e falta aparece como F. ${GH.pronto()?'O relatório junta as presenças transmitidas por todos os celulares.':'Sem o GitHub configurado, entram só as presenças deste celular.'}</p>`;
  $('#rodape').innerHTML='<div><button class="b p" data-a="gerarmes">Gerar Excel</button></div>';
}
async function gerarMes(){
  const mes=$('#mes').value,ob=$('#ob').value,obNome=$('#ob').selectedOptions[0].textContent;if(!/^\d{4}-\d{2}$/.test(mes))return avisar('Escolha o mês.');let nota='';
  if(GH.pronto()){avisar('Buscando presenças no GitHub...',60000);
    try{for(const c of(await GH.caminhos()).filter(c=>c.startsWith(`presencas/${mes}/`)&&c.endsWith('.json'))){const r=(await GH.lerJSON(c))?.dados;if(!r)continue;
      if(!await DB.ler('presencas',r.id))await DB.gravar('presencas',{...r,sync:{ate:ultimo(r.itens),em:Date.now()},fila:false});else await alterarPres(r.id,l=>{l.itens=juntar(l.itens,r.itens,'em')})}}
    catch(e){nota='Não consegui buscar no GitHub: o arquivo tem só as presenças deste celular.'}}
  const ps=(await DB.todos('presencas')).filter(p=>p.data.startsWith(mes)&&(!ob||p.obraId===ob)).sort((a,b)=>a.data.localeCompare(b.data)||a.obra.localeCompare(b.obra)),cad=Object.fromEntries((await DB.todos('colaboradores')).map(c=>[c.id,c])),[A,M]=mes.split('-').map(Number),nd=new Date(A,M,0).getDate(),g={},reg=[];
  for(const p of ps)for(const[k,i]of Object.entries(p.itens))if(i.st){const c=cad[k]||i,r=g[k]||={nome:c.nome,funcao:c.funcao,d:{}},d=+p.data.slice(8),x=r.d[d]||={v:0,f:0};if(i.st==='F')x.f=1;else x.v+=i.st==='P'?1:.5;reg.push([dataBR(p.data),p.obra,c.nome,i.funcao||'',SIT[i.st],i.obs||'',i.por||''])}
  const gs=Object.values(g).sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));if(!gs.length)return avisar('Não há presença marcada nesse mês.');
  const dias=Array.from({length:nd},(_,k)=>k+1),cab=v=>({v,s:2}),nl=k=>{let s='';for(k++;k;k=Math.floor((k-1)/26))s=String.fromCharCode(65+(k-1)%26)+s;return s},U=nl(nd+1);
  const resumo=[[{v:`LLK Construtora - Presença ${String(M).padStart(2,'0')}/${A}`,s:1}],[`Obra: ${obNome}`],[],['Colaborador','Função',...dias,'Diárias','Faltas'].map(cab),...gs.map((r,n)=>{const L=n+5;let t=0,f=0;const cs=dias.map(d=>{const x=r.d[d];if(!x)return'';if(x.v){t+=x.v;return{v:x.v,s:3}}f++;return{v:'F',s:4}});return[r.nome,r.funcao,...cs,{v:t,s:3,f:`SUM(C${L}:${U}${L})`},{v:f,s:3,f:`COUNTIF(C${L}:${U}${L},"F")`}]})];
  const bl=gerarXLSX([{nome:'Resumo',larguras:[34,20,...dias.map(()=>4.5),9,9],linhas:resumo,fixar:[4,1]},{nome:'Registros',larguras:[12,34,34,20,12,36,24],linhas:[['Data','Obra','Colaborador','Função','Situação','Observação','Marcado por'].map(cab),...reg],fixar:[1,0]}]);
  entregar(new File([bl],`Presenca_LLK_${mes}${ob?'_'+slug(obNome):''}.xlsx`,{type:bl.type}),'Excel pronto',nota);
}
const ACOES_PRESENCA={
  async marcar(){
    const os=await ativos('obras');if(!os.length){avisar('Cadastre a obra primeiro.');return ir('#/obra/nova')}
    const j=$('#janela');j.innerHTML=`<h2>Marcar presença</h2><label>Data<input id="dp" type="date" value="${hoje()}" max="${hoje()}"></label><label>Obra</label>${os.map((o,i)=>`<button class="cartao" data-i="${i}"><b>${esc(o.nome)}</b>${esc(o.contratante)}</button>`).join('')}<button class="b l" data-i="-1">Cancelar</button>`;j.onclose=null;j.showModal();
    j.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const d=$('#dp').value;if(+b.dataset.i<0)return j.close();if(!d||d>hoje())return avisar('Escolha uma data até hoje.');j.close();abrirPresenca(os[b.dataset.i],d)});
  },
  async st(b){
    const k=b.dataset.c,c=await DB.ler('colaboradores',k),p=await alterarPres(presAtual(),p=>marcarItem(p,c||{id:k,...p.itens[k]},p.itens[k]?.st===b.dataset.v?'':b.dataset.v)),st=p.itens[k].st,q=b.closest('.pr');
    q.querySelectorAll('.st').forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===st));q.querySelector('label').hidden=st!=='F'&&st!=='M';mostrarContas(p);
  },
  async todos(){const cs=Object.fromEntries((await DB.todos('colaboradores')).map(c=>[c.id,c])),eq=JSON.parse($('#tela').dataset.eq);await alterarPres(presAtual(),p=>eq.forEach(k=>{if(!p.itens[k]?.st&&cs[k])marcarItem(p,cs[k],'P')}));telaPresenca(presAtual(),true)},
  novocolab(){sessionStorage.setItem('voltaColab',location.hash);ir('#/colab/novo')},
  async transpres(){await gravPres;await transmitirPres(presAtual())},gerarmes:gerarMes,
  async puxar(){
    avisar('Buscando a presença do dia...',30000);await trazerPres(D.obraId,D.data);
    if(!await presentesDoDia(D.obraId,D.data))return avisar('Não há presença marcada para esta obra nesta data. Marque na aba Presenças.',6000);
    if(D.efetivoManual&&!confirm('Trocar o efetivo digitado pelo da lista de presença?'))return;
    D.efetivoManual=false;await casarPresenca(D);mudou();await salvar();redesenhar();avisar('Efetivo e relação de presentes vindos da presença.');
  },
  marcarobra(){abrirPresenca({id:D.obraId,nome:D.obra.nome},D.data)}
};
document.querySelector('#tela').addEventListener('input',e=>{const k=e.target.dataset.obs;if(k){const v=e.target.value;alterarPres(presAtual(),p=>{if(p.itens[k]){p.itens[k].obs=v;p.itens[k].em=Math.max(Date.now(),p.itens[k].em+1)}})}});

/* ---------- carga inicial que vem junto com o app ---------- */
async function aplicarCarga(){
  try{
    const r=await fetch('carga-inicial.json',{cache:'no-cache'});if(!r.ok)return 0;const c=await r.json();
    if(c.tipo!=='LLK_OBRAS_CARGA'||String(c.geradoEm)===localStorage.getItem('diariollk.carga'))return 0;let n=0;
    for(const l of ['obras','colaboradores'])for(const x of c[l]||[]){const a=await DB.ler(l,x.id);if(!a||(x.alterado||0)>(a.alterado||0)){await DB.gravar(l,x);n++}}
    const g=GH.cfg();if(c.github&&!g.dono)GH.salvarCfg({...g,dono:c.github.dono||'',repo:c.github.repo||g.repo});
    localStorage.setItem('diariollk.carga',String(c.geradoEm));return n;
  }catch(e){return 0}
}
async function gerarCarga(){
  const os=await DB.todos('obras'),cs=await DB.todos('colaboradores');if(!os.length&&!cs.length)return avisar('Cadastre as obras e a equipe antes.');
  const g=GH.cfg(),c={tipo:'LLK_OBRAS_CARGA',v:1,geradoEm:Date.now(),github:{dono:g.dono,repo:g.repo},obras:os,colaboradores:cs};
  entregar(new File([JSON.stringify(c,null,1)],'carga-inicial.json',{type:'application/json'}),'Carga inicial pronta',`${os.length} obras e ${cs.length} colaboradores. Envie este arquivo para o repositório do app com o nome carga-inicial.json. Atenção: lá ele fica público.`);
}

/* ---------- backup ---------- */
const LOJAS=['obras','colaboradores','presencas','diarios','fotos'];
async function fazerBackup(){
  avisar('Montando o backup...',60000);const b={tipo:'LLK_OBRAS_BACKUP',v:1,em:new Date().toISOString()};for(const l of LOJAS)b[l]=await DB.todos(l);
  entregar(new File([JSON.stringify(b)],`Backup_LLK_Obras_${hoje()}.json`,{type:'application/json'}),'Backup pronto','O arquivo tem os diários, as fotos e as assinaturas. Guarde em lugar seguro.');
}
async function restaurarBackup(a){
  try{const b=JSON.parse(await a.text());if(b.tipo!=='LLK_OBRAS_BACKUP')throw 0;let n=0;
    for(const l of LOJAS)for(const x of b[l]||[]){
      const t=await DB.ler(l,x.id);
      if(t&&l==='presencas'){const j=juntar(t.itens,x.itens,'em');if(!iguais(j,t.itens,'em')){await DB.gravar(l,{...t,itens:j,sync:null});n++}continue}
      if(t&&(l==='fotos'||(x.alterado||0)<=(t.alterado||0)))continue;await DB.gravar(l,x);n++}
    avisar(`${n} registros restaurados. O que já estava mais novo no celular foi mantido.`,7000);
  }catch(e){avisar('Este arquivo não é um backup válido do app.',6000)}
}
