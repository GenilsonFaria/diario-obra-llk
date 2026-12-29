// Senha do supervisor e link de acesso para celular.
const SENHA_MIN=15*60*1000; // depois de digitar a senha, vale por 15 minutos
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function hashSenha(senha,sal){
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(senha),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(sal),iterations:150000,hash:'SHA-256'},k,256));
}
const senhaCfg=()=>JSON.parse(localStorage.getItem('diariollk.senha')||'null');
const temSenha=()=>!!senhaCfg()?.hash;
const liberado=()=>+(sessionStorage.getItem('diariollk.lib')||0)>Date.now();
// Janela com campos de senha. confere(valores) devolve um texto de erro, ou nada se deu certo.
function pedirSenha(titulo,texto,campos,confere){
  return new Promise(ok=>{
    const j=$('#janela');
    j.innerHTML=`<h2>${titulo}</h2>${texto?`<p class="leve">${texto}</p>`:''}<form id="fs">${campos.map((c,i)=>`<label>${c}<input type="password" name="c${i}" autocomplete="off"></label>`).join('')}<p id="ers" role="alert" style="color:var(--erro);font-weight:600"></p><button class="b p l">Confirmar</button></form><button class="b l" id="cx">Cancelar</button>`;
    let feito=false;j.onclose=()=>{j.innerHTML='';if(!feito)ok(false)};j.showModal();$('#fs [name=c0]').focus();
    $('#cx').onclick=()=>j.close();
    $('#fs').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
      const erro=await confere(campos.map((_,i)=>e.target['c'+i].value));b.disabled=false;
      if(erro){$('#ers').textContent=erro;e.target.c0.select();return}
      feito=true;j.close();ok(true)};
  });
}
const liberar=()=>sessionStorage.setItem('diariollk.lib',Date.now()+SENHA_MIN);
// Libera as telas de cadastro e os ajustes. Sem senha criada ainda, libera.
async function exigirSenha(){
  if(!temSenha()||liberado())return true;
  return pedirSenha('Senha do supervisor','Para alterar obras, equipe e ajustes.',['Senha'],async([v])=>{
    const s=senhaCfg();if(await hashSenha(v,s.sal)===s.hash){liberar();return}
    await new Promise(t=>setTimeout(t,700));return'Senha errada. Tente de novo.';
  });
}
async function definirSenha(){
  if(temSenha()&&!await exigirSenha())return;
  const ok=await pedirSenha(temSenha()?'Trocar senha do supervisor':'Criar senha do supervisor','Mínimo de 4 caracteres. A senha vale para todos os celulares.',['Nova senha','Repita a nova senha'],async([a,b])=>{
    if(a.length<4)return'A senha precisa de pelo menos 4 caracteres.';if(a!==b)return'As duas senhas não são iguais.';
    const sal=uid()+uid();localStorage.setItem('diariollk.senha',JSON.stringify({sal,hash:await hashSenha(a,sal),alterado:Date.now()}));liberar();
  });
  if(!ok)return;avisar(GH.pronto()?'Senha salva. Os outros celulares recebem ao abrir o app com internet.':'Senha salva neste aparelho.',6000);sincFundo('');rota();
}
// A senha fica no repositório privado para valer em todos os celulares.
async function sincSenha(){
  const cam='cadastro/config.json';
  const f=await GH.mesclar(cam,async r=>{const l=senhaCfg(),rs=r?.senha;const vale=!rs||(l&&(l.alterado||0)>(rs.alterado||0))?l:rs;return{dados:{v:1,...(r||{}),senha:vale},mudou:JSON.stringify(vale)!==JSON.stringify(rs)}},'Senha do supervisor');
  if(f.senha&&JSON.stringify(f.senha)!==JSON.stringify(senhaCfg())){localStorage.setItem('diariollk.senha',JSON.stringify(f.senha));return true}
  return false;
}

/* ---------- link de acesso ---------- */
const b64u={de:s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))),para:s=>btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
function lerLinkAcesso(){
  const m=location.hash.match(/^#acesso=([\w-]+)/);if(!m)return false;
  try{const a=JSON.parse(b64u.de(m[1]));if(!a.t||!a.d)throw 0;GH.salvarCfg({...GH.cfg(),dono:a.d,repo:a.r||'diario-obra-dados',token:a.t,nome:a.n||GH.cfg().nome});localStorage.removeItem('diariollk.expirou')}
  catch(e){history.replaceState(null,'',location.pathname+'#/');avisar('Este link de acesso está incompleto. Peça outro ao supervisor.',8000);return false}
  history.replaceState(null,'',location.pathname+'#/');return true;
}
async function telaLink(){
  topo('Link de acesso','#/ajustes');
  $('#tela').innerHTML=`<p>Gere um link para cada pessoa. Ao abrir o link no celular, o app já fica ligado ao GitHub, sem ninguém precisar digitar a chave.</p>
  <label>Nome da pessoa<input id="ln" autocomplete="off" autocapitalize="words" placeholder="Ex.: João Supervisor"></label>
  <p class="leve"><b>Atenção:</b> o link carrega a chave de acesso. Quem tiver o link entra nos dados. Envie só no privado, para a própria pessoa. Se alguém sair, gere uma chave nova no GitHub, cole em Ajustes e mande um link novo para quem continua.</p>`;
  $('#rodape').innerHTML='<div><button class="b p" id="gl">Gerar link</button></div>';
  $('#gl').onclick=()=>{
    const c=GH.cfg(),n=$('#ln').value.trim();if(!c.token)return avisar('Cole a chave em Ajustes primeiro.');if(!n)return avisar('Informe o nome da pessoa.');
    const url=`${location.origin}${location.pathname}#acesso=${b64u.para(JSON.stringify({d:c.dono,r:c.repo,t:c.token,n}))}`;
    const msg=`Olá, ${n}! Este é o seu acesso ao app LLK Obras. Abra o link no Chrome do celular e depois toque nos três pontinhos > Instalar app.\n\n${url}\n\nNão encaminhe este link para outras pessoas.`;
    const j=$('#janela');j.innerHTML=`<h2>Link para ${esc(n)}</h2><p class="leve">Envie só para essa pessoa.</p><a class="b p l" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">Enviar pelo WhatsApp</a><button class="b l" id="cl">Copiar mensagem</button><button class="b l" id="fe">Fechar</button>`;
    j.onclose=()=>{j.innerHTML=''};j.showModal();$('#fe').onclick=()=>j.close();
    $('#cl').onclick=async()=>{try{await navigator.clipboard.writeText(msg);avisar('Mensagem copiada.')}catch(e){avisar('Não consegui copiar. Use o botão do WhatsApp.')}};
  };
}
