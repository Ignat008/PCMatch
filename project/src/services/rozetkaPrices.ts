export type RozetkaPrice = {
  value: number;
  updatedAt: string;
  source?: string;
  count?: number;
};

export type RozetkaPriceResult = {
  prices: Record<string, RozetkaPrice>;
  status: 'live' | 'fallback';
  message: string;
};

export type RozetkaCatalogItem = {
  kind: 'cpu' | 'gpu' | 'motherboard';
  id: string;
  name: string;
  shortName: string;
};

const CACHE_KEY = 'pcmatch-rozetka-prices-v1';
const CATEGORY_URLS: Record<RozetkaCatalogItem['kind'], string> = {
  cpu: '/rozetka/processors/c80083/',
  gpu: '/rozetka/videocards/c80087/',
  motherboard: '/rozetka/motherboards/c80082/',
};

const normalize = (value: string): string =>
  value.toLowerCase()
    .replace(/nvidia|geforce|amd|radeon|intel|core|процесор|материнська плата|відеокарта/gi, '')
    .replace(/[^a-zа-яіїє0-9]/gi, '')
    .trim();

const readCache = (): Record<string, RozetkaPrice> => {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, RozetkaPrice>;
    return Object.fromEntries(Object.entries(parsed).filter(([key, price]) => {
      if (!Number.isFinite(price.value) || price.value <= 0) return false;
      if (price.source && price.source !== 'Prom.ua') return false;
      if (key.startsWith('cpu:')) return price.value >= 500 && price.value <= 150000;
      if (key.startsWith('gpu:')) return price.value >= 5000 && price.value <= 300000;
      if (key.startsWith('motherboard:')) return price.value >= 1000 && price.value <= 50000;
      return false;
    }));
  } catch {
    return {};
  }
};

const writeCache = (prices: Record<string, RozetkaPrice>): void => {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(prices));
  } catch {
    // The catalog can still use fallback prices if browser storage is unavailable.
  }
};

const extractPrice = (text: string): number | null => {
  const matches = [...text.matchAll(/([\d\u00a0\u202f][\d\u00a0\u202f ]*)₴/g)];
  if (matches.length === 0) return null;
  const values = matches
    .map((match) => Number(match[1].replace(/[\u00a0\u202f ]/g, '')))
    .filter((value) => Number.isFinite(value) && value > 0);
  if (values.length === 0) return null;
  return Math.min(...values);
};

export const getCachedRozetkaPrices = (): Record<string, RozetkaPrice> => readCache();

export const fetchRozetkaModelPrice = async (
  kind: RozetkaCatalogItem['kind'],
  item: RozetkaCatalogItem,
): Promise<RozetkaPriceResult> => {
  const cached = readCache();
  const key = `${kind}:${item.id}`;
  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);
    const response = await fetch(`/rozetka/search/?text=${encodeURIComponent(item.shortName)}`, {
      signal: controller.signal,
    });
    window.clearTimeout(timeoutId);
    if (!response.ok) throw new Error(`Rozetka status ${response.status}`);
    const html = await response.text();
    const fragment = new DOMParser().parseFromString(html, 'text/html');
    const needle = normalize(item.shortName);
    const prices: number[] = [];

    fragment.querySelectorAll('a[href*="/p"]').forEach((link) => {
      const title = `${link.getAttribute('title') ?? ''} ${link.textContent ?? ''}`.trim();
      if (!normalize(title).includes(needle)) return;
      let parent = link.parentElement;
      let cardText = '';
      for (let index = 0; index < 6 && parent; index += 1, parent = parent.parentElement) {
        cardText = parent.textContent ?? '';
        if (cardText.includes('₴')) break;
      }
      const price = extractPrice(cardText);
      if (price) prices.push(price);
    });

    const uniquePrices = [...new Set(prices)].slice(0, 8);
    if (uniquePrices.length === 0) {
      return {
        prices: cached,
        status: 'fallback',
        message: 'Ціна недоступна: точну модель у Rozetka не знайдено. Показано останню збережену ціну.',
      };
    }
    const average = Math.round(uniquePrices.reduce((sum, price) => sum + price, 0) / uniquePrices.length);
    const nextPrices = {
      ...cached,
      [key]: {
        value: average,
        updatedAt: new Date().toISOString(),
        source: 'Rozetka',
        count: uniquePrices.length,
      },
    };
    writeCache(nextPrices);
    return {
      prices: nextPrices,
      status: 'live',
      message: `Середня ціна Rozetka за ${uniquePrices.length} пропозицій`,
    };
  } catch {
    return {
      prices: cached,
      status: 'fallback',
      message: 'Ціна недоступна: запит до Rozetka не вдався. Показано останню збережену ціну.',
    };
  }
};

export const fetchRozetkaPrices = async (items: RozetkaCatalogItem[]): Promise<RozetkaPriceResult> => {
  const cached = readCache();
  const nextPrices: Record<string, RozetkaPrice> = { ...cached };
  let found = 0;

  try {
    await Promise.all((['cpu', 'gpu', 'motherboard'] as const).map(async (kind) => {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(CATEGORY_URLS[kind], { signal: controller.signal });
        if (!response.ok) throw new Error(`Rozetka status ${response.status}`);
        const html = await response.text();
        const documentFragment = new DOMParser().parseFromString(html, 'text/html');
        const kindItems = items.filter((item) => item.kind === kind);

        documentFragment.querySelectorAll('a[href*="/p"]').forEach((link) => {
          const title = `${link.getAttribute('title') ?? ''} ${link.textContent ?? ''}`.trim();
          const normalizedTitle = normalize(title);
          if (!normalizedTitle) return;
          const item = kindItems.find((candidate) => {
            const shortName = normalize(candidate.shortName);
            const fullName = normalize(candidate.name);
            return normalizedTitle.includes(shortName) || normalizedTitle.includes(fullName) ||
              (shortName.length > 3 && shortName.includes(normalizedTitle));
          });
          if (!item) return;
          const key = `${kind}:${item.id}`;
          if (nextPrices[key]) return;
          const price = extractPrice(link.parentElement?.textContent ?? title);
          if (!price) return;
          nextPrices[key] = { value: price, updatedAt: new Date().toISOString() };
          found += 1;
        });
      } finally {
        window.clearTimeout(timeoutId);
      }
    }));
  } catch {
    if (found === 0) {
      return {
        prices: cached,
        status: 'fallback',
        message: 'Ціна недоступна: не вдалося оновити Rozetka. Показано останню збережену ціну.',
      };
    }
  }

  writeCache(nextPrices);
  if (found === 0) {
    return {
      prices: cached,
      status: 'fallback',
      message: 'Ціна недоступна: оновлення Rozetka не вдалося. Показано останню збережену ціну.',
    };
  }
  return {
    prices: nextPrices,
    status: 'live',
    message: 'Ціни оновлено з Rozetka',
  };
};
