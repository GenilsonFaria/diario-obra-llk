// Transmissão para o repositório privado de dados no GitHub.
const GH=(()=>{
  const cfg=()=>({nome:'',dono:'',repo:'diario-obra-dados',token:'',...JSON.parse(localStorage.getItem('diariollk.cfg')||'{}')});
  const salvarCfg=c=>localStorage.setItem('diariollk.cfg',JSON.stringify(c));
  const pronto=()=>{const c=cfg();return !!(c.dono&&c.repo&&c.token)};
  const ERROS={401:'Acesso ao GitHub inválido ou vencido. Peça um novo link de acesso ao supervisor.',403:'A chave não tem permissão para gravar neste repositório, ou o limite do GitHub foi atingido.',404:'Repositório não encontrado. Confira o usuário, o nome do repositório e se a chave dá acesso a ele.'};
  async function api(cam,op={}){
    const c=cfg();let r;
    try{r=await fetch(`https://api.github.com/repos/${encodeURIComponent(c.dono)}/${encodeURIComponent(c.repo)}${cam}`,{...op,cache:'no-store',headers:{Authorization:'Bearer '+c.token,Accept:op.accept||'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(op.body?{'Content-Type':'application/json'}:{})}})}
    catch(e){throw Object.assign(new Error('Sem conexão com o GitHub.'),{rede:true})}
    if(r.status===401)localStorage.setItem('diariollk.expirou','1');else if(r.ok)localStorage.removeItem('diariollk.expirou');
    if(!r.ok)throw Object.assign(new Error(ERROS[r.status]||`O GitHub respondeu com erro ${r.status}.`),{status:r.status});
    return r;
  }
  const url=p=>'/contents/'+p.split('/').map(encodeURIComponent).join('/');
  const b64=blob=>new Promise((ok,er)=>{const f=new FileReader();f.onload=()=>ok(f.result.split(',')[1]||'');f.onerror=()=>er(f.error);f.readAsDataURL(blob)});
  // Mesmo cálculo que o git usa: permite pular arquivo que já está igual lá.
  async function sha(blob){const c=new Uint8Array(await blob.arrayBuffer()),h=new TextEncoder().encode(`blob ${c.length}\0`),t=new Uint8Array(h.length+c.length);t.set(h);t.set(c,h.length);return [...new Uint8Array(await crypto.subtle.digest('SHA-1',t))].map(x=>x.toString(16).padStart(2,'0')).join('')}
  async function lista(pasta){try{const j=await(await api(url(pasta))).json();return Object.fromEntries(j.map(a=>[a.name,a.sha]))}catch(e){if(e.status===404)return{};throw e}}
  async function repo(){return(await api('')).json()}
  async function gravar(pasta,nome,blob,msg,atual){
    if(atual&&atual===await sha(blob))return false;
    const content=await b64(blob);
    for(let i=0;;i++){
      try{await api(url(pasta+'/'+nome),{method:'PUT',body:JSON.stringify({message:msg,content,...(atual?{sha:atual}:{})})});return true}
      catch(e){if(i<3&&(e.status===409||e.status===422)){await new Promise(s=>setTimeout(s,500*(i+1)));atual=(await lista(pasta))[nome];continue}throw e}
    }
  }
  // arquivos: [{nome,blob}], na ordem de gravação
  async function enviarPasta(pasta,arquivos,msg,prog){
    await repo(); // falha cedo se a chave ou o repositório estiverem errados
    const la=await lista(pasta);let n=0;
    for(const a of arquivos){prog&&prog(++n,arquivos.length);await gravar(pasta,a.nome,a.blob,msg,la[a.nome])}
    const usados=new Set(arquivos.map(a=>a.nome));
    for(const nome in la)if(!usados.has(nome)&&/^foto-\d+\.jpg$/.test(nome))await api(url(pasta+'/'+nome),{method:'DELETE',body:JSON.stringify({message:msg,sha:la[nome]})});
  }
  async function caminhos(){
    const r=await repo();
    try{const j=await(await api(`/git/trees/${encodeURIComponent(r.default_branch)}?recursive=1`)).json();return j.tree.filter(t=>t.type==='blob').map(t=>t.path)}
    catch(e){if(e.status===404||e.status===409)return[];throw e}
  }
  async function lerJSON(p){
    try{const j=await(await api(url(p))).json();const b=Uint8Array.from(atob((j.content||'').replace(/\s/g,'')),c=>c.charCodeAt(0));return{dados:JSON.parse(new TextDecoder().decode(b)),sha:j.sha}}
    catch(e){if(e.status===404)return null;throw e}
  }
  // Lê, junta e grava. Se outro celular gravou no meio, lê de novo e refaz.
  async function mesclar(p,f,msg){
    for(let i=0;;i++){
      const r=await lerJSON(p),{dados,mudou}=await f(r?.dados);if(!mudou)return dados;
      try{await api(url(p),{method:'PUT',body:JSON.stringify({message:msg,content:await b64(new Blob([JSON.stringify(dados,null,1)])),...(r?{sha:r.sha}:{})})});return dados}
      catch(e){if(i<4&&(e.status===409||e.status===422)){await new Promise(s=>setTimeout(s,400*(i+1)+Math.random()*400));continue}throw e}
    }
  }
  const baixar=async p=>(await api(url(p),{accept:'application/vnd.github.raw+json'})).blob();
  return{cfg,salvarCfg,pronto,repo,enviarPasta,caminhos,baixar,lerJSON,mesclar};
})();
