(function (global) {
  "use strict";

  const relativeUnits = [
    { limit: 60, seconds: 1, singular: "seg", plural: "seg" },
    { limit: 3600, seconds: 60, singular: "min", plural: "min" },
    { limit: 86400, seconds: 3600, singular: "h", plural: "h" },
    { limit: 604800, seconds: 86400, singular: "dia", plural: "dias" },
    { limit: 2629800, seconds: 604800, singular: "sem", plural: "semanas" },
    { limit: 31557600, seconds: 2629800, singular: "mês", plural: "meses" },
    { limit: Infinity, seconds: 31557600, singular: "ano", plural: "anos" }
  ];

  function toDate(value) {
    if (!value) return null;
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
    if (typeof value.toDate === "function") {
      const date = value.toDate();
      return date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
    }
    if (typeof value.seconds === "number") {
      const date = new Date(value.seconds * 1000);
      return Number.isNaN(date.getTime()) ? null : date;
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function productDates(product) {
    const release = toDate(product.publishedAt) || toDate(product.createdAt);
    const updated = toDate(product.updatedAt) || release;
    const lastChanged = updated && release && updated > release ? updated : release || updated;
    return { release, updated, lastChanged };
  }

  function formatDate(date) {
    if (!date) return "Data não informada";
    return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" }).format(date);
  }

  function formatRelative(date, now = Date.now()) {
    if (!date) return "Data não informada";
    const elapsedSeconds = Math.max(0, Math.floor((now - date.getTime()) / 1000));
    if (elapsedSeconds < 60) return "Há menos de 1 min atrás";

    const unit = relativeUnits.find((candidate) => elapsedSeconds < candidate.limit);
    const count = Math.floor(elapsedSeconds / unit.seconds);
    const label = count === 1 ? unit.singular : unit.plural;
    return `Há ${count} ${label} atrás`;
  }

  function isNew(date, now = Date.now()) {
    if (!date) return false;
    const age = now - date.getTime();
    return age >= 0 && age < 7 * 24 * 60 * 60 * 1000;
  }

  global.J335ProductDates = Object.freeze({
    formatDate,
    formatRelative,
    isNew,
    productDates,
    toDate
  });
})(typeof window === "undefined" ? globalThis : window);
