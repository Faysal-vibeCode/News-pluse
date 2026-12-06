import { TradeMarketCategory, TradeNewsItem } from '../types/newspulse';

export const TRADE_MARKET_CATEGORIES: TradeMarketCategory[] = [
  'Forex',
  'Commodities',
  'Stocks',
  'Crypto',
  'Central Banks',
];

const TRADE_KEYWORDS_REGEX =
  /\b(forex|fx|eur\/?usd|gbp\/?usd|usd\/?jpy|usd\/?chf|aud\/?usd|usd\/?cad|nzd\/?usd|eur\/?gbp|eur\/?jpy|gbp\/?jpy|dxy|dollar index|greenback|yen|euro|pound|sterling|currency|currencies|xau\/?usd|xag\/?usd|gold|silver|crude|wti|brent|oil futures|commodit(?:y|ies)|copper|natural gas|s&p\s*500|spx|nasdaq|dow jones|djia|nikkei|ftse|dax|equit(?:y|ies)|stock(?:s)?|wall street|futures|options|bond(?:s)?|treasury|yield(?:s)?|btc|bitcoin|eth|ethereum|crypto|solana|xrp|fed|fomc|ecb|boj|boe|rba|snb|central bank|interest rate(?:s)?|rate cut|rate hike|cpi|ppi|nfp|nonfarm|payroll(?:s)?|inflation|gdp|pmi|trade deficit|trade surplus|tariff(?:s)?|bullish|bearish|breakout|pip(?:s)?|trading|trader(?:s)?|market(?:s)?|exchange|liquidity)\b/i;

const NON_TRADE_BLOCK_REGEX =
  /\b(celebrity|bollywood|hollywood|movie|cricket|football|soccer|tennis|nba|nfl|recipe|fashion|horoscope|weather forecast|dating|gossip)\b/i;

export function isTradeMarketHeadline(text: string, category?: string): boolean {
  const combined = `${text || ''} ${category || ''}`.trim();
  if (!combined) return false;
  if (NON_TRADE_BLOCK_REGEX.test(combined)) return false;
  return TRADE_KEYWORDS_REGEX.test(combined);
}

export function normalizeTradeMarketCategory(raw?: string): TradeMarketCategory {
  const val = (raw || '').toLowerCase();
  if (val.includes('forex') || val.includes('fx') || val.includes('currency')) return 'Forex';
  if (
    val.includes('gold') ||
    val.includes('oil') ||
    val.includes('commod') ||
    val.includes('metal') ||
    val.includes('energy')
  ) {
    return 'Commodities';
  }
  if (
    val.includes('stock') ||
    val.includes('equit') ||
    val.includes('index') ||
    val.includes('indices')
  ) {
    return 'Stocks';
  }
  if (val.includes('crypto') || val.includes('btc') || val.includes('bitcoin')) return 'Crypto';
  if (val.includes('bank') || val.includes('rate') || val.includes('fed') || val.includes('macro')) {
    return 'Central Banks';
  }
  return 'Forex';
}

export const DEFAULT_TRADE_NEWS_ITEMS: TradeNewsItem[] = [
  {
    id: 'tn-default-1',
    headline: 'EUR/USD Tests Key Resistance as US Dollar Index (DXY) Softens Ahead of CPI Data',
    market: 'Forex',
    symbol: 'EUR/USD',
    impact: 'High',
    sourceName: 'FX Market Wire',
    publishedAt: 'Live Feed',
    aiDiscovered: false,
  },
  {
    id: 'tn-default-2',
    headline: 'USD/JPY Volatility Spikes as Traders Price Bank of Japan Policy Tightening',
    market: 'Forex',
    symbol: 'USD/JPY',
    impact: 'High',
    sourceName: 'Tokyo FX Desk',
    publishedAt: 'Live Feed',
    aiDiscovered: false,
  },
  {
    id: 'tn-default-3',
    headline: 'Gold (XAU/USD) Holds Near Session Highs Amid Treasury Yield Pullback',
    market: 'Commodities',
    symbol: 'XAU/USD',
    impact: 'High',
    sourceName: 'Bullion & Metals Desk',
    publishedAt: 'Live Feed',
    aiDiscovered: false,
  },
  {
    id: 'tn-default-4',
    headline: 'S&P 500 & NASDAQ Futures Edge Higher Ahead of Federal Reserve Rate Guidance',
    market: 'Stocks',
    symbol: 'SPX / NDX',
    impact: 'Medium',
    sourceName: 'Global Equities Wire',
    publishedAt: 'Live Feed',
    aiDiscovered: false,
  },
  {
    id: 'tn-default-5',
    headline: 'BTC/USD Leads Crypto Trade Volume Higher as Institutional Spot Inflows Expand',
    market: 'Crypto',
    symbol: 'BTC/USD',
    impact: 'Medium',
    sourceName: 'Digital Assets Desk',
    publishedAt: 'Live Feed',
    aiDiscovered: false,
  },
];
