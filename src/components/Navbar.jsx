import React, { useMemo, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";

const DEFAULT_CONVERTER_LINK = "/?from=usd&to=inr";

const Navbar = ({ currencies = [] }) => {
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();

  const matches = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return [];
    const normalizedQuery = query === "ind" ? "inr" : query;
    return currencies
      .filter(
        (c) =>
          c.code.toLowerCase().includes(normalizedQuery) ||
          c.name.toLowerCase().includes(query)
      )
      .slice(0, 8);
  }, [currencies, searchQuery]);

  const handleSelectCurrency = (code) => {
    const fromCode = code === "usd" ? "inr" : "usd";
    setSearchQuery("");
    navigate(`/?from=${fromCode}&to=${code}`);
  };

  const navLinkClass = ({ isActive }) =>
    `cursor-pointer hover:text-gray-200 hover:underline transition ${
      isActive ? "underline font-bold" : ""
    }`;

  return (
    <nav className="bg-blue-500 px-4 py-2.5 text-white flex flex-wrap justify-between items-center gap-3 shadow shrink-0">
      <Link
        to={DEFAULT_CONVERTER_LINK}
        className="flex items-center space-x-2 hover:opacity-90 transition"
      >
        <img width="28" height="28" src="/icons/logo.webp" alt="Logo" />
        <span className="text-lg font-bold">Currency Converter</span>
      </Link>

      <div className="flex flex-wrap items-center gap-4">
        <ul className="flex gap-4 font-semibold">
          <li>
            <NavLink to={DEFAULT_CONVERTER_LINK} end className={navLinkClass}>
              Home
            </NavLink>
          </li>
          <li>
            <NavLink to="/about" className={navLinkClass}>
              About
            </NavLink>
          </li>
          <li>
            <NavLink to="/contact" className={navLinkClass}>
              Contact
            </NavLink>
          </li>
        </ul>

        <div className="relative">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="p-1.5 px-3 rounded-full w-[170px] text-sm text-black outline-none focus:ring-2 focus:ring-blue-200"
            placeholder="Search currency..."
            aria-label="Search currency"
          />
          {matches.length > 0 && (
            <ul className="absolute right-0 mt-1 w-64 max-h-64 overflow-y-auto bg-white text-gray-800 rounded-lg shadow-lg border border-gray-200 z-20">
              {matches.map((c) => (
                <li key={c.code}>
                  <button
                    type="button"
                    onClick={() => handleSelectCurrency(c.code)}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 flex justify-between items-center"
                  >
                    <span className="font-semibold text-blue-600">
                      {c.code.toUpperCase()}
                    </span>
                    <span className="truncate ml-2 text-gray-600">{c.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
