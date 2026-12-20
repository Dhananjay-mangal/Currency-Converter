import React, { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Content from "./components/Content";
import About from "./components/About";
import Contact from "./components/Contact";
import { getCurrencies } from "./api/currency";
import "./index.css";

function App() {
  const [currencies, setCurrencies] = useState([]);
  const [currenciesError, setCurrenciesError] = useState("");

  useEffect(() => {
    let active = true;
    getCurrencies()
      .then((list) => {
        if (active) {
          setCurrencies(list);
          setCurrenciesError("");
        }
      })
      .catch(() => {
        if (active) {
          setCurrenciesError("Unable to load full currency list; showing common currencies.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="App bg-blue-100 min-h-screen flex flex-col justify-between">
      <Navbar currencies={currencies} />
      <main className="flex-1 flex items-start justify-center">
        <Routes>
          <Route
            path="/"
            element={
              <Content
                currencies={currencies}
                currenciesError={currenciesError}
              />
            }
          />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="*" element={<Navigate to="/?from=usd&to=inr" replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

export default App;
