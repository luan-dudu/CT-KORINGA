# App CT Koringa (Android + iOS)

O app usa **o mesmo código do site** (React), empacotado com o **Capacitor 9**.
- **No app**, o visitante vê telas com abas no rodapé: Início, Modalidades, Galeria, Contato e Área do CT. Não aparece a página longa do site.
- **A Área do CT** abre o painel de gestão completo (alunos, presenças, loja, financeiro).
- **Backend e banco** são os mesmos do site: Netlify Functions + Neon. O app chama `https://ct-koringa.netlify.app/api`.

| O quê | Onde |
|---|---|
| Telas do app | `src/mobile/MobileApp.tsx` + `MobileApp.css` |
| Conteúdo (modalidades, contatos), compartilhado com o site | `src/data/ctContent.tsx` |
| Detecção de app e endereço da API | `src/platform.ts` |
| Recursos nativos (links externos, botão voltar, splash, status bar) | `src/native.ts` |
| Configuração do app (id, nome, splash) | `capacitor.config.ts` |
| Projeto Android / iOS | `android/`, `ios/` |
| Ícone e splash de origem | `assets/` (os nativos são gerados a partir dele) |

**Identificador do app:** `com.lebtech.ctkoringa`. Depois de publicado, **não pode mudar**.

---

## Ver as telas do app sem instalar
- No navegador (celular ou PC): **https://ct-koringa.netlify.app/app**
- Localmente: `npx netlify dev` → http://localhost:8888/app

## Gerar o app depois de mudar o código
```bash
npm run app:sync          # build do site + copia para android/ e ios/
```
Sempre que mudar algo em `src/`, rode `app:sync` antes de gerar o Android ou o iOS.

> O site **não muda**: o modo app só liga dentro do Android/iOS ou em `/app`.

---

## Android

### Pré-requisitos (já instalados nesta máquina)
- **Java 21:** `C:\Users\luanb\Android\jdk-21.*`
- **Android SDK:** `C:\Users\luanb\Android\Sdk` (está em `android/local.properties`, que não vai para o git)

### APK de teste (instalar direto no celular)
```bash
npm run android:apk
```
O arquivo sai em `android/app/build/outputs/apk/debug/app-debug.apk`. Para instalar:
1. Mande o arquivo para o celular (WhatsApp, Drive ou cabo).
2. Abra o arquivo e permita "instalar apps desconhecidos".

### Distribuir para testadores (Firebase App Distribution, sem loja)
Projeto Firebase **ct-koringa-app** (conta luanbalbino@gmail.com).
```bash
npm run android:apk
npx firebase-tools appdistribution:distribute android/app/build/outputs/apk/debug/app-debug.apk   --app 1:88959406602:android:a07140db15eea3e3e205f3 --project ct-koringa-app   --testers "email1@gmail.com,email2@gmail.com" --release-notes "o que mudou"
```
Cada testador recebe um e-mail do Google com o link para instalar.
Antes de cada nova distribuição, aumente o `versionCode` (ver abaixo).

### Versão para a Play Store (AAB assinado)
```bash
npm run android:release
```
O arquivo sai em `android/app/build/outputs/bundle/release/app-release.aab`.
- A assinatura usa a chave de upload em `C:\Users\luanb\Android\keys\` (`ctkoringa-upload.jks` + `keystore.properties`).
- ⚠️ **Faça backup dessa pasta** (Drive ou pendrive). Sem ela não dá para publicar atualizações. Se perder, dá para pedir a troca da chave ao Google, mas isso leva dias.

### Antes de cada nova versão
Em `android/app/build.gradle`, aumente os dois valores:
- `versionCode`: um número inteiro, sempre +1 (1, 2, 3…)
- `versionName`: o que o usuário vê (1.0.0, 1.0.1…)

---

## iOS (precisa de macOS)
A Apple só permite gerar o app de iPhone num Mac (Xcode). Há duas opções:

**Opção 1: Mac com Xcode**
```bash
npm install && npm run app:sync
npx cap open ios          # abre o Xcode
```
1. No Xcode, em *Signing & Capabilities*, escolha o Team da conta Apple Developer.
2. Vá em *Product → Archive → Distribute App → App Store Connect*.

**Opção 2: sem Mac, com Codemagic** (build na nuvem, tem plano gratuito)
1. Conecte o repositório no Codemagic e escolha *Capacitor*.
2. Ligue a conta Apple Developer (chave da App Store Connect API).
3. O Codemagic gera e envia o app para o TestFlight e para a App Store.

As permissões (câmera e fotos), o nome e os ícones já estão configurados em `ios/App/App/Info.plist`.

---

## Contas das lojas (responsável: dono do CT / LEB TECH)
| Loja | Custo | Observações |
|---|---|---|
| Google Play Console | US$ 25, uma vez | Conta **pessoal** nova: precisa de **teste fechado com 12 pessoas por 14 dias** antes de publicar. Conta de **organização** (CNPJ + número D-U-N-S) não tem essa exigência. |
| Apple Developer Program | US$ 99 por ano | Como organização, precisa de CNPJ + D-U-N-S (gratuito, sai em alguns dias). |

---

## Textos para a ficha da loja

**Nome:** CT Koringa
**Subtítulo (Apple, até 30 caracteres):** Lutas em Pouso Alegre/MG
**Descrição curta (Google, até 80 caracteres):** Boxe, Muay Thai, Jiu-Jitsu e MMA em Pouso Alegre. Agende sua aula experimental!

**Descrição completa:**
> O app oficial do CT Koringa Fight Team, em Pouso Alegre/MG.
>
> • Conheça as modalidades: Boxe, Muay Thai, Jiu-Jitsu, MMA e Personal Fight 1x1, com a ficha técnica de cada uma
> • Agende sua aula experimental direto pelo WhatsApp
> • Veja fotos e vídeos dos treinos e eventos
> • Endereço, horários e rota até o CT
>
> Para a equipe do CT, a Área do CT reúne a gestão completa: cadastro de alunos, controle de presença (inclusive check-in pela foto da turma), loja, financeiro e lembretes de cobrança.
>
> Disciplina • Respeito • Evolução

**Categoria:** Saúde e fitness (ou Esportes)
**Classificação etária:** Livre (4+)
**Política de privacidade:** https://ct-koringa.netlify.app/#privacidade
**Site / suporte:** https://ct-koringa.netlify.app
**Capturas de tela:** abra `/app` no celular e tire 4 a 6 prints (Início, Modalidades, ficha de uma modalidade, Galeria, Contato).

### Formulários de privacidade (Google "Segurança dos dados" / Apple "Privacidade do app")
- **Visitante** (sem login): o app **não coleta dados** e não tem anúncios nem rastreamento.
- **Área da equipe** (com login): a equipe cadastra dados de alunos.
  - Dados: nome, telefone, fotos, contrato, presenças e pagamentos.
  - Finalidade: funcionalidade do app (gestão).
  - Não é usado para rastreamento nem para publicidade.
  - Criptografado em trânsito (HTTPS).
  - O aluno pode pedir a exclusão pelo WhatsApp.
- **Reconhecimento facial:** a foto da turma é enviada ao Google Gemini só no momento do check-in e não é armazenada. Vale apenas para alunos que deram consentimento.
- **Criptografia (Apple):** o app usa só HTTPS padrão. `ITSAppUsesNonExemptEncryption = false` já está configurado.

### Nota para a revisão (Apple / Google)
> O app é público (modalidades, galeria, contato e agendamento pelo WhatsApp). A "Área do CT" é de uso exclusivo da equipe da academia.

Login de demonstração para os revisores: **demo@koringa.co**. A senha está nas variáveis do Netlify (`DEMO_PASSWORD`).
- Ele usa só o banco fictício (branch Neon `demo`, variável `DEMO_DATABASE_URL`) e nunca vê os alunos reais.
- Para recriar os dados fictícios, peça ao Claude para rodar o seed da demo de novo.

---

## Pendências antes da publicação
0. **Versão 1.1.0 (usuários e perfis) aguardando publicação.** O deploy do commit 5426e74 foi pulado porque os créditos do plano gratuito do Netlify acabaram.
   - Quando os créditos renovarem (ou o plano for trocado), refaça o deploy em app.netlify.com → Deploys → *Trigger deploy*.
   - Depois envie o app 1.1.0 pelo Firebase App Distribution (comando acima). O APK já está em `E:\Developer\CT-Koringa-1.1.0.apk`.
   - Não distribua o app 1.1.0 antes do deploy: a Área do CT dele depende do novo `/api/users`.
1. **Contas** Google Play e Apple Developer: ver tabela acima.
3. **Notificações push** (recomendado, ajuda na aprovação da Apple): exigem um projeto Firebase (Google) e uma chave APNs (Apple), que só existem depois das contas criadas.
4. **Prints e ícone 512×512** para a ficha da Play Store: o ícone está em `assets/icon-only.png`.
