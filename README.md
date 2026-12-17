# 🏢 Escritório do Trader

Um escritório 2D em pixel art onde **6 agentes** acompanham o mercado em tempo real: cada um cuida de um ativo, lê notícias de verdade, analisa o gráfico e compra ou vende **com dinheiro simulado**.

![Escritório do Trader](docs/escritorio.png)

🎥 **Vídeo mostrando todas as funções:** https://youtu.be/ss2RXXibaLE

> ⚠️ **Projeto educacional.** Todo o dinheiro dos agentes é simulado. O programa **não se conecta a nenhuma corretora** e **não faz operações reais**. Nada aqui é recomendação de investimento.

---

## 📥 Baixar e usar (Windows)

1. Vá em **[Releases](../../releases/latest)** e baixe o `EscritorioDoTrader.exe`.
2. Abra o arquivo. Como o programa não tem assinatura digital paga, o Windows mostra *"O Windows protegeu o computador"*. Clique em **Mais informações** e depois em **Executar assim mesmo**.
3. Escolha uma opção na pergunta *"Deseja instalar o Escritório do Trader neste computador?"*:
   - **Sim**: instala e cria um atalho na Área de Trabalho e no Menu Iniciar;
   - **Não**: só abre agora, sem instalar;
   - **Cancelar**: sai sem fazer nada.

Detalhes da instalação:
- **Não precisa de senha de administrador.** Ele instala só para o seu usuário do Windows.
- **Não precisa instalar mais nada.** Só precisa de internet.
- **Para atualizar**, abra o `.exe` de uma versão nova e escolha **Sim**. As carteiras salvas são mantidas.
- **Para desinstalar**, vá em *Configurações → Aplicativos → Escritório do Trader → Desinstalar*.

---

## ✨ O que ele faz

### Os agentes
| Agente | Ativo | Fonte do preço |
|---|---|---|
| 💵 Dólar | USD/BRL | AwesomeAPI + Yahoo Finance |
| 💶 Euro | EUR/BRL | AwesomeAPI + Yahoo Finance |
| 🔶 Bitcoin | BTC/BRL | Binance |
| 📊 BOVA11 | ETF do Ibovespa | Yahoo Finance (B3, ~15 min de atraso) |
| 🗽 IVVB11 | ETF do S&P 500 em reais | Yahoo Finance (B3, ~15 min de atraso) |
| 💱 EUR/USD | euro contra o dólar | Yahoo Finance |

### O escritório
- **Sala única** com uma mesa para cada agente. O monitor de cada mesa mostra o gráfico do ativo daquele agente.
- **Rotina dos agentes:** eles andam até a TV de notícias, voltam para a mesa, analisam e dizem o que decidiram em balões de fala.
- **💤 Quarto:** quando o mercado daquele ativo fecha, o agente vai dormir. O Bitcoin funciona 24 h e não dorme.
- **☕ Café:** quando você desliga um agente, ele vai tomar café. Se ele ainda tiver uma compra aberta, continua na mesa só para vender no lucro ou no stop.
- **Placar** com o resultado de cada agente: 😀 ganhando, 😟 perdendo. Ele pode ficar em cima ou embaixo da sala.

### A "cabeça" de investidor de cada agente
- **Análise técnica:** média móvel curta e longa (10/40), RSI(14) e tendência do gráfico diário.
- **Notícias reais** (Google Notícias), com uma pontuação simples de "notícia boa ou ruim" para cada ativo.
- **Controle de risco:**
  - não usa todo o dinheiro: no máximo 60% no total e um limite por ativo;
  - compra em 2 partes;
  - vende metade quando o lucro é bom e tudo quando é ótimo;
  - corta perdas pequenas e tem paciência em quedas grandes;
  - tem um stop de segurança e para tudo se o dia passar de −2%.
- Pausa depois de **2 perdas seguidas**, e um limite para moedas estrangeiras somadas.

### Três carteiras separadas
| Carteira | Preço | Dinheiro | Quem opera |
|---|---|---|---|
| 🟢 Ao vivo | real | simulado (R$ 10.000) | o agente |
| 🧪 Simulado | inventado e acelerado | simulado | o agente |
| 💰 Carteira real | real | o que **você** anotar | **você**, na sua corretora |

Na **carteira real**, os agentes **só avisam** ("as regras comprariam 1 cota de BOVA11"). Se quiser, você faz a operação no app da sua corretora e anota no escritório, que calcula o seu resultado. O EUR/USD fica de fora dos avisos, porque operar forex como pessoa física não é regulado no Brasil.

### Outras funções
- **Teste no histórico (backtest):** roda as regras do agente sobre os últimos ~60 dias de gráfico real, sem "olhar o futuro", e compara com só comprar e segurar.
- **Diário** com tudo o que os agentes fizeram e por quê.
- **Tudo fica salvo** no navegador: carteiras, compras, agentes ligados/desligados e diário.
- **Mercado parado:** o escritório mostra a hora do último preço e o selo "🌙 mercado parado".

---

## 🚫 O que ele **não** faz
- **Não** opera dinheiro de verdade nem se conecta a corretoras, bancos ou carteiras de cripto.
- **Não** pede nem guarda senhas, chaves de acesso ou dados pessoais.
- **Não** garante lucro. Nos testes com o histórico, as regras **perderam dinheiro na maioria dos ativos** depois dos custos.
- **Não** é recomendação de investimento, e as notícias são classificadas por palavras-chave simples, não por uma IA.
- **Não** usa preços em tempo real de corretora: a B3 chega com ~15 min de atraso pelas fontes gratuitas.
- Os agentes **só compram para vender mais caro**. Eles não ganham com a queda (não vendem a descoberto).

---

## 🛠️ Ferramentas e linguagens

| | |
|---|---|
| **Linguagens** | JavaScript, HTML e CSS (programa), PowerShell (ícone do .exe e instalação) |
| **Desenho** | Canvas 2D do navegador: todo o pixel art é desenhado por código, sem imagens prontas |
| **Servidor** | Node.js (sem bibliotecas externas), que busca preços e notícias |
| **Executável** | Single Executable Applications do Node.js + [postject](https://github.com/nodejs/postject) |
| **Dados** | Yahoo Finance, AwesomeAPI, Binance (API pública) e Google Notícias (RSS) |
| **Feito com** | [Claude Code](https://claude.com/claude-code), assistente de programação com IA da Anthropic |

---

## 💻 Rodar pelo código

Precisa do [Node.js](https://nodejs.org) (versão 24 ou mais nova).

```bash
node server.js
```

Depois abra **http://localhost:3000** no navegador.

### Montar o .exe (Windows)
```bash
npm install
npm run build:exe
```
O arquivo sai em `dist/EscritorioDoTrader.exe`.

### Arquivos
| Arquivo | O que é |
|---|---|
| `sala-trader.html` | O escritório inteiro: desenho, agentes, regras, carteiras, painéis e backtest |
| `server.js` | Servidor local que busca preços, histórico e notícias (o navegador sozinho é bloqueado por essas fontes) |
| `launcher.js` | Iniciador do .exe: instala, abre a janela e desliga tudo ao fechar |
| `build-exe.js` | Monta o .exe |
| `icone.js` | Desenha o ícone em pixel art |
| `set-icon.ps1` | Coloca o ícone no .exe usando funções do próprio Windows |

---

## 📄 Licença e avisos
- Código sob a licença [MIT](LICENSE).
- Os dados de mercado e as notícias pertencem às suas fontes e são usados aqui só para estudo. Não use este projeto como serviço comercial.
- Investimentos envolvem risco. Procure um profissional certificado antes de investir dinheiro de verdade.
