import { TEXT } from "./i18n.js";

let currentLang = "en";

export function setCurrentLang(lang) {
  currentLang = lang;
}

export function t(key) {
  return TEXT[currentLang][key] || key;
}

export function formatEuro(amount) {
  const locale = currentLang === "mk" ? "de-DE" : "en-IE";
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(amount) + " €";
}

export function formatPercent(value) {
  const locale = currentLang === "mk" ? "mk-MK" : "en-IE";
  return "+" + new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value) + "%";
}
