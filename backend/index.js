import express from "express";
import axios from "axios";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

const API_BASES = [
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

async function fetchFromMirrors(path) {
    let lastError;
    for (const base of API_BASES) {
        try {
            const response = await axios.get(`${base}/${path}`, { timeout: 8000 });
            return response.data;
        } catch (error) {
            lastError = error;
        }
    }
    throw lastError;
}

async function getRatesForBase(baseCode) {
    const now = Date.now();
    const cached = ratesCache.get(baseCode);
    if (cached && cached.expiresAt > now) {
        return cached.data;
    }

    const data = await fetchFromMirrors(`currencies/${encodeURIComponent(baseCode)}.json`);
    const rates = data?.[baseCode];
    if (!rates || typeof rates !== "object") {
        throw new Error(`Invalid rates payload for ${baseCode}`);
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

        const data = await fetchFromMirrors("currencies.json");
        const currencies = Object.entries(data)
            .map(([code, name]) => ({
                code,
                name: name?.trim() || code.toUpperCase(),
            }))
            .sort((a, b) => a.code.localeCompare(b.code));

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
