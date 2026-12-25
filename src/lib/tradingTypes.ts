export type Timeframe = '1m' | '5m' | '15m' | '1H' | '4H' | '1D';

export type TradingSymbol = 'GC=F' | 'BTC-USD' | 'EURUSD=X' | 'NQ=F';

export interface CandlePoint {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface VolumeProfileBucket {
  priceLow: number;
  priceHigh: number;
  priceMid: number;
  volume: number;
  buyVolume: number;
  sellVolume: number;
  pctOfMax: number;
}

export interface MarketCandlesResponse {
  symbol: TradingSymbol;
  timeframe: Timeframe;
  currency: string;
  exchangeName: string;
  regularMarketPrice: number | null;
  changePct: number;
  candles: CandlePoint[];
  fetchedAt: string;
}

export interface DemoOrderRecord {
  id: string;
  symbol: TradingSymbol;
  side: 'BUY' | 'SELL';
  type: 'MARKET' | 'LIMIT';
  volumeLots: number;
  price: number;
  stopLoss?: number;
  takeProfit?: number;
  createdAt: string;
}
