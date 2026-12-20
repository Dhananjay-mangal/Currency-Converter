import axios from "axios";

export const DEFAULT_FROM = "usd";
export const DEFAULT_TO = "inr";
export const DEFAULT_AMOUNT = 1;

const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";
const PRIMARY_MIRRORS = [
  "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1",
  "https://latest.currency-api.pages.dev/v1",
];

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 6000,
});

const publicRatesCache = new Map();
let publicCurrenciesCache = null;

export function normalizeCurrencyCode(code, fallback = "") {
  if (typeof code !== "string") return fallback;
  const cleaned = code.trim().toLowerCase();
  if (!cleaned) return fallback;
  return cleaned === "ind" ? "inr" : cleaned;
}

function getCurrencyDisplayName(code) {
  try {
    const displayNames = new Intl.DisplayNames(["en"], { type: "currency" });
    return displayNames.of(code.toUpperCase()) || code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

async function fetchPrimaryPublicJson(path) {
  let lastError;
  for (const base of PRIMARY_MIRRORS) {
    try {
      const response = await axios.get(`${base}/${path}`, { timeout: 6000 });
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
    // Only propagate explicit validation errors returned by our backend JSON.
    if (
      error.response?.status === 400 &&
      typeof error.response?.data?.error === "string"
    ) {
      throw error;
    }
    return null;
  }
}

async function fetchCurrenciesDirect() {
  // 1. Current API: @fawazahmed0/currency-api
  try {
    const data = await fetchPrimaryPublicJson("currencies.json");
    return Object.entries(data)
      .map(([code, name]) => ({
        code,
        name: name?.trim() || getCurrencyDisplayName(code),
      }))
      .sort((a, b) => a.code.localeCompare(b.code));
  } catch {
    // Current API failed; fall through to backup API.
  }

  // 2. Backup API (only if current API fails): open.er-api.com
  try {
    const response = await axios.get("https://open.er-api.com/v6/latest/USD", {
      timeout: 6000,
    });
    const rates = response.data?.rates;
    if (rates && typeof rates === "object") {
      return Object.keys(rates)
        .map((upperCode) => {
          const code = upperCode.toLowerCase();
          return { code, name: getCurrencyDisplayName(code) };
        })
        .sort((a, b) => a.code.localeCompare(b.code));
    }
  } catch {
    // Backup API failed; fall through to Frankfurter API.
  }

  // 3. Secondary backup API: frankfurter.dev
  const ffRes = await axios.get("https://api.frankfurter.dev/v1/currencies", {
    timeout: 6000,
  });
  return Object.entries(ffRes.data)
    .map(([upperCode, name]) => ({
      code: upperCode.toLowerCase(),
      name: name?.trim() || upperCode,
    }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

async function fetchRatesDirect(baseCode) {
  const cached = publicRatesCache.get(baseCode);
  if (cached) return cached;

  let rates = null;

  // 1. Current API: @fawazahmed0/currency-api
  try {
    const data = await fetchPrimaryPublicJson(
      `currencies/${encodeURIComponent(baseCode)}.json`
    );
    if (data?.[baseCode] && typeof data[baseCode] === "object") {
      rates = data[baseCode];
    }
  } catch {
    // Current API failed; fall through to backup API.
  }

  // 2. Backup API (only if current API fails): open.er-api.com
  if (!rates) {
    try {
      const response = await axios.get(
        `https://open.er-api.com/v6/latest/${encodeURIComponent(baseCode.toUpperCase())}`,
        { timeout: 6000 }
      );
      const rawRates = response.data?.rates;
      if (
        response.data?.result === "success" &&
        rawRates &&
        typeof rawRates === "object"
      ) {
        rates = Object.fromEntries(
          Object.entries(rawRates).map(([k, v]) => [k.toLowerCase(), v])
        );
      }
    } catch {
      // Backup API failed; fall through to Frankfurter API.
    }
  }

  // 3. Secondary backup API: frankfurter.dev
  if (!rates) {
    const response = await axios.get(
      `https://api.frankfurter.dev/v1/latest?base=${encodeURIComponent(baseCode.toUpperCase())}`,
      { timeout: 6000 }
    );
    const rawRates = response.data?.rates;
    if (rawRates && typeof rawRates === "object") {
      rates = Object.fromEntries(
        Object.entries(rawRates).map(([k, v]) => [k.toLowerCase(), v])
      );
      rates[baseCode] = 1;
    }
  }

  if (rates) {
    publicRatesCache.set(baseCode, rates);
  }
  return rates;
}

export async function getCurrencies() {
  const backendRes = await tryBackend((client) => client.get("/currencies"));
  if (
    backendRes?.data &&
    Array.isArray(backendRes.data) &&
    backendRes.data.length > 0
  ) {
    return backendRes.data;
  }

  if (publicCurrenciesCache) {
    return publicCurrenciesCache;
  }

  const currencies = await fetchCurrenciesDirect();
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

  const rates = await fetchRatesDirect(normalizedFrom);
  const rate = rates?.[normalizedTo];
  if (typeof rate !== "number") {
    throw new Error(
      `Unsupported currency pair: ${normalizedFrom.toUpperCase()} to ${normalizedTo.toUpperCase()}`
    );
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
