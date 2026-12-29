// Monta o PDF do diário no próprio celular (funciona sem internet).
const EMPRESA={marca:'LLK CONSTRUTORA',l1:'LLK Construtora Ltda  |  CNPJ 54.043.899/0001-59',l2:'Rua Carim Jorge, 229, Lote P/1, Quadra O, Jardim Nova América, Suzano/SP, CEP 08.655-760'};
const dataBR=s=>s?s.split('-').reverse().join('/'):'';
const diaSemana=s=>s?new Date(s+'T12:00').toLocaleDateString('pt-BR',{weekday:'long'}):'';
const CLIMA=['Bom','Nublado','Chuva fraca','Chuva forte'],PERIODOS=[['manha','Manhã'],['tarde','Tarde'],['noite','Noite']];
function gerarPDF(d,fotos){
  const doc=new jspdf.jsPDF({unit:'mm',format:'a4',compress:true});
  doc.setProperties({title:`Diário de Obra ${d.obra.nome} ${dataBR(d.data)}`,author:'LLK Construtora'});
  doc.setCreationDate(new Date(d.alterado));doc.setFileId((d.id+d.rev).split('').map(c=>c.charCodeAt(0).toString(16)).join('').toUpperCase().padEnd(32,'0').slice(0,32));
  const L=12,CW=186,FIM=284,AZ=[31,58,95],LI=[154,167,181],HE=[230,236,242],TI=[26,26,26],SU=[74,88,102];let y;
  const lp=s=>String(s??'').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,'-').replace(/…/g,'...').replace(/•/g,'-').replace(/\t/g,' ').replace(/[^\n\x20-\x7E\xA0-\xFF]/g,'');
  const fonte=(t=9,b=0,c=TI)=>{doc.setFont('helvetica',b?'bold':'normal');doc.setFontSize(t);doc.setTextColor(...c)};
  const tx=(s,x,yy,o)=>doc.text(lp(s),x,yy,o);
  const cx=(x,yy,w,h,f)=>{doc.setDrawColor(...LI);doc.setLineWidth(.2);if(f)doc.setFillColor(...f);doc.rect(x,yy,w,h,f?'FD':'S')};
  const quebra=(s,w,t=9,b=0)=>{fonte(t,b);return lp(s).split('\n').flatMap(l=>doc.splitTextToSize(l,w*.96))};
  const AL=4; // altura de linha
  function campos(itens){
    const ls=itens.map(([,v,w])=>quebra(v||'-',w-2.6,9.5)),h=Math.max(...ls.map(l=>l.length))*AL+6;let x=L;
    itens.forEach(([r,,w],i)=>{cx(x,y,w,h);fonte(7,0,SU);tx(r,x+1.3,y+3.2);fonte(9.5);ls[i].forEach((l,k)=>doc.text(l,x+1.3,y+7.5+k*AL));x+=w});y+=h;
  }
  const num=String(d.numero||'').padStart(3,'0');
  function cab(){
    fonte(15,1,AZ);tx(EMPRESA.marca,L,17);tx('DIÁRIO DE OBRA',L+CW,17,{align:'right'});
    fonte(8,0,SU);tx(EMPRESA.l1,L,21.5);tx('Relatório diário (RDO)',L+CW,21.5,{align:'right'});fonte(7.5,0,SU);tx(EMPRESA.l2,L,25.3);
    doc.setDrawColor(...AZ);doc.setLineWidth(.5);doc.line(L,28,L+CW,28);y=31;
    campos([['Obra',d.obra.nome,114],['Data',dataBR(d.data),42],['RDO nº',num,30]]);
  }
  const nova=()=>{doc.addPage();cab();y+=3};
  const cabe=h=>{if(y+h>FIM)nova()};
  let ns=0;
  const faixa=t=>{doc.setFillColor(...AZ);doc.rect(L,y,CW,6,'F');fonte(9,1,[255,255,255]);tx(t,L+2,y+4.2);y+=6};
  const secao=(t,h=14)=>{y+=3;cabe(6+h);const s=`${++ns}. ${t}`;faixa(s);return s};
  function tabela(t,cols,linhas){
    const s=secao(t);
    if(!linhas.length){cx(L,y,CW,7);fonte(9,0,SU);tx('Sem registro.',L+2,y+4.7);y+=7;return}
    const topo=()=>{let x=L;for(const[r,w]of cols){cx(x,y,w,5.4,HE);fonte(7.5,1);tx(r,x+1.3,y+3.7);x+=w}y+=5.4};topo();
    for(const l of linhas){
      const ce=l.map((v,i)=>quebra(v??'',cols[i][1]-2.6));let ini=0;const tot=Math.max(1,...ce.map(c=>c.length));
      while(ini<tot){ // linha muito alta continua na próxima página
        let n=tot-ini;const livre=Math.floor((FIM-y-2.6)/AL);
        if(n>livre){if(n<=40||livre<3){nova();faixa(s+' (continuação)');topo();n=Math.min(n,Math.floor((FIM-y-2.6)/AL))}else n=livre}
        const h=n*AL+2.6;let x=L;ce.forEach((c,i)=>{cx(x,y,cols[i][1],h);fonte(9);c.slice(ini,ini+n).forEach((q,k)=>doc.text(q,x+1.3,y+4.2+k*AL));x+=cols[i][1]});y+=h;ini+=n;
      }
    }
  }
  function texto(t,v){
    const s=secao(t);let ls=quebra((v||'').trim()||'Sem registro.',CW-4);
    while(ls.length){let n=Math.floor((FIM-y-3)/AL);if(n<1){nova();faixa(s+' (continuação)');n=Math.floor((FIM-y-3)/AL)}const p=ls.splice(0,n),h=p.length*AL+3;cx(L,y,CW,h);fonte(9);p.forEach((q,k)=>doc.text(q,L+2,y+4.4+k*AL));y+=h}
  }
  cab();
  campos([['Contratante',d.obra.contratante,76],['Endereço da obra',d.obra.endereco,110]]);
  campos([['Responsável pelo preenchimento',d.responsavel,76],['Dia da semana',diaSemana(d.data),38],['Início',d.inicio,22],['Intervalo',d.intervalo,28],['Término',d.termino,22]]);
  tabela('Condições do tempo',[['Período',40],['Tempo',80],['Trabalho',66]],PERIODOS.map(([k,n])=>[n,d.clima[k].t||'-',d.clima[k].parado?'Parado':d.clima[k].t?'Normal':'-']));
  const ef=d.efetivo.filter(e=>e.f&&(+e.p||+e.x));
  tabela('Efetivo na obra',[['Função',122],['Presentes',32],['Faltas',32]],ef.length?[...ef.map(e=>[e.f,String(+e.p||0),String(+e.x||0)]),['Total',String(ef.reduce((s,e)=>s+(+e.p||0),0)),String(ef.reduce((s,e)=>s+(+e.x||0),0))]]:[]);
  const pr=(d.presentes||[]);if(pr.length)tabela('Relação de presentes',[['Nome',80],['Função',46],['Situação',60]],pr.map(p=>[p.nome,p.funcao,({P:'Presente',M:'Meio dia',F:'Falta'})[p.st]+(p.obs?` - ${p.obs}`:'')]));
  const com=(a,...k)=>a.filter(i=>k.some(c=>String(i[c]||'').trim()));
  tabela('Serviços executados',[['Local / pavimento',40],['Descrição do serviço',88],['Quantidade',26],['Situação',32]],com(d.servicos,'local','desc','qtd').map(s=>[s.local,s.desc,s.qtd,s.sit]));
  tabela('Equipamentos',[['Equipamento',110],['Quantidade',30],['Situação',46]],com(d.equipamentos,'nome').map(e=>[e.nome,e.qtd,e.sit]));
  tabela('Materiais recebidos',[['Material',76],['Quantidade',28],['Fornecedor',52],['Nota fiscal',30]],com(d.materiais,'desc').map(m=>[m.desc,m.qtd,m.forn,m.nf]));
  const sg=d.seg,sn=v=>v||'Não informado';
  tabela('Segurança do trabalho',[['Item',70],['Registro',116]],[['DDS realizado',sn(sg.dds)+(sg.tema?` - Tema: ${sg.tema}`:'')],['EPIs conferidos',sn(sg.epi)],['Área sinalizada e isolada',sn(sg.area)],['Acidente ou incidente',sn(sg.acidente)+(sg.acidente==='Sim'&&sg.acidenteDesc?` - ${sg.acidenteDesc}`:'')]]);
  texto('Ocorrências, paralisações e pendências',d.ocorrencias);
  texto('Programação para o próximo dia',d.programacao);
  texto('Observações do engenheiro da obra',d.obsEng);
  if(fotos.length){
    for(let i=0;i<fotos.length;i+=2){
      const par=fotos.slice(i,i+2).map((f,k)=>({...f,n:i+k+1})).map(f=>({...f,ls:quebra(`Foto ${f.n}${f.legenda?': '+f.legenda:''}`,88,8.5)}));
      const hl=Math.max(...par.map(p=>p.ls.length))*AL+3,H=66;
      if(!i)secao('Registro fotográfico',H+hl+2);else cabe(H+hl+2);
      y+=2;
      par.forEach((f,k)=>{const x=L+k*94;cx(x,y,92,H);const e=Math.min(90/f.w,(H-2)/f.h),w=f.w*e,h=f.h*e;doc.addImage(f.src,'JPEG',x+46-w/2,y+H/2-h/2,w,h,'f'+f.n,'NONE');cx(x,y+H,92,hl);fonte(8.5);f.ls.forEach((l,j)=>doc.text(l,x+1.5,y+H+4.2+j*AL))});
      y+=H+hl;
    }
  }
  secao('Assinaturas',47);cx(L,y,CW,46);
  [['sup','Supervisor'],['eng','Engenheiro da obra']].forEach(([k,r],i)=>{
    const a=d.ass[k],x=L+5+i*93,m=x+41.5;
    if(a){const e=Math.min(78/a.w,20/a.h);doc.addImage(a.img,'JPEG',m-a.w*e/2,y+23-a.h*e,a.w*e,a.h*e,k,'NONE')}
    else{fonte(9,0,SU);tx('Pendente de assinatura',m,y+18,{align:'center'})}
    doc.setDrawColor(...TI);doc.setLineWidth(.25);doc.line(x,y+24,x+83,y+24);
    fonte(8.5,1);tx(r,m,y+28,{align:'center'});
    if(a){fonte(8.5);tx(doc.splitTextToSize(lp(a.nome),83)[0],m,y+32.3,{align:'center'});fonte(8,0,SU);if(a.reg)tx(a.reg,m,y+36.4,{align:'center'});tx('Assinado na tela em '+new Date(a.em).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}),m,y+40.5,{align:'center'})}
  });
  const n=doc.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);fonte(7.5,0,SU);tx(`Página ${i} de ${n}`,L+CW,291,{align:'right'})}
  return doc.output('blob');
}
