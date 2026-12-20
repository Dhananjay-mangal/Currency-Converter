import React from "react";
import { Link } from "react-router-dom";

const About = () => {
  return (
    <section className="border-4 border-white rounded-xl p-6 mx-auto w-[92%] max-w-[600px] my-10 bg-white shadow-[0_4px_12px_rgba(0,0,200,0.2)]">
      <h1 className="text-2xl font-bold mb-3 text-blue-700 text-center">
        About Currency Converter
      </h1>
      <p className="text-gray-700 mb-4 leading-relaxed">
        Currency Converter provides fast, real-time exchange rates across 150+
        global currencies. By default, opening or clicking back to the converter
        prepares a live <strong>USD to INR</strong> conversion so you can check
        the dollar-to-rupee rate right away.
      </p>
      <ul className="list-disc pl-5 text-gray-700 space-y-2 mb-6">
        <li>Live rates powered by the Fawaz Ahmed Currency API with mirror fallback</li>
        <li>Instant currency swapping and quick conversion links</li>
        <li>Built with React, Tailwind CSS, Express, and Axios</li>
      </ul>
      <div className="text-center">
        <Link
          to="/?from=usd&to=inr"
          className="inline-block bg-blue-500 text-white font-semibold px-5 py-2 rounded-lg hover:bg-blue-600 transition"
        >
          Convert USD to INR
        </Link>
      </div>
    </section>
  );
};

export default About;
