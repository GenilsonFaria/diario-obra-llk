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
4. Defina a validade, gere e copie a chave. Crie uma chave para cada celular: se um aparelho sumir, você cancela só a dele.

Nunca coloque a chave em arquivo do repositório público nem envie em grupo.

## 4. Instalar no celular
1. Abra o endereço do app no Chrome.
2. Menu de três pontos > **Adicionar à tela inicial** > **Instalar**.
3. No app: **Ajustes**, cole a chave e toque em **Salvar e testar**.

No iPhone, use o Safari: Compartilhar > Adicionar à Tela de Início.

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
A presença marcada na aba Presenças preenche sozinha o efetivo e a **relação de presentes** do diário da mesma obra e data, inclusive o que outro celular marcou. Isso vale até a primeira assinatura; depois o diário fica congelado. Ao transmitir o diário, a presença do dia vai junto. Se você digitar o efetivo à mão, o app para de usar a presença até você tocar em **Voltar a usar a presença**.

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
