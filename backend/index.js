import express from "express";
import axios from "axios";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

const PRIMARY_BASES = [
    "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1",
    "https://latest.currency-api.pages.dev/v1",
];

const CURRENCIES_TTL_MS = 10 * 60 * 1000;
const RATES_TTL_MS = 5 * 60 * 1000;

let currenciesCache = { data: null, expiresAt: 0 };
const ratesCache = new Map();

function normalizeCode(code) {
    if (typeof code !== "string") return "";
    const cleaned = code.trim().toLowerCase();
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

async function fetchFromPrimaryMirrors(path) {
    let lastError;
    for (const base of PRIMARY_BASES) {
        try {
            const response = await axios.get(`${base}/${path}`, { timeout: 6000 });
            return response.data;
        } catch (error) {
            lastError = error;
        }
    }
    throw lastError;
}

async function fetchCurrenciesWithFallback() {
    // 1. Primary API: @fawazahmed0/currency-api
    try {
        const data = await fetchFromPrimaryMirrors("currencies.json");
        return Object.entries(data)
            .map(([code, name]) => ({
                code,
                name: name?.trim() || getCurrencyDisplayName(code),
            }))
            .sort((a, b) => a.code.localeCompare(b.code));
    } catch (primaryError) {
        console.warn("Primary currencies API failed, trying fallback API:", primaryError.message);
    }

    // 2. Secondary API (only if primary fails): open.er-api.com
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
    } catch (secondaryError) {
        console.warn("Secondary currencies API failed, trying Frankfurter:", secondaryError.message);
    }

    // 3. Tertiary API (only if primary and secondary fail): frankfurter.dev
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

async function getRatesForBase(baseCode) {
    const now = Date.now();
    const cached = ratesCache.get(baseCode);
    if (cached && cached.expiresAt > now) {
        return cached.data;
    }

    let rates = null;

    // 1. Primary API: @fawazahmed0/currency-api
    try {
        const data = await fetchFromPrimaryMirrors(
            `currencies/${encodeURIComponent(baseCode)}.json`
        );
        if (data?.[baseCode] && typeof data[baseCode] === "object") {
            rates = data[baseCode];
        }
    } catch (primaryError) {
        console.warn(`Primary rates API failed for ${baseCode}, trying fallback:`, primaryError.message);
    }

    // 2. Secondary API (only if primary fails): open.er-api.com
    if (!rates) {
        try {
            const response = await axios.get(
                `https://open.er-api.com/v6/latest/${encodeURIComponent(baseCode.toUpperCase())}`,
                { timeout: 6000 }
            );
            const rawRates = response.data?.rates;
            if (response.data?.result === "success" && rawRates && typeof rawRates === "object") {
                rates = Object.fromEntries(
                    Object.entries(rawRates).map(([k, v]) => [k.toLowerCase(), v])
                );
            }
        } catch (secondaryError) {
            console.warn(`Secondary rates API failed for ${baseCode}, trying Frankfurter:`, secondaryError.message);
        }
    }

    // 3. Tertiary API (only if primary and secondary fail): frankfurter.dev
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

    if (!rates || typeof rates !== "object") {
        throw new Error(`Unable to load exchange rates for ${baseCode}`);
    }

    ratesCache.set(baseCode, { data: rates, expiresAt: now + RATES_TTL_MS });
    return rates;
}

app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
});

app.get("/api/currencies", async (req, res) => {
    try {
        const now = Date.now();
        if (currenciesCache.data && currenciesCache.expiresAt > now) {
            return res.json(currenciesCache.data);
        }

        const currencies = await fetchCurrenciesWithFallback();
        currenciesCache = { data: currencies, expiresAt: now + CURRENCIES_TTL_MS };
        res.json(currencies);
    } catch (error) {
        console.error("Failed to fetch currencies:", error.message);
        res.status(500).json({ error: "Failed to fetch currencies" });
    }
});

app.get("/api/rates/:base", async (req, res) => {
    const base = normalizeCode(req.params.base);
    if (!base) {
        return res.status(400).json({ error: "Invalid base currency code" });
    }

    try {
        const rates = await getRatesForBase(base);
        res.json({ base, rates });
    } catch (error) {
        console.error(`Failed to fetch rates for ${base}:`, error.message);
        res.status(500).json({ error: "Failed to fetch exchange rates" });
    }
});

async function handleConvert(req, res) {
    const source = req.method === "GET" ? req.query : req.body;
    const from = normalizeCode(source?.from);
    const to = normalizeCode(source?.to);
    const rawAmount = source?.amount;

    if (!from || !to || rawAmount === undefined || rawAmount === null || rawAmount === "") {
        return res.status(400).json({
            error: "Missing required fields (from, to, amount)",
        });
    }

    const parsedAmount = Number(rawAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
        return res.status(400).json({
            error: "Amount must be a valid non-negative number",
        });
    }

    try {
        if (from === to) {
            return res.json({
                from,
                to,
                amount: parsedAmount,
                rate: 1,
                result: parsedAmount,
            });
        }

        const rates = await getRatesForBase(from);
        const rate = rates?.[to];

        if (typeof rate !== "number") {
            return res.status(400).json({
                error: "Invalid currency code",
            });
        }

        const result = parsedAmount * rate;

        res.json({
            from,
            to,
            amount: parsedAmount,
            rate,
            result,
        });
    } catch (error) {
        console.error("Conversion failed:", error.message);
        res.status(500).json({ error: "Conversion failed" });
    }
}

app.post("/api/convert", handleConvert);
app.get("/api/convert", handleConvert);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
