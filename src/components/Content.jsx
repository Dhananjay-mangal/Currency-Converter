import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  convertCurrencyAmount,
  DEFAULT_AMOUNT,
  DEFAULT_FROM,
  DEFAULT_TO,
  normalizeCurrencyCode,
} from "../api/currency";

const FALLBACK_CURRENCIES = [
  { code: "usd", name: "US Dollar" },
  { code: "inr", name: "Indian Rupee" },
  { code: "eur", name: "Euro" },
  { code: "gbp", name: "British Pound" },
  { code: "aed", name: "UAE Dirham" },
];

const QUICK_PAIR_LINKS = [
  { from: "usd", to: "inr", label: "USD → INR (Default)" },
  { from: "eur", to: "inr", label: "EUR → INR" },
  { from: "gbp", to: "inr", label: "GBP → INR" },
  { from: "aed", to: "inr", label: "AED → INR" },
  { from: "inr", to: "usd", label: "INR → USD" },
];

const Content = ({ currencies = [], currenciesError = "" }) => {
  const [searchParams, setSearchParams] = useSearchParams();

  const initialFrom = normalizeCurrencyCode(
    searchParams.get("from"),
    DEFAULT_FROM
  );
  const initialTo = normalizeCurrencyCode(searchParams.get("to"), DEFAULT_TO);
  const initialAmount = searchParams.get("amount") || String(DEFAULT_AMOUNT);

  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [amount, setAmount] = useState(initialAmount);
  const [conversion, setConversion] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Sync state when navigating via links (Home, Logo, Quick Links, Search)
  useEffect(() => {
    const paramFrom = searchParams.get("from");
    const paramTo = searchParams.get("to");
    const paramAmount = searchParams.get("amount");

    const nextFrom = normalizeCurrencyCode(paramFrom, DEFAULT_FROM);
    const nextTo = normalizeCurrencyCode(paramTo, DEFAULT_TO);
    const nextAmount =
      paramAmount !== null && paramAmount !== ""
        ? paramAmount
        : String(DEFAULT_AMOUNT);

    setFrom(nextFrom);
    setTo(nextTo);
    setAmount(nextAmount);
  }, [searchParams]);

  const availableCurrencies = useMemo(() => {
    const baseList = currencies.length > 0 ? currencies : FALLBACK_CURRENCIES;
    const codes = new Set(baseList.map((c) => c.code));
    const extras = [];
    if (!codes.has(from)) {
      extras.push({ code: from, name: from.toUpperCase() });
    }
    if (!codes.has(to) && to !== from) {
      extras.push({ code: to, name: to.toUpperCase() });
    }
    return extras.length > 0 ? [...extras, ...baseList] : baseList;
  }, [currencies, from, to]);

  const runConversion = useCallback(async (fromCode, toCode, rawAmount) => {
    if (rawAmount === "" || rawAmount === null || rawAmount === undefined) {
      setConversion(null);
      setError("");
      return;
    }

    const parsed = Number(rawAmount);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setConversion(null);
      setError("Please enter a valid non-negative amount.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const data = await convertCurrencyAmount({
        from: fromCode,
        to: toCode,
        amount: parsed,
      });
      setConversion(data);
    } catch (err) {
      setConversion(null);
      setError(
        err?.response?.data?.error ||
          err?.message ||
          "Conversion failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Auto-convert whenever from, to, or amount changes (debounced for typing)
  useEffect(() => {
    const timer = setTimeout(() => {
      runConversion(from, to, amount);
    }, 200);
    return () => clearTimeout(timer);
  }, [from, to, amount, runConversion]);

  const handleSubmit = (e) => {
    e.preventDefault();
    runConversion(from, to, amount);
  };

  const swapCurrencies = () => {
    const nextFrom = to;
    const nextTo = from;
    setFrom(nextFrom);
    setTo(nextTo);
    setSearchParams({ from: nextFrom, to: nextTo, amount: String(amount || DEFAULT_AMOUNT) });
  };

  const handleFromChange = (e) => {
    const nextFrom = e.target.value;
    setFrom(nextFrom);
    setSearchParams({ from: nextFrom, to, amount: String(amount || DEFAULT_AMOUNT) });
  };

  const handleToChange = (e) => {
    const nextTo = e.target.value;
    setTo(nextTo);
    setSearchParams({ from, to: nextTo, amount: String(amount || DEFAULT_AMOUNT) });
  };

  return (
    <section className="border-4 border-white rounded-xl p-4 mx-auto w-[92%] max-w-[440px] max-h-full bg-white shadow-[0_4px_12px_rgba(0,0,200,0.25)]">
      <h1 className="text-xl font-bold mb-2.5 text-center text-gray-800">
        Currency Converter
      </h1>

      <form onSubmit={handleSubmit} className="flex flex-col items-center gap-2">
        <div className="w-[92%]">
          <label htmlFor="amount-input" className="block text-xs font-semibold text-gray-600 mb-0.5">
            Amount
          </label>
          <input
            id="amount-input"
            type="number"
            min="0"
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Enter amount"
            className="border border-gray-400 px-2.5 py-1.5 text-sm rounded-lg w-full focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
        </div>

        <div className="w-[92%]">
          <label htmlFor="from-select" className="block text-xs font-semibold text-gray-600 mb-0.5">
            From
          </label>
          <select
            id="from-select"
            value={from}
            onChange={handleFromChange}
            className="border border-gray-400 px-2.5 py-1.5 text-sm rounded-lg w-full bg-white focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            {availableCurrencies.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code.toUpperCase()} - {c.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={swapCurrencies}
          aria-label="Swap currencies"
          className="hexagon text-xs w-[78px] h-[30px] bg-blue-500 text-white font-semibold shadow-md hover:bg-blue-600 transition my-0.5"
        >
          Swap
        </button>

        <div className="w-[92%]">
          <label htmlFor="to-select" className="block text-xs font-semibold text-gray-600 mb-0.5">
            To
          </label>
          <select
            id="to-select"
            value={to}
            onChange={handleToChange}
            className="border border-gray-400 px-2.5 py-1.5 text-sm rounded-lg w-full bg-white focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            {availableCurrencies.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code.toUpperCase()} - {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex justify-center mt-1">
          <button
            type="submit"
            disabled={loading}
            className="font-bold text-sm bg-blue-500 text-white px-5 py-1.5 rounded-lg hover:bg-blue-600 disabled:opacity-60 transition"
          >
            {loading ? "Converting..." : "Convert"}
          </button>
        </div>
      </form>

      {(error || currenciesError) && (
        <p className="text-center text-xs text-red-600 font-medium mt-2.5">
          {error || currenciesError}
        </p>
      )}

      {conversion !== null && !error && (
        <div className="text-center mt-2.5 p-2 rounded-lg bg-blue-50 border border-blue-100">
          <p className="text-sm font-semibold text-gray-800">
            Result: {conversion.amount} {conversion.from.toUpperCase()} ={" "}
            <span className="text-blue-600 font-bold">
              {conversion.result.toFixed(2)} {conversion.to.toUpperCase()}
            </span>
          </p>
          <p className="text-xs text-gray-500 mt-0.5">
            1 {conversion.from.toUpperCase()} = {conversion.rate.toFixed(4)}{" "}
            {conversion.to.toUpperCase()}
          </p>
        </div>
      )}

      <div className="mt-3 pt-2.5 border-t border-gray-200">
        <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide text-center mb-1.5">
          Quick Links
        </p>
        <div className="flex flex-wrap justify-center gap-1.5">
          {QUICK_PAIR_LINKS.map((pair) => {
            const active = from === pair.from && to === pair.to;
            return (
              <Link
                key={`${pair.from}-${pair.to}`}
                to={`/?from=${pair.from}&to=${pair.to}`}
                className={`text-xs px-2.5 py-0.5 rounded-full border transition ${
                  active
                    ? "bg-blue-500 text-white border-blue-500 font-semibold"
                    : "bg-gray-50 text-blue-600 border-blue-200 hover:bg-blue-100"
                }`}
              >
                {pair.label}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default Content;
