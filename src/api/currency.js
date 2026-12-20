import axios from "axios";

export const DEFAULT_FROM = "usd";
export const DEFAULT_TO = "inr";
export const DEFAULT_AMOUNT = 1;

const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";
const PUBLIC_MIRRORS = [
  "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1",
  "https://latest.currency-api.pages.dev/v1",
];

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 8000,
});

const publicRatesCache = new Map();
let publicCurrenciesCache = null;

export function normalizeCurrencyCode(code, fallback = "") {
  if (typeof code !== "string") return fallback;
  const cleaned = code.trim().toLowerCase();
  if (!cleaned) return fallback;
  return cleaned === "ind" ? "inr" : cleaned;
}

async function fetchPublicJson(path) {
  let lastError;
  for (const base of PUBLIC_MIRRORS) {
    try {
      const response = await axios.get(`${base}/${path}`, { timeout: 8000 });
      return response.data;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

async function tryBackend(requestFn) {
  try {
    return await requestFn(api);
  } catch (error) {
    // If backend returned a 4xx validation error, propagate it rather than masking it.
    if (error.response && error.response.status >= 400 && error.response.status < 500) {
      throw error;
    }
    return null;
  }
}

export async function getCurrencies() {
  const backendRes = await tryBackend((client) => client.get("/currencies"));
  if (backendRes?.data && Array.isArray(backendRes.data) && backendRes.data.length > 0) {
    return backendRes.data;
  }

  if (publicCurrenciesCache) {
    return publicCurrenciesCache;
  }

  const data = await fetchPublicJson("currencies.json");
  const currencies = Object.entries(data)
    .map(([code, name]) => ({
      code,
      name: name?.trim() || code.toUpperCase(),
    }))
    .sort((a, b) => a.code.localeCompare(b.code));

  publicCurrenciesCache = currencies;
  return currencies;
}

export async function convertCurrencyAmount({ from, to, amount }) {
  const normalizedFrom = normalizeCurrencyCode(from, DEFAULT_FROM);
  const normalizedTo = normalizeCurrencyCode(to, DEFAULT_TO);
  const parsedAmount = Number(amount);

  if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
    throw new Error("Please enter a valid non-negative amount.");
  }

  const backendRes = await tryBackend((client) =>
    client.post("/convert", {
      from: normalizedFrom,
      to: normalizedTo,
      amount: parsedAmount,
    })
  );

  if (backendRes?.data && typeof backendRes.data.result === "number") {
    return backendRes.data;
  }

  if (normalizedFrom === normalizedTo) {
    return {
      from: normalizedFrom,
      to: normalizedTo,
      amount: parsedAmount,
      rate: 1,
      result: parsedAmount,
    };
  }

  let rates = publicRatesCache.get(normalizedFrom);
  if (!rates) {
    const data = await fetchPublicJson(
      `currencies/${encodeURIComponent(normalizedFrom)}.json`
    );
    rates = data?.[normalizedFrom];
    if (rates) {
      publicRatesCache.set(normalizedFrom, rates);
    }
  }

  const rate = rates?.[normalizedTo];
  if (typeof rate !== "number") {
    throw new Error(`Unsupported currency pair: ${normalizedFrom.toUpperCase()} to ${normalizedTo.toUpperCase()}`);
  }

  return {
    from: normalizedFrom,
    to: normalizedTo,
    amount: parsedAmount,
    rate,
    result: parsedAmount * rate,
  };
}

export default api;
