// Public historical sample. Prices use integer units of 0.0001 yuan; fees and cash use cents.
export const entry = {
  symbol: '603324',
  buyDate: '2026-11-25',
  sellDate: '2026-11-27',
  open: 282600,
  fill: 282741,
  sellOpen: 345000,
  sellFill: 344828,
  floorCents: 2787,
  capCents: 2963,
  shares: 100,
} as const;

const buyAmount = Math.round(entry.fill * entry.shares / 100);
const sellAmount = Math.round(entry.sellFill * entry.shares / 100);
const buyFee = Math.round(buyAmount / 1000);
const sellFee = Math.round(sellAmount / 1000);
const paid = buyAmount + buyFee;
const received = sellAmount - sellFee;

export const realized = {
  buyFee, sellFee, paid, received,
  gross: sellAmount - buyAmount,
  fees: buyFee + sellFee,
  net: received - paid,
  returnPct: (received - paid) * 100 / paid,
};

export function testBuyCap(capCents: number) {
  if (!Number.isInteger(capCents) || capCents < entry.floorCents) {
    throw new RangeError('买价上限应以分计，且不得低于保护价');
  }
  const room = capCents * 100 - entry.fill;
  const entered = entry.open >= entry.floorCents * 100 && room >= 0;
  const net = entered ? realized.net : 0;
  return { entered, room, net, delta: net - realized.net };
}
