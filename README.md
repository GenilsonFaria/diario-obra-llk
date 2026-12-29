# LLK Obras

App de diário de obra e presença para celular. Funciona sem internet, gera o PDF, recolhe as assinaturas na tela e transmite para um repositório privado.

## São dois repositórios

| Repositório | Tipo | Conteúdo |
|---|---|---|
| `diario-obra-llk` | Público | Só o programa (estes arquivos). Nenhum dado de obra. |
| `diario-obra-dados` | **Privado** | Diários, fotos, assinaturas, PDFs, presenças e lista de colaboradores. |

## 1. Criar o repositório dos dados
1. No GitHub: **New repository**, nome `diario-obra-dados`, opção **Private**.
2. Marque **Add a README file** e crie.

## 2. Publicar o app
1. **New repository**, nome `diario-obra-llk`, opção **Public**.
2. **Add file > Upload files**. Arraste todos os arquivos desta pasta (os arquivos, não a pasta) e clique em **Commit changes**.
3. **Settings > Pages**. Em *Branch*, escolha `main` e `/ (root)` e salve.
4. Em alguns minutos o app abre em `https://SEU-USUARIO.github.io/diario-obra-llk/`.

## 3. Criar a chave de acesso
1. Foto do perfil > **Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token**.
2. Em *Repository access*, marque **Only select repositories** e escolha só `diario-obra-dados`.
3. Em *Permissions*, adicione **Contents** com **Read and write**.
4. Defina a validade, gere e copie a chave. Uma chave só pode servir para todos os celulares, enviada pelo link de acesso (passo 4b).

Nunca coloque a chave em arquivo do repositório público nem envie em grupo.

## 4. Configurar o PC do supervisor
1. Abra o endereço do app no navegador do PC, vá em **Ajustes**, cole a chave e clique em **Salvar e testar**.
2. Em **Ajustes > Criar senha do supervisor**, defina a senha. Ela passa a valer em todos os celulares e é pedida para alterar obras, equipe e ajustes.

## 4b. Liberar um celular (link de acesso)
1. No PC: **Ajustes > Gerar link de acesso**, digite o nome da pessoa e envie pelo WhatsApp, no privado.
2. A pessoa abre o link no **Chrome** do celular e toca em três pontinhos > **Instalar app**. Não precisa digitar nada.
3. O link carrega a chave: quem tiver o link entra nos dados. Não encaminhe em grupos.
4. Se alguém sair: no GitHub, apague a chave antiga e gere outra; cole a nova em Ajustes no PC e mande um link novo para quem continua. Quem ficou com a chave antiga vê o aviso "Acesso ao GitHub expirado".
5. No iPhone o link precisa ser aberto no Safari, e o app instalado depois pela opção Adicionar à Tela de Início; se não funcionar, cole a chave em Ajustes no próprio app.

## 5. Cadastrar a equipe (uma vez só)
1. Aba **Obras**: cadastre as obras.
2. Aba **Equipe > Colar lista do Excel**: copie as colunas nome e função e cole.
3. Os outros celulares recebem a lista ao abrir o app com internet.

## Carga inicial junto com o app (opcional)
Para o celular novo já abrir com as obras e a equipe, sem colar lista:
1. No celular onde você cadastrou tudo: **Ajustes > Gerar carga inicial do app** > Baixar arquivo.
2. Envie o arquivo para o repositório `diario-obra-llk` com o nome exato `carga-inicial.json` (se o celular baixar como `carga-inicial (1).json`, renomeie).
3. Quem instalar depois já recebe obras, equipe e o usuário do GitHub. Só a chave continua sendo colada em Ajustes.

Atenção: o repositório do app é público, então esse arquivo mostra os nomes e funções da equipe para quem tiver o endereço. A chave do GitHub nunca vai nele.

## Presença e diário
A presença é marcada **dentro do diário**, na etapa **Equipe**: um diário por obra e por dia, com Presente, Meio dia ou Falta para cada colaborador. O efetivo por função e a relação de presentes se montam sozinhos e saem no PDF. Se dois celulares abrirem o diário da mesma obra e data, as marcações se juntam. Depois da primeira assinatura, a presença daquele diário fica travada. Ao transmitir o diário, a presença vai junto. O Excel de presença do mês fica na aba Diários.

## Envio do PDF
O PDF do diário só é liberado depois que o diário chega ao GitHub. O botão **Transmitir e enviar pelo WhatsApp** transmite primeiro; sem internet, o diário fica salvo e o PDF é liberado depois da transmissão. Se o diário for alterado depois, é preciso transmitir de novo.

## Atualizar o app
Envie os arquivos novos para `diario-obra-llk` por **Upload files**, por cima dos antigos. Os celulares pegam a versão nova ao abrir com internet. Os dados não são apagados.

## Onde ficam os dados no GitHub

    diarios/NOME-DA-OBRA/2026-12-16_RDO-001_ab12/
        relatorio.pdf
        diario.json
        foto-01.jpg, foto-02.jpg...
    presencas/2026-12/2026-12-16_nome-da-obra.json
    cadastro/colaboradores.json
    cadastro/obras.json

Transmitir de novo atualiza a mesma pasta. As versões anteriores continuam no histórico do GitHub.

## Cuidados
- Até transmitir, o diário existe só naquele celular. Limpar os dados do navegador apaga o que não foi transmitido.
- Quem tem a chave consegue ver e alterar tudo no repositório de dados, inclusive a lista de colaboradores.
- Reabrir um diário assinado apaga as duas assinaturas.

Geração de PDF: jsPDF (licença MIT, no início do arquivo jspdf.umd.min.js).
