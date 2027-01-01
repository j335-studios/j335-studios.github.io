# Site do J335-STUDiOS

Site estático e responsivo para o estúdio J335-STUDiOS. O projeto usa HTML, CSS e JavaScript sem framework, Bootstrap 5.3 e ícones Font Awesome. Não requer etapa de compilação. Firebase Authentication e Cloud Firestore alimentam o catálogo, a conta e a comunidade.

## Executar localmente

Instale as dependências com `npm install` e execute `npm run serve`; abra `http://localhost:8000`. O servidor local resolve os mesmos caminhos limpos usados no GitHub Pages, como `/products/` e `/product-details/?id=<identificador>`. Servir por HTTP é necessário para os módulos e para os fluxos do Firebase. Os produtos, preços, textos da licença e links externos ficam centralizados em `js/data.js`.

## Páginas

- Início: `/`
- Catálogo: `/products/`
- Detalhes do produto: `/product-details/?id=<identificador-publicado>`
- Desenvolvedores: `/developers/`
- Sobre o estúdio: `/about/`
- Licença: `/license/`
- Suporte: `/support/`
- Conta Firebase: `/account/`
- Comunidade: `/community/`

O painel administrativo não faz parte da versão publicada no GitHub Pages.

## GitHub Pages

Publique a raiz do repositório como origem do GitHub Pages. O Jekyll precisa estar habilitado para processar os permalinks YAML no início dos arquivos HTML; mantenha removido o arquivo `.nojekyll`. As páginas usam caminhos limpos terminados em `/` e os recursos usam caminhos absolutos a partir do domínio. O domínio `j335-studios.github.io` já está autorizado no Firebase Authentication.

Este clone é a origem do site público no repositório [j335-studios/j335-studios.github.io](https://github.com/j335-studios/j335-studios.github.io). O workspace principal de desenvolvimento é separado e não publica alterações automaticamente.

## Configurar Firebase

1. Crie um projeto Firebase, registre um app Web e habilite Google como provedor em Authentication.
2. Crie o banco Cloud Firestore e configure os domínios autorizados do Authentication para o endereço local e o domínio do GitHub Pages.
3. Copie `apiKey`, `authDomain`, `projectId` e `appId` do app Web para `js/firebase-config.js`. Esses valores de configuração Web são públicos; a proteção depende das regras do Firestore. Nunca coloque uma chave privada ou credenciais de Admin SDK no site.
4. O projeto já aponta para `j335-studios-335` como padrão. Em um terminal com acesso à conta, rode `npm install`, `npm exec -- firebase login` e `npm exec -- firebase projects:list`; confirme o projeto e então `npm run deploy:firestore` publica as regras e índices. Antes da publicação, valide as regras localmente com `npm run test:rules` (requer Java 25+).
5. Entre uma vez no site com a conta que será administradora e copie o UID em **Authentication → Users**. Em ambiente local confiável, autentique o Google Cloud SDK com `gcloud auth application-default login`, defina `$env:GCLOUD_PROJECT = "j335-studios-335"` e execute `npm run admin:claim -- "UID"`. O script confirma o projeto e pede confirmação antes de alterar a conta. Nunca execute o Firebase Admin SDK no navegador nem coloque uma chave privada no repositório. Depois, encerre e inicie a sessão novamente para atualizar o token.

O provedor Google e o domínio `j335-studios.github.io` foram conferidos no Firebase Authentication. O acesso administrativo é validado tanto pela custom claim quanto pelas regras do Firestore. Leitores não autenticados podem ler produtos publicados e tópicos publicados. Usuários autenticados podem publicar tópicos e respostas e enviar sugestões privadas e denúncias. Somente administradores podem cadastrar/publicar produtos, revisar sugestões e moderar tópicos. Não há upload de arquivos. A página **Conta** usa o mesmo login Google do Firebase; autenticar não valida compras nem libera downloads.

Cada produto pode incluir a versão compatível do Minecraft (`minecraftVersion`, até 80 caracteres), separada da versão do produto e da compatibilidade adicional. Os cards e a página de detalhes mostram essa informação; documentos antigos sem o campo continuam válidos. Os detalhes também exibem recursos, instruções e notas de versão. O vídeo usa a miniatura oficial do YouTube como capa clicável e abre o vídeo em outra aba; nenhum player incorporado é carregado.

Os produtos podem incluir capa principal, miniatura, até oito capturas de galeria, link do pacote, cor de destaque e conteúdo README em Markdown. O README é convertido em uma apresentação segura para o site: HTML bruto não é permitido e links externos são limitados a HTTPS. A galeria possui carrossel com navegação por botões, indicadores, teclado e toque; as imagens também abrem em visualizador amplo.

Ao carregar uma ficha, o navegador define título, descrição e metadados Open Graph/Twitter a partir do produto e usa sua miniatura na partilha. O botão de compartilhamento inclui nome, texto e link. Como a personalização acontece no cliente, crawlers que não executam JavaScript podem exibir apenas a prévia genérica do HTML; prévias individuais para esses crawlers exigiriam renderização no servidor.

Os carregamentos da conta, comunidade, painel, detalhes de produtos e sincronização do catálogo usam skeletons responsivos reutilizáveis. O site também usa transições entre páginas e animações discretas ao rolar; as animações respeitam a configuração de movimento reduzido do sistema.

### Catálogo

Os produtos disponíveis vêm do Firestore quando o catálogo está publicado no Firebase. O catálogo estático não contém listagens demonstrativas. No painel administrativo, cada item pode ser salvo como rascunho ou publicado.

## Itens que exigem configuração externa

- Disponibilidade, compatibilidade com versões do Minecraft, instruções de instalação e histórico de versões do produto ainda precisam ser confirmados.
- O checkout só abre quando o administrador cadastrar no produto um link HTTPS de compra/entrega. O site não processa pagamentos.
- Doações são abertas pelo link HTTPS informado em `config.links.donation` (`ko-fi.com/j335studios`).
- Conta, comunidade e painel usam Google Authentication quando o Firebase estiver configurado; o login não verifica compras.
- O Firebase requer uma origem HTTPS ou ambiente local servido por HTTP; abrir as páginas diretamente como `file://` não permite todos os fluxos de autenticação.
- O suporte abre um rascunho no aplicativo de e-mail do visitante; o site não envia nem armazena as mensagens.

## Recursos externos

Bootstrap CSS, Font Awesome e as fontes preferenciais são carregados de CDNs públicos. A folha de estilos define fontes de sistema alternativas.
