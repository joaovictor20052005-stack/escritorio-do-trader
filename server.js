// Servidor do Escritório do Trader — rode com:  node server.js   e abra http://localhost:3000
// Entrega a página e busca, para cada ativo, preço ao vivo, histórico e notícias reais
// (o navegador sozinho é bloqueado por essas fontes).
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const UA = { headers: { 'User-Agent': 'Mozilla/5.0' } };
const gnews = q => `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;

// Ativos da B3 pelo Yahoo Finance (preço com ~15 min de atraso, só com a bolsa aberta)
async function yahooChart(sym, interval, range) {
  const j = (await (await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${sym}?interval=${interval}&range=${range}`, UA)).json()).chart.result[0];
  const c = j.indicators.quote[0].close;
  return { meta: j.meta, rows: (j.timestamp || []).map((t, i) => ({ t: t * 1000, c: c[i] })).filter(x => x.c != null) };
}
function yahooAsset(sym, news) {
  return {
    news,
    async price() { const { meta } = await yahooChart(sym, '1m', '1d'); return { bid: meta.regularMarketPrice, time: meta.regularMarketTime * 1000 }; },
    async history() { return (await yahooChart(sym, '15m', '60d')).rows; },
    async daily() { return (await yahooChart(sym, '1d', '1y')).rows; },
  };
}

// Moedas contra o real: preço ao vivo e diário pela AwesomeAPI, candles de 15 min pelo Yahoo
function fxAsset(pair, yahooSym, news) {
  const key = pair.replace('-', '');
  return {
    news,
    async price() {
      const j = (await (await fetch(`https://economia.awesomeapi.com.br/json/last/${pair}`)).json())[key];
      let time = Number(j.timestamp) * 1000;
      // A AwesomeAPI às vezes manda o horário velho (o euro chegou com o horário de ontem).
      // Nesse caso, confere no Yahoo se o mercado está mesmo andando.
      if (Date.now() - time > 10 * 60e3) {
        try { const { meta } = await yahooChart(yahooSym, '1m', '1d'); time = Math.max(time, meta.regularMarketTime * 1000); } catch (e) {}
      }
      return { bid: parseFloat(j.bid), time };
    },
    async history() { return (await yahooChart(yahooSym, '15m', '60d')).rows; },
    async daily() {
      const j = await (await fetch(`https://economia.awesomeapi.com.br/json/daily/${pair}/360`)).json();
      return j.map(d => ({ t: d.timestamp * 1000, c: parseFloat(d.bid) })).reverse();
    },
  };
}

// ---------- Fontes de cada ativo ----------
const ASSETS = {
  bova: yahooAsset('BOVA11.SA', [gnews('Ibovespa when:1d'), gnews('Ibovespa bolsa B3 ações when:1d')]),
  ivvb: yahooAsset('IVVB11.SA', [gnews('"S&P 500" when:1d'), gnews('Wall Street bolsas americanas Nasdaq when:1d')]),
  usd: fxAsset('USD-BRL', 'BRL=X', [gnews('dólar câmbio when:1d'), gnews('dólar real Copom OR Fed OR fiscal when:1d')]),
  eur: fxAsset('EUR-BRL', 'EURBRL=X', [gnews('euro câmbio real when:1d'), gnews('euro BCE zona do euro when:1d')]),
  eurusd: yahooAsset('EURUSD=X', [gnews('euro dólar EUR/USD when:1d'), gnews('BCE Fed juros euro dólar when:1d')]),
  btc: {
    news: [gnews('bitcoin when:1d'), gnews('criptomoedas bitcoin BTC when:1d')],
    async price() {
      const j = await (await fetch('https://api.binance.com/api/v3/ticker/24hr?symbol=BTCBRL')).json();
      return { bid: parseFloat(j.lastPrice), time: j.closeTime };
    },
    async history() {   // candles de 15 min, ~60 dias (Binance, 1000 por chamada)
      let end = Date.now(), out = [];
      for (let k = 0; k < 6; k++) {
        const rows = await (await fetch(`https://api.binance.com/api/v3/klines?symbol=BTCBRL&interval=15m&limit=1000&endTime=${end}`)).json();
        if (!rows.length) break;
        out = rows.map(r => ({ t: r[0], c: parseFloat(r[4]) })).concat(out);
        end = rows[0][0] - 1;
      }
      return out;
    },
    async daily() {
      const rows = await (await fetch('https://api.binance.com/api/v3/klines?symbol=BTCBRL&interval=1d&limit=365')).json();
      return rows.map(r => ({ t: r[0], c: parseFloat(r[4]) }));
    },
  },
};

// ---------- Cache simples ----------
const cache = {};
async function cached(key, ms, fn) {
  const c = cache[key];
  if (c && Date.now() - c.at < ms) return c.data;
  const data = await fn();
  cache[key] = { at: Date.now(), data };
  return data;
}

// ---------- Notícias (RSS do Google Notícias) ----------
const decode = s => s
  .replace(/<!\[CDATA\[|\]\]>/g, '')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

function parseRss(xml) {
  const items = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const get = tag => { const r = m[1].match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`)); return r ? decode(r[1]) : ''; };
    const full = get('title'), source = get('source');
    const title = source && full.endsWith(' - ' + source) ? full.slice(0, -(source.length + 3)) : full;
    items.push({ title, source, link: get('link'), date: new Date(get('pubDate')).getTime() || Date.now() });
  }
  return items;
}
async function getNews(feeds) {
  const all = [];
  for (const url of feeds) {
    try { all.push(...parseRss(await (await fetch(url, UA)).text())); }
    catch (e) { console.log('Falha no feed:', e.message); }
  }
  const seen = new Set();
  return all
    .filter(n => { const k = n.title.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => b.date - a.date)
    .slice(0, 40);
}

// ---------- HTTP ----------
// Lê a página: dentro do .exe ela vem embutida; rodando com "node server.js" vem da pasta.
function readPage(name) {
  try { const sea = require('node:sea'); if (sea.isSea()) return Buffer.from(sea.getAsset(name)); } catch (e) {}
  return fs.readFileSync(path.join(__dirname, name));
}
function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function handler(req, res) {
  try {
    const m = req.url.match(/^\/api\/(\w+)\/(price|history|daily|news)/);
    if (m) {
      const [, id, what] = m, A = ASSETS[id];
      if (!A) return send(res, 404, { erro: 'ativo desconhecido' });
      if (what === 'price') return send(res, 200, await A.price());
      if (what === 'history') return send(res, 200, await cached(id + 'h', 5 * 60e3, A.history));
      if (what === 'daily') return send(res, 200, await cached(id + 'd', 60 * 60e3, A.daily));
      if (what === 'news') return send(res, 200, await cached(id + 'n', 5 * 60e3, () => getNews(A.news)));
    }
    if (req.url.startsWith('/backup')) {   // versão antiga, com uma sala por ativo
      return send(res, 200, readPage('backup-varias-salas.html'), 'text/html; charset=utf-8');
    }
    if (req.url === '/' || req.url.startsWith('/sala-trader.html')) {
      return send(res, 200, readPage('sala-trader.html'), 'text/html; charset=utf-8');
    }
    send(res, 404, { erro: 'não encontrado' });
  } catch (e) {
    send(res, 502, { erro: e.message });
  }
}

// Liga o servidor na porta pedida (o .exe usa a sua própria porta).
function start(port = PORT) {
  return new Promise((ok, fail) => {
    const srv = http.createServer(handler);
    srv.once('error', fail);
    srv.listen(port, '127.0.0.1', () => { console.log(`Escritório do Trader no ar: http://localhost:${port}`); ok(srv); });
  });
}
module.exports = { start };
if (require.main === module) start();
