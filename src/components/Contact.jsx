import React from "react";
import { Link } from "react-router-dom";

const Contact = () => {
  return (
    <section className="border-4 border-white rounded-xl p-6 mx-auto w-[92%] max-w-[600px] my-10 bg-white shadow-[0_4px_12px_rgba(0,0,200,0.2)]">
      <h1 className="text-2xl font-bold mb-3 text-blue-700 text-center">
        Contact
      </h1>
      <p className="text-gray-700 mb-4 text-center">
        Have feedback or found an issue with exchange rates or currency pairs?
      </p>
      <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 text-gray-700 space-y-2 mb-6">
        <p>
          <strong>Developer:</strong> Dhananjay
        </p>
        <p>
          <strong>Email:</strong>{" "}
          <a
            href="mailto:dhananjaymangalkrl@gmail.com"
            className="text-blue-600 hover:underline"
          >
            dhananjaymangalkrl@gmail.com
          </a>
        </p>
      </div>
      <div className="text-center">
        <Link
          to="/?from=usd&to=inr"
          className="inline-block bg-blue-500 text-white font-semibold px-5 py-2 rounded-lg hover:bg-blue-600 transition"
        >
          Back to USD to INR Converter
        </Link>
      </div>
    </section>
  );
};

export default Contact;
