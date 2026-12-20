import React from "react";

const Footer = () => {
  return (
    <footer className="bg-blue-500 px-3 py-1.5 text-white text-center shrink-0">
      <p className="font-semibold text-xs text-gray-100">
        &copy; {new Date().getFullYear()} Currency Converter. All rights reserved. | Made by Dhananjay
      </p>
    </footer>
  );
};

export default Footer;
