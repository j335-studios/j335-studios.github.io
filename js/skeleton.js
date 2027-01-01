function line(size = "medium") {
  return `<span class="skeleton-shape skeleton-line skeleton-line--${size}" aria-hidden="true"></span>`;
}

function card() {
  return `<article class="skeleton-card" aria-hidden="true">${line("short")}${line("medium")}${line("long")}</article>`;
}

export function setSkeleton(container, variant = "list", count = 3) {
  if (!container) return;
  const quantity = Math.max(1, Math.min(8, Number.isInteger(count) ? count : 3));
  const content = {
    inline: () => `<span class="skeleton-shape skeleton-line skeleton-line--medium" aria-hidden="true"></span>`,
    cards: () => Array.from({ length: quantity }, () => `
      <article class="skeleton-product-card" aria-hidden="true">
        <span class="skeleton-shape skeleton-media"></span>
        <div class="skeleton-product-body">${line("short")}${line("medium")}${line("long")}${line("medium")}</div>
      </article>
    `).join(""),
    feed: () => Array.from({ length: quantity }, () => `
      <article class="thread-card skeleton-feed-card" aria-hidden="true">
        ${line("short")}${line("medium")}${line("long")}${line("long")}
      </article>
    `).join(""),
    list: () => Array.from({ length: quantity }, card).join(""),
    profile: () => `
      <div class="skeleton-profile-column" aria-hidden="true"><span class="skeleton-shape skeleton-avatar"></span>${line("medium")}${line("short")}${line("medium")}</div>
      <div class="skeleton-profile-cards" aria-hidden="true"><div class="skeleton-profile-card">${line("short")}${line("medium")}${line("long")}</div><div class="skeleton-profile-card">${line("short")}${line("medium")}${line("long")}</div></div>
    `,
    stats: () => Array.from({ length: quantity }, () => `<div class="admin-stat" aria-hidden="true">${line("short")}${line("medium")}</div>`).join(""),
    detail: () => `
      <div class="skeleton-detail-hero" aria-hidden="true"><span class="skeleton-shape skeleton-detail-image"></span><div class="skeleton-detail-summary">${line("short")}${line("long")}${line("long")}${line("medium")}${line("medium")}</div></div>
      <div class="skeleton-detail-body" aria-hidden="true"><div>${line("short")}${line("long")}${line("long")}</div><div>${line("short")}${line("medium")}${line("long")}</div></div>
    `
  }[variant];

  if (!content) throw new Error(`Tipo de skeleton desconhecido: ${variant}`);
  container.setAttribute("aria-busy", "true");
  container.innerHTML = content();
}

export function clearSkeleton(container) {
  if (container) container.setAttribute("aria-busy", "false");
}
