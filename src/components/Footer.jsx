import React from "react";

const Footer = () => {
  return (
    <footer className="bg-blue-500 p-3 text-white text-center mt-10">
      <p className="font-semibold text-sm text-gray-100">
        &copy; {new Date().getFullYear()} Currency Converter. All rights reserved.
      </p>
      <p className="font-semibold text-sm text-gray-200">Made by Dhananjay</p>
    </footer>
  );
};

export default Footer;
