(function () {
  "use strict";
  const site = window.J335;
  if (!site) {
    throw new Error("Os dados do site J335 não foram carregados.");
  }

  const pageId = document.body.dataset.page || "home";
  if (pageId === "product-details") {
    Promise.all([import("./youtube.js"), import("./skeleton.js")]).then(([youtube, skeleton]) => {
      const { youtubeVideoId } = youtube;
      window.J335YouTubeVideoId = youtubeVideoId;
      window.J335SetSkeleton = skeleton.setSkeleton;
      window.dispatchEvent(new Event("j335:youtube-helper-ready"));
    }).catch((error) => {
      console.error("Não foi possível carregar os utilitários de detalhes do produto.", error);
    });
  }
  const pageNames = {
    home: "Início",
    products: "Produtos",
    "product-details": "Produtos",
    developers: "Desenvolvedores",
    about: "Sobre",
    community: "Comunidade",
    license: "Licença",
    support: "Suporte",
    account: "Conta"
  };
  let toastRegion;
  let ratingContextPromise;
  const viewedProductIds = new Set();

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]);
  }

  function secureHttpsUrl(value) {
    if (typeof value !== "string" || !value.trim()) return "";
    try {
      const url = new URL(value.trim());
      return url.protocol === "https:" ? url.href : "";
    } catch {
      return "";
    }
  }

  function markdownToHtml(markdown) {
    const source = String(markdown || "").replace(/\r\n?/g, "\n").trim();
    if (!source) return "";

    function inline(text) {
      let html = escapeHtml(text);
      html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
      html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      html = html.replace(/__([^_]+)__/g, "<strong>$1</strong>");
      html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
      html = html.replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
      return html;
    }

    const lines = source.split("\n");
    let html = "";
    let paragraph = [];
    let listType = "";
    let code = [];
    let inCode = false;

    const flushParagraph = () => {
      if (!paragraph.length) return;
      html += `<p>${inline(paragraph.join(" "))}</p>`;
      paragraph = [];
    };
    const closeList = () => {
      if (!listType) return;
      html += `</${listType}>`;
      listType = "";
    };

    lines.forEach((line) => {
      if (/^```/.test(line.trim())) {
        flushParagraph();
        closeList();
        if (inCode) {
          html += `<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`;
          code = [];
          inCode = false;
        } else {
          inCode = true;
        }
        return;
      }
      if (inCode) {
        code.push(line);
        return;
      }
      if (!line.trim()) {
        flushParagraph();
        closeList();
        return;
      }
      const heading = line.match(/^(#{1,3})\s+(.+)$/);
      if (heading) {
        flushParagraph();
        closeList();
        const level = heading[1].length;
        html += `<h${level}>${inline(heading[2])}</h${level}>`;
        return;
      }
      if (/^---+$/.test(line.trim()) || /^\*\*\*$/.test(line.trim())) {
        flushParagraph();
        closeList();
        html += "<hr>";
        return;
      }
      if (/^[-*]\s+/.test(line)) {
        flushParagraph();
        if (listType !== "ul") {
          closeList();
          html += "<ul>";
          listType = "ul";
        }
        html += `<li>${inline(line.replace(/^[-*]\s+/, ""))}</li>`;
        return;
      }
      if (/^\d+\.\s+/.test(line)) {
        flushParagraph();
        if (listType !== "ol") {
          closeList();
          html += "<ol>";
          listType = "ol";
        }
        html += `<li>${inline(line.replace(/^\d+\.\s+/, ""))}</li>`;
        return;
      }
      closeList();
      paragraph.push(line);
    });
    flushParagraph();
    closeList();
    if (inCode) html += `<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`;
    return html;
  }

  function showToast(message) {
    if (!toastRegion) {
      toastRegion = document.createElement("div");
      toastRegion.className = "toast-region";
      toastRegion.setAttribute("role", "status");
      toastRegion.setAttribute("aria-live", "polite");
      document.body.append(toastRegion);
    }
    const toast = document.createElement("div");
    toast.className = "toast-message";
    toast.textContent = message;
    toastRegion.append(toast);
    window.setTimeout(() => toast.remove(), 4200);
  }

  function money(amount) {
    return new Intl.NumberFormat(site.config.locale, {
      style: "currency",
      currency: site.config.currency
    }).format(amount);
  }

  function headerMarkup() {
    const current = pageNames[pageId];
    const navigation = site.pages.filter((page) => page.title !== "Licença" && page.title !== "Conta");
    const linkMarkup = navigation.map((page) => `
      <a href="${page.href}"${current === page.title ? ' aria-current="page"' : ""}>${escapeHtml(page.title)}</a>
    `).join("");
    const mobileLinks = [...navigation, ...site.pages.filter((page) => page.title === "Licença")].map((page) => `
      <a href="${page.href}"${current === page.title ? ' aria-current="page"' : ""}>${escapeHtml(page.title)}</a>
    `).join("");
    return `
      <a class="skip-link" href="#main-content">Pular para o conteúdo</a>
      <header class="site-header">
        <div class="nav-inner">
          <a class="brand" href="/" aria-label="Página inicial do J335-STUDiOS">
            <span class="brand-mark" aria-hidden="true">J335</span><span class="brand-name">J335-<span>STUDiOS</span></span>
          </a>
          <nav class="primary-nav" aria-label="Navegação principal">${linkMarkup}</nav>
          <div class="nav-actions">
            <button class="icon-button" type="button" data-open-search aria-label="Buscar no site" title="Buscar (/)"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i></button>
            <a class="account-link" href="/account/"><span aria-hidden="true"><i class="fa-regular fa-user"></i></span><span>Conta</span></a>
            <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="mobile-menu" aria-label="Abrir navegação"><i class="fa-solid fa-bars" aria-hidden="true"></i></button>
          </div>
        </div>
        <nav class="mobile-menu" id="mobile-menu" aria-label="Navegação para dispositivos móveis">${mobileLinks}<a href="/account/"${current === "Conta" ? ' aria-current="page"' : ""}>Conta</a></nav>
      </header>
      <div class="search-dialog" id="search-dialog" role="dialog" aria-modal="true" aria-labelledby="search-heading" aria-hidden="true">
        <div class="search-dialog-inner">
          <div class="search-dialog-head"><p class="eyebrow" id="search-heading">BUSCA J335-STUDiOS</p><button class="dialog-close" type="button" data-close-search aria-label="Fechar busca">×</button></div>
          <label class="sr-only" for="global-search">Buscar produtos e páginas</label>
          <input class="global-search-input" id="global-search" type="search" placeholder="Buscar produtos, páginas e assuntos..." autocomplete="off">
          <div class="global-search-results" id="global-search-results"><p>Experimente “Iron Furnaces”, “licença” ou “desenvolvedores”.</p></div>
        </div>
      </div>
    `;
  }

  function footerMarkup() {
    const columns = [
      { label: "EXPLORAR", links: [["Produtos", "/products/"], ["Desenvolvedores", "/developers/"], ["Comunidade", "/community/"], ["Sobre o estúdio", "/about/"]] },
      { label: "RECURSOS", links: [["Suporte", "/support/"], ["Licença", "/license/"], ["Conta", "/account/"]] },
      { label: "ACOMPANHE", links: [["Jenn335 no YouTube", site.config.links.youtube]] }
    ];
    return `
      <footer class="site-footer">
        <div class="footer-inner">
          <div class="footer-top">
            <div class="footer-brand">
              <a class="brand" href="/"><span class="brand-mark" aria-hidden="true">J335</span><span class="brand-name">J335-<span>STUDiOS</span></span></a>
              <p>Inovação independente. Sistemas inteligentes. Experiências poderosas para Minecraft Bedrock.</p>
            </div>
            ${columns.map((column) => `
              <div class="footer-col"><p class="eyebrow">${column.label}</p>
                ${column.links.map(([label, href]) => `<a href="${escapeHtml(href)}"${href.startsWith("http") ? ' target="_blank" rel="noopener noreferrer"' : ""}>${escapeHtml(label)}${href.startsWith("http") ? " ↗" : ""}</a>`).join("")}
              </div>`).join("")}
          </div>
          <div class="footer-bottom"><span>© ${new Date().getFullYear()} J335-STUDiOS · CRIADO POR JENN335</span><a href="/license/">LICENÇA E USO</a><span>DESENVOLVIDO DE FORMA INDEPENDENTE</span></div>
        </div>
      </footer>
    `;
  }

  function setupNavigation() {
    const header = document.getElementById("site-header");
    if (header) header.innerHTML = headerMarkup();
    const footer = document.getElementById("site-footer");
    if (footer) footer.innerHTML = footerMarkup();

    const mobileMenu = document.getElementById("mobile-menu");
    const menuToggle = document.querySelector(".menu-toggle");
    menuToggle?.addEventListener("click", () => {
      const open = menuToggle.getAttribute("aria-expanded") !== "true";
      menuToggle.setAttribute("aria-expanded", String(open));
      menuToggle.setAttribute("aria-label", open ? "Fechar navegação" : "Abrir navegação");
      mobileMenu?.classList.toggle("is-open", open);
    });

    setupSearch();
  }

  function setupSearch() {
    const dialog = document.getElementById("search-dialog");
    const input = document.getElementById("global-search");
    const results = document.getElementById("global-search-results");
    const openButton = document.querySelector("[data-open-search]");
    if (!dialog || !input || !results || !openButton) return;

    const close = () => {
      dialog.classList.remove("is-open");
      dialog.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
      openButton.focus();
    };
    const open = () => {
      dialog.classList.add("is-open");
      dialog.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      input.focus();
    };
    openButton.addEventListener("click", open);
    dialog.querySelector("[data-close-search]")?.addEventListener("click", close);
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) close();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && dialog.classList.contains("is-open")) close();
      if (event.key === "/" && !dialog.classList.contains("is-open") && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) {
        event.preventDefault();
        open();
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        open();
      }
    });

    input.addEventListener("input", () => {
      const query = input.value.trim().toLowerCase();
      if (!query) {
        results.innerHTML = "<p>Experimente “Iron Furnaces”, “licença” ou “desenvolvedores”.</p>";
        return;
      }
      const productResults = site.products.filter((product) => `${product.name} ${product.category} ${product.shortDescription}`.toLowerCase().includes(query))
        .map((product) => ({ title: product.name, href: `/product-details/?id=${encodeURIComponent(product.id)}`, type: "PRODUTO" }));
      const pageResults = site.pages.filter((page) => `${page.title} ${page.terms}`.toLowerCase().includes(query))
        .map((page) => ({ title: page.title, href: page.href, type: "PÁGINA" }));
      const matches = [...productResults, ...pageResults].slice(0, 7);
      results.innerHTML = matches.length
        ? matches.map((item) => `<a href="${escapeHtml(item.href)}"><span>${escapeHtml(item.title)}</span><span>${item.type} ↗</span></a>`).join("")
        : "<p>Nenhum resultado. Tente outro termo de busca.</p>";
    });
  }

  function setupPrices() {
    document.querySelectorAll("[data-price='regular']").forEach((element) => {
      element.textContent = money(site.config.prices.regular);
    });
  }

  function formatProductCount(value) {
    const count = Number(value);
    return new Intl.NumberFormat(site.config.locale || "pt-BR").format(
      Number.isSafeInteger(count) && count >= 0 ? count : 0
    );
  }

  function productRatingStats(product) {
    const ratingCount = Number.isSafeInteger(product.ratingCount) && product.ratingCount >= 0
      ? product.ratingCount
      : 0;
    const ratingTotal = Number.isSafeInteger(product.ratingTotal) && product.ratingTotal >= 0
      ? product.ratingTotal
      : 0;
    const average = ratingCount ? ratingTotal / ratingCount : null;
    return {
      ratingCount,
      average: average === null
        ? "—"
        : new Intl.NumberFormat(site.config.locale || "pt-BR", {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1
        }).format(average)
    };
  }

  function productMetricsMarkup(product, variant = "card") {
    const { average, ratingCount } = productRatingStats(product);
    return `
      <div class="product-metrics product-metrics--${variant}" aria-label="Métricas do produto">
        <div class="product-metric product-metric--rating" aria-label="Nota média e avaliações">
          <span class="product-metric-icon" aria-hidden="true">★</span>
          <span class="product-metric-copy"><strong data-rating-average>${average}</strong><small data-rating-count>${formatProductCount(ratingCount)} ${ratingCount === 1 ? "avaliação" : "avaliações"}</small></span>
        </div>
        <div class="product-metric" aria-label="Visualizações">
          <span class="product-metric-icon" aria-hidden="true">◉</span>
          <span class="product-metric-copy"><strong data-product-views>${formatProductCount(product.viewCount)}</strong><small>VISUALIZAÇÕES</small></span>
        </div>
        <div class="product-metric" aria-label="Downloads">
          <span class="product-metric-icon" aria-hidden="true">↓</span>
          <span class="product-metric-copy"><strong data-product-downloads>${formatProductCount(product.downloadCount)}</strong><small>DOWNLOADS</small></span>
        </div>
      </div>
    `;
  }

  function productDateMarkup(product, variant = "card") {
    const datesApi = window.J335ProductDates;
    if (!datesApi) throw new Error("O utilitário de datas dos produtos não foi carregado.");

    const dates = datesApi.productDates(product);
    const releaseTime = dates.release?.toISOString() || "";
    const updatedTime = dates.updated?.toISOString() || "";
    const latestTime = dates.lastChanged?.toISOString() || "";
    const latestTimestamp = dates.lastChanged?.getTime() ?? "";
    const releaseLabel = datesApi.formatDate(dates.release);
    const updatedLabel = datesApi.formatDate(dates.updated);
    const relativeLabel = datesApi.formatRelative(dates.lastChanged);

    return `
      <div class="product-date-info product-date-info--${variant}">
        ${datesApi.isNew(dates.release) ? '<span class="product-new-badge">NOVO</span>' : ""}
        <span class="product-date-item"><span>LANÇADO</span><time${releaseTime ? ` datetime="${releaseTime}"` : ""}>${releaseLabel}</time></span>
        <span class="product-date-item"><span>ATUALIZADO</span><time${updatedTime ? ` datetime="${updatedTime}"` : ""}>${updatedLabel}</time></span>
        <time class="product-relative-time" data-product-relative-time data-timestamp="${latestTimestamp}"${latestTime ? ` datetime="${latestTime}"` : ""} title="Última alteração: ${updatedLabel}">${relativeLabel}</time>
      </div>
    `;
  }

  function updateRelativeProductTimes(container = document) {
    const datesApi = window.J335ProductDates;
    if (!datesApi) return;
    container.querySelectorAll("[data-product-relative-time]").forEach((element) => {
      const timestamp = Number(element.dataset.timestamp);
      element.textContent = Number.isFinite(timestamp)
        ? datesApi.formatRelative(new Date(timestamp))
        : "Data não informada";
    });
  }

  function refreshProductMetrics(container, product) {
    const { average, ratingCount } = productRatingStats(product);
    container.querySelectorAll("[data-rating-average]").forEach((element) => {
      element.textContent = average;
    });
    container.querySelectorAll("[data-rating-count]").forEach((element) => {
      element.textContent = `${formatProductCount(ratingCount)} ${ratingCount === 1 ? "avaliação" : "avaliações"}`;
    });
    container.querySelectorAll("[data-product-views]").forEach((element) => {
      element.textContent = formatProductCount(product.viewCount);
    });
    container.querySelectorAll("[data-product-downloads]").forEach((element) => {
      element.textContent = formatProductCount(product.downloadCount);
    });
  }

  function productRatingWidgetMarkup() {
    const buttons = Array.from({ length: 5 }, (_, index) => {
      const rating = index + 1;
      return `<button class="product-rating-star" type="button" data-rating-value="${rating}" aria-label="Avaliar com ${rating} ${rating === 1 ? "estrela" : "estrelas"}" aria-pressed="false">★</button>`;
    }).join("");
    return `
      <div class="product-rating-widget" data-rating-widget>
        <div class="product-rating-heading"><span class="eyebrow">AVALIAÇÃO DA COMUNIDADE</span><p>Sua nota ajuda outros jogadores e desenvolvedores.</p></div>
        <div class="product-rating-stars" role="group" aria-label="Sua avaliação de 1 a 5 estrelas">${buttons}</div>
        <p class="product-rating-status" data-rating-status role="status" aria-live="polite">Entre com Google ao escolher sua nota. Você pode alterá-la depois.</p>
      </div>
    `;
  }

  function getRatingContext() {
    if (!ratingContextPromise) {
      ratingContextPromise = (async () => {
        const service = await import("./services/firebase.js?v=product-metrics-1");
        const client = await service.connectFirebase();
        if (!client) throw new Error("O Firebase não está configurado.");

        const user = await new Promise((resolve, reject) => {
          let unsubscribe = () => {};
          unsubscribe = service.observeAuth(client, (currentUser) => {
            unsubscribe();
            resolve(currentUser);
          }, (error) => {
            unsubscribe();
            reject(error);
          });
        });
        return { service, client, user };
      })().catch((error) => {
        ratingContextPromise = null;
        throw error;
      });
    }
    return ratingContextPromise;
  }

  function setupProductRating(container, product) {
    const widget = container.querySelector("[data-rating-widget]");
    if (!widget) return;
    const buttons = [...widget.querySelectorAll("[data-rating-value]")];
    const status = widget.querySelector("[data-rating-status]");
    let busy = true;

    const setBusy = (value) => {
      buttons.forEach((button) => {
        button.disabled = value;
      });
      widget.setAttribute("aria-busy", String(value));
      busy = value;
    };
    const setRating = (value) => {
      buttons.forEach((button) => {
        const buttonRating = Number(button.dataset.ratingValue);
        button.classList.toggle("is-selected", buttonRating <= (value || 0));
        button.setAttribute("aria-pressed", String(buttonRating === value));
      });
    };
    const saveRating = async (value) => {
      if (busy) return;
      setBusy(true);
      status.textContent = "Salvando sua avaliação…";
      try {
        const context = await getRatingContext();
        let user = context.user;
        if (!user) {
          status.textContent = "Entre com sua conta Google para enviar a avaliação…";
          const credential = await context.service.signInWithGoogle(context.client);
          user = credential?.user || null;
          if (!user) {
            status.textContent = "Conclua o login e escolha uma nota para enviar sua avaliação.";
            return;
          }
          context.user = user;
        }

        const result = await context.service.submitProductRating(
          context.client,
          user,
          product.id,
          value
        );
        product.ratingTotal = result.ratingTotal;
        product.ratingCount = result.ratingCount;
        setRating(result.userRating);
        refreshProductMetrics(container, product);
        status.textContent = `Sua avaliação de ${result.userRating}/5 foi salva. Você pode alterá-la quando quiser.`;
      } catch (error) {
        console.error("Não foi possível salvar a avaliação do produto.", error);
        status.textContent = "Não foi possível salvar sua avaliação. Verifique a conexão e tente novamente.";
      } finally {
        setBusy(false);
      }
    };

    buttons.forEach((button) => {
      button.addEventListener("click", () => {
        void saveRating(Number(button.dataset.ratingValue));
      });
    });

    getRatingContext().then(async (context) => {
      if (!context.user) {
        status.textContent = "Entre com Google ao escolher sua nota. Você pode alterá-la depois.";
        return;
      }
      const savedRating = await context.service.getProductRating(
        context.client,
        product.id,
        context.user.uid
      );
      setRating(savedRating);
      status.textContent = savedRating
        ? `Sua avaliação atual é ${savedRating}/5. Você pode alterá-la quando quiser.`
        : "Escolha uma nota; é permitido avaliar uma vez por conta e produto.";
    }).catch((error) => {
      console.error("Não foi possível carregar a avaliação do usuário.", error);
      status.textContent = "Não foi possível carregar sua avaliação. Você ainda pode tentar avaliar.";
    }).finally(() => {
      setBusy(false);
    });
  }

  function trackProductMetric(container, product, metric) {
    return import("./services/firebase.js?v=product-metrics-1").then(async (service) => {
      const client = await service.connectFirebase();
      if (!client) throw new Error("O Firebase não está configurado.");
      return service.incrementProductMetric(client, product.id, metric);
    }).then((count) => {
      product[metric] = count;
      refreshProductMetrics(container, product);
    });
  }

  function productCard(product) {
    const description = product.shortDescription || product.description || "";
    return `
      <article class="catalog-card">
        <a class="catalog-card-image" href="/product-details/?id=${encodeURIComponent(product.id)}" tabindex="-1" aria-hidden="true"><img src="${escapeHtml(product.thumbnail || product.coverUrl || product.thumbnailUrl || product.imageUrl || product.image || "/assets/images/studios.png")}" alt=""></a>
        <div class="catalog-card-body">
          <div class="catalog-card-meta"><span class="tag">${escapeHtml(product.category)}</span><span>${escapeHtml(product.status)}</span></div>
          <h2>${escapeHtml(product.name)}</h2><p>${escapeHtml(description)}</p>
          ${productMetricsMarkup(product)}
          ${productDateMarkup(product)}
          <div class="catalog-card-specs"><div><span>VERSÃO DO PRODUTO</span><strong>${escapeHtml(product.version || "A confirmar")}</strong></div><div><span>VERSÃO DO MINECRAFT</span><strong>${escapeHtml(product.minecraftVersion || "A confirmar")}</strong></div><div><span>COMPATIBILIDADE</span><strong>${escapeHtml(product.compatibility || "A confirmar")}</strong></div></div>
          <div class="catalog-card-foot"><strong>${money(Number(product.price ?? site.config.prices.regular))}</strong><a href="/product-details/?id=${encodeURIComponent(product.id)}">Ver detalhes ↗</a></div>
        </div>
      </article>
    `;
  }

  function setupCatalog() {
    const grid = document.getElementById("product-grid");
    if (!grid) return;
    const search = document.getElementById("product-search");
    const sort = document.getElementById("product-sort");
    const count = document.getElementById("results-count");
    const allCount = document.getElementById("count-all");
    const radios = [...document.querySelectorAll('input[name="category"]')];
    const clear = document.getElementById("clear-filters");

    function render() {
      if (allCount) allCount.textContent = String(site.products.length).padStart(2, "0");
      const query = (search?.value || "").trim().toLowerCase();
      const category = radios.find((radio) => radio.checked)?.value || "all";
      let products = site.products.filter((product) => {
        const matchesCategory = category === "all" || product.category === category;
        const matchesSearch = `${product.name} ${product.category} ${product.shortDescription} ${product.status}`.toLowerCase().includes(query);
        return matchesCategory && matchesSearch;
      });
      if (sort?.value === "name") products.sort((a, b) => a.name.localeCompare(b.name));
      if (sort?.value === "price-low") products.sort((a, b) => a.price - b.price);
      if (sort?.value === "price-high") products.sort((a, b) => b.price - a.price);
      if (count) count.textContent = `${String(products.length).padStart(2, "0")} ${products.length === 1 ? "PRODUTO" : "PRODUTOS"}`;
      grid.innerHTML = products.length
        ? products.map(productCard).join("")
        : '<div class="empty-state">Nenhum produto corresponde a estes filtros. Tente outra busca ou categoria.</div>';
      updateRelativeProductTimes(grid);
    }

    window.addEventListener("j335:products-updated", render);
    search?.addEventListener("input", render);
    sort?.addEventListener("change", render);
    radios.forEach((radio) => radio.addEventListener("change", render));
    clear?.addEventListener("click", () => {
      if (search) search.value = "";
      if (sort) sort.value = "featured";
      const allRadio = radios.find((radio) => radio.value === "all");
      if (allRadio) allRadio.checked = true;
      render();
      search?.focus();
    });
    search?.addEventListener("keydown", (event) => {
      if (event.key === "/") event.stopPropagation();
    });
    render();
  }

  function detailMarkup(product) {
    const description = product.shortDescription || product.description || "";
    const features = (product.features || []).map((feature) => `<li>${escapeHtml(feature)}</li>`).join("");
    const tierRows = (product.tiers || []).map((tier) => `<tr><td>${escapeHtml(tier.name)}</td><td>${escapeHtml(tier.slots)} espaços</td></tr>`).join("");
    const hasTiers = tierRows.length > 0;
    const price = Number(product.price ?? site.config.prices.regular);
    const youtubeVideoId = window.J335YouTubeVideoId?.(product.youtubeUrl) || "";
    const purchaseUrl = secureHttpsUrl(product.packageUrl || product.externalUrl);
    const coverUrl = secureHttpsUrl(product.coverUrl) || secureHttpsUrl(product.imageUrl) || secureHttpsUrl(product.thumbnailUrl) || secureHttpsUrl(product.image);
    const galleryUrls = (Array.isArray(product.galleryUrls) ? product.galleryUrls : []).map(secureHttpsUrl).filter(Boolean).slice(0, 8);
    const readmeMarkup = markdownToHtml(product.readmeMarkdown);
    const accentStyle = /^#[0-9A-Fa-f]{6}$/.test(product.accentColor || "") ? ` style="--product-accent:${escapeHtml(product.accentColor)}"` : "";
    const donationUrl = secureHttpsUrl(site.config.links.donation);
    const installationSteps = String(product.installation || "").split(/\r?\n/).map((step) => step.trim()).filter(Boolean);
    const installationMarkup = installationSteps.length
      ? `<ol class="install-steps">${installationSteps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol>`
      : '<p class="body-copy">As instruções de instalação ainda não foram adicionadas para este produto.</p>';
    const videoMarkup = youtubeVideoId ? `
      <section class="product-video-section">
        <p class="eyebrow">VÍDEO DO PRODUTO</p><h2>Veja o ${escapeHtml(product.name)} em ação.</h2>
        <a class="product-video-link" href="https://www.youtube.com/watch?v=${youtubeVideoId}" target="_blank" rel="noopener noreferrer" aria-label="Assistir ao vídeo de ${escapeHtml(product.name)} no YouTube, em nova aba">
          <img data-video-cover src="https://i.ytimg.com/vi/${youtubeVideoId}/hqdefault.jpg" alt="Capa do vídeo sobre ${escapeHtml(product.name)} no YouTube" loading="lazy" referrerpolicy="no-referrer">
          <span class="video-play-button" aria-hidden="true"></span>
          <span class="video-cover-fallback" aria-hidden="true"><strong>${escapeHtml(product.name)}</strong><span>Abrir o vídeo no YouTube</span></span>
        </a>
        <p class="form-note">O vídeo será aberto no YouTube.</p>
      </section>` : "";
    const galleryMarkup = galleryUrls.length ? `
      <section class="product-gallery-section">
        <p class="eyebrow">GALERIA / VISUALIZAÇÃO</p>
        <h2>Veja o projeto em detalhe.</h2>
        <div class="product-gallery${galleryUrls.length === 1 ? " product-gallery--single" : ""}" role="region" aria-roledescription="carrossel" aria-label="Capturas de ${escapeHtml(product.name)}">
          ${galleryUrls.length > 1 ? '<button class="gallery-carousel-nav" type="button" data-carousel-prev aria-label="Captura anterior">‹</button>' : ""}
          <div class="product-gallery-track" data-gallery-track tabindex="0" aria-label="Capturas do produto">
            ${galleryUrls.map((url, index) => `
              <button class="product-gallery-item" type="button" data-gallery-index="${index}" aria-label="Ampliar imagem ${index + 1} de ${galleryUrls.length}">
                <img src="${escapeHtml(url)}" alt="${escapeHtml(`Captura ${index + 1} de ${product.name}`)}" loading="lazy">
              </button>`).join("")}
          </div>
          ${galleryUrls.length > 1 ? '<button class="gallery-carousel-nav" type="button" data-carousel-next aria-label="Próxima captura">›</button>' : ""}
          ${galleryUrls.length > 1 ? `<div class="gallery-carousel-footer"><div class="gallery-carousel-dots" role="group" aria-label="Escolher captura">${galleryUrls.map((_, index) => `<button class="gallery-carousel-dot" type="button" data-gallery-dot="${index}" aria-label="Mostrar imagem ${index + 1}" aria-pressed="${index === 0}"></button>`).join("")}</div><span class="gallery-carousel-count" data-gallery-count aria-live="polite">1 / ${galleryUrls.length}</span></div>` : ""}
        </div>
      </section>` : "";
    const readmeMarkupSection = readmeMarkup ? `
      <section class="product-readme-section">
        <p class="eyebrow">README / DOCUMENTAÇÃO</p>
        <h2>Guia do projeto.</h2>
        <article class="product-readme">${readmeMarkup}</article>
      </section>` : "";
    return `
      <a class="product-back" href="/products/">← Todos os produtos</a>
      <section class="product-detail-hero"${accentStyle}>
        <div class="detail-art"><img src="${escapeHtml(coverUrl || "assets/images/studios.png")}" alt="${escapeHtml(product.alt || `Capa de ${product.name}`)}"><span class="preview-caption">${escapeHtml(product.category)}</span></div>
        <div class="detail-summary">
          <div class="tag-row"><span class="tag">${escapeHtml(product.category)}</span><span class="tag tag-muted">${escapeHtml(product.status)}</span></div>
          <h1>${escapeHtml(product.name)}<span class="period">.</span></h1>
          <p>${escapeHtml(description)}</p>
          ${productDateMarkup(product, "detail")}
          <div class="product-facts"><div><span>VERSÃO DO PRODUTO</span><strong>${escapeHtml(product.version || "A confirmar")}</strong></div><div><span>VERSÃO DO MINECRAFT</span><strong>${escapeHtml(product.minecraftVersion || "A confirmar")}</strong></div><div><span>DESENVOLVEDOR</span><strong>${escapeHtml(product.developer || site.config.brand)}</strong></div><div><span>COMPATIBILIDADE</span><strong>${escapeHtml(product.compatibility || "A confirmar")}</strong></div><div><span>PREÇO</span><strong>${money(price)}</strong></div></div>
          <div class="product-engagement">${productMetricsMarkup(product, "detail")}${productRatingWidgetMarkup()}</div>
          <div class="demo-notice">${purchaseUrl ? "Consulte o pacote oficial para confirmar requisitos e disponibilidade." : "As informações de acesso e disponibilidade ainda podem ser confirmadas pelo administrador."}</div>
          <div class="detail-actions"><button class="text-link" type="button" data-share-product>Compartilhar produto <span aria-hidden="true">↗</span></button></div>
        </div>
      </section>
      <div class="detail-content-grid">
        <div class="detail-main-column">
          <section><p class="eyebrow">VISÃO GERAL / 01</p><h2>${product.tiers?.length ? "Armazenamento organizado." : "Sobre o produto."}</h2><p class="body-copy">${escapeHtml(description)}</p></section>
          ${galleryMarkup}
          ${readmeMarkupSection}
          ${videoMarkup}
          ${features ? `<section><p class="eyebrow">RECURSOS / 02</p><h2>Recursos do produto.</h2><ul class="feature-list">${features}</ul></section>` : ""}
          ${hasTiers ? `<section><p class="eyebrow">SISTEMA DE ARMAZENAMENTO / 03</p><h2>Especificações por nível.</h2><p class="body-copy">As capacidades abaixo correspondem às especificações fornecidas para o produto.</p><table class="tier-table"><thead><tr><th>Nível</th><th style="text-align:right">Capacidade</th></tr></thead><tbody>${tierRows}</tbody></table><button class="text-link copy-tiers" type="button" data-copy-tiers>Copiar especificações <span aria-hidden="true">↗</span></button></section>` : ""}
          <section><p class="eyebrow">INSTALAÇÃO</p><h2>Comece a usar.</h2>${installationMarkup}${product.documentationUrl ? `<a class="text-link documentation-link" href="${escapeHtml(product.documentationUrl)}" target="_blank" rel="noopener noreferrer">Abrir documentação e suporte ↗</a>` : ""}</section>
          ${product.changelog ? `<section><p class="eyebrow">HISTÓRICO DE VERSÕES</p><h2>Notas de versão.</h2><div class="history-item"><span>${escapeHtml(product.version || "Versão")}</span><div><strong>Notas do produto</strong><small>${escapeHtml(product.changelog)}</small></div></div></section>` : ""}
          <section><p class="eyebrow">LICENÇA</p><h2>Termos de uso.</h2><p class="body-copy">Consulte a licença aplicável ao produto antes de usar ou redistribuir.</p><a class="text-link" href="/license/">Ler a licença completa ↗</a></section>
        </div>
        <aside class="detail-sidebar">
          <p class="eyebrow">ACESSO AO PRODUTO</p><h2>Obter ${escapeHtml(product.name)}</h2>
          <p class="price-display">${money(price)}</p><p class="price-note">${product.externalUrl ? "Preço informado na listagem do produto." : `Preço regular ${money(price)} · acesso a confirmar.`}</p>
          ${purchaseUrl ? `<a class="button button-primary" href="${escapeHtml(purchaseUrl)}" target="_blank" rel="noopener noreferrer" data-product-download>Acessar produto <span aria-hidden="true">↗</span></a>` : '<button class="button button-primary" type="button" disabled>Compra indisponível</button><p class="form-note">Checkout ainda não configurado para este produto.</p>'}
          ${donationUrl ? `<a class="button button-outline" href="${escapeHtml(donationUrl)}" target="_blank" rel="noopener noreferrer">Apoiar o estúdio <span aria-hidden="true">↗</span></a>` : ""}
          <a class="license-link" href="/license/">Licença J335-STUDiOS ↗</a>
          <ul class="spec-list"><li><span>Categoria</span><b>${escapeHtml(product.category)}</b></li><li><span>Versão do produto</span><b>${escapeHtml(product.version || "A confirmar")}</b></li><li><span>Versão do Minecraft</span><b>${escapeHtml(product.minecraftVersion || "A confirmar")}</b></li><li><span>Compatibilidade adicional</span><b>${escapeHtml(product.compatibility || "A confirmar")}</b></li><li><span>Disponibilidade</span><b>${product.externalUrl ? "Link externo" : "A confirmar"}</b></li><li><span>Entrega</span><b>${product.externalUrl ? "Consulte o link" : "Indisponível no protótipo"}</b></li></ul>
        </aside>
      </div>
    `;
  }

  function setupProductDetails() {
    const mount = document.getElementById("product-detail-content");
    if (!mount) return;
    const productId = new URLSearchParams(window.location.search).get("id") || site.products[0]?.id || "";
    const product = site.products.find((item) => item.id === productId);
    if (!product) {
      if (!site.catalogReady) {
        if (window.J335SetSkeleton) window.J335SetSkeleton(mount, "detail");
        mount.setAttribute("aria-busy", "true");
        const status = document.getElementById("detail-sync-status");
        if (status) status.textContent = "Carregando os detalhes do produto…";
        return;
      }
      mount.setAttribute("aria-busy", "false");
      const status = document.getElementById("detail-sync-status");
      if (status) status.textContent = site.catalogError ? "Não foi possível carregar os produtos do catálogo." : "Produto não encontrado.";
      mount.innerHTML = site.catalogError
        ? '<section class="empty-state"><h1>Não foi possível carregar os produtos.</h1><p>Verifique sua conexão com o catálogo e tente novamente.</p><a class="text-link" href="/products/">Voltar aos produtos ↗</a></section>'
        : '<section class="empty-state"><h1>Produto não encontrado.</h1><p>Este item não faz parte do catálogo atual.</p><a class="text-link" href="/products/">Voltar aos produtos ↗</a></section>';
      return;
    }
    const youtubeHelperReady = typeof window.J335YouTubeVideoId === "function";
    if (mount.dataset.renderedProductId === product.id
      && mount.dataset.youtubeHelperReady === String(youtubeHelperReady)) return;
    const status = document.getElementById("detail-sync-status");
    try {
      mount.innerHTML = detailMarkup(product);
    } catch (error) {
      console.error("Não foi possível apresentar os detalhes do produto.", error);
      mount.setAttribute("aria-busy", "false");
      if (status) status.textContent = "Não foi possível apresentar este produto. Tente novamente mais tarde.";
      mount.innerHTML = '<section class="empty-state"><h1>Não foi possível apresentar este produto.</h1><p>O catálogo foi carregado, mas ocorreu um erro ao preparar os detalhes.</p><a class="text-link" href="/products/">Voltar aos produtos ↗</a></section>';
      return;
    }
    mount.setAttribute("aria-busy", "false");
    updateRelativeProductTimes(mount);
    mount.dataset.renderedProductId = product.id;
    mount.dataset.youtubeHelperReady = String(youtubeHelperReady);
    if (status) status.textContent = "";
    updateProductShareMetadata(product);
    mount.querySelector("[data-video-cover]")?.addEventListener("error", (event) => {
      event.currentTarget.closest(".product-video-link")?.classList.add("is-fallback");
    }, { once: true });
    mount.querySelector("[data-share-product]")?.addEventListener("click", () => shareProduct(product));
    mount.querySelector("[data-copy-tiers]")?.addEventListener("click", () => copyProductTiers(product));
    setupProductRating(mount, product);
    mount.querySelector("[data-product-download]")?.addEventListener("click", () => {
      trackProductMetric(mount, product, "downloadCount").catch((error) => {
        console.error("Não foi possível contabilizar o clique de acesso ao produto.", error);
      });
    });
    if (!viewedProductIds.has(product.id)) {
      viewedProductIds.add(product.id);
      trackProductMetric(mount, product, "viewCount").catch((error) => {
        viewedProductIds.delete(product.id);
        console.error("Não foi possível contabilizar a visualização do produto.", error);
      });
    }
    setupProductGallery(mount);
  }

  function setupProductGallery(container) {
    const items = [...container.querySelectorAll("[data-gallery-index]")];
    if (!items.length) return;
    const track = container.querySelector("[data-gallery-track]");
    const dots = [...container.querySelectorAll("[data-gallery-dot]")];
    const count = container.querySelector("[data-gallery-count]");
    let activeSlide = 0;
    const updateCarouselState = () => {
      if (!track) return;
      activeSlide = Math.min(items.length - 1, Math.round(track.scrollLeft / track.clientWidth));
      dots.forEach((dot, index) => dot.setAttribute("aria-pressed", String(index === activeSlide)));
      if (count) count.textContent = `${activeSlide + 1} / ${items.length}`;
    };
    const goToSlide = (index) => {
      if (!track) return;
      activeSlide = (index + items.length) % items.length;
      track.scrollTo({
        left: activeSlide * track.clientWidth,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
      });
    };
    track?.addEventListener("scroll", updateCarouselState, { passive: true });
    container.querySelector("[data-carousel-prev]")?.addEventListener("click", () => goToSlide(activeSlide - 1));
    container.querySelector("[data-carousel-next]")?.addEventListener("click", () => goToSlide(activeSlide + 1));
    dots.forEach((dot, index) => dot.addEventListener("click", () => goToSlide(index)));
    track?.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goToSlide(activeSlide - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goToSlide(activeSlide + 1);
      }
    });
    let lightbox = document.getElementById("product-gallery-lightbox");
    if (!lightbox) {
      lightbox = document.createElement("div");
      lightbox.id = "product-gallery-lightbox";
      lightbox.className = "gallery-lightbox";
      lightbox.setAttribute("role", "dialog");
      lightbox.setAttribute("aria-modal", "true");
      lightbox.setAttribute("aria-hidden", "true");
      lightbox.innerHTML = '<button type="button" class="gallery-lightbox-close" data-gallery-close aria-label="Fechar galeria">×</button><button type="button" class="gallery-lightbox-nav gallery-lightbox-prev" data-gallery-prev aria-label="Imagem anterior">‹</button><img alt=""><button type="button" class="gallery-lightbox-nav gallery-lightbox-next" data-gallery-next aria-label="Próxima imagem">›</button>';
      document.body.append(lightbox);
    }
    const image = lightbox.querySelector("img");
    let current = 0;
    const show = (index) => {
      current = (index + items.length) % items.length;
      image.src = items[current].querySelector("img").src;
      image.alt = items[current].querySelector("img").alt;
      lightbox.classList.add("is-open");
      lightbox.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
    };
    const close = () => {
      lightbox.classList.remove("is-open");
      lightbox.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
    };
    items.forEach((item, index) => item.addEventListener("click", () => show(index)));
    lightbox.querySelector("[data-gallery-close]")?.addEventListener("click", close);
    lightbox.querySelector("[data-gallery-prev]")?.addEventListener("click", () => show(current - 1));
    lightbox.querySelector("[data-gallery-next]")?.addEventListener("click", () => show(current + 1));
    lightbox.addEventListener("click", (event) => {
      if (event.target === lightbox) close();
    });
    document.addEventListener("keydown", (event) => {
      if (!lightbox.classList.contains("is-open")) return;
      if (event.key === "Escape") close();
      if (event.key === "ArrowLeft") show(current - 1);
      if (event.key === "ArrowRight") show(current + 1);
    });
  }

  async function shareProduct(product) {
    const shareData = {
      title: `${product.name} — ${site.config.brand}`,
      text: product.shortDescription || product.description || `Confira ${product.name} no catálogo J335-STUDiOS.`,
      url: window.location.href
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        showToast("Link do produto compartilhado.");
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Não foi possível compartilhar o produto.", error);
          showToast("Não foi possível compartilhar. Tente copiar o endereço da página.");
        }
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(`${shareData.title}\n${shareData.text}\n${shareData.url}`);
      showToast("Nome e link do produto copiados.");
    } catch (error) {
      console.error("Não foi possível copiar o link do produto.", error);
      showToast("O compartilhamento não está disponível neste navegador.");
    }
  }

  function updateProductShareMetadata(product) {
    const title = `${product.name} — ${site.config.brand}`;
    const description = String(product.shortDescription || product.description || `Confira ${product.name} no catálogo J335-STUDiOS.`)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 200);
    const image = secureHttpsUrl(product.thumbnailUrl)
      || secureHttpsUrl(product.thumbnail)
      || secureHttpsUrl(product.coverUrl)
      || secureHttpsUrl(product.imageUrl)
      || new URL("/assets/images/studios.png", window.location.origin).href;
    const url = window.location.href;

    document.title = title;
    const descriptionMeta = document.head.querySelector('meta[name="description"]');
    descriptionMeta?.setAttribute("content", description);

    const tags = [
      ["property", "og:type", "website"],
      ["property", "og:site_name", site.config.brand],
      ["property", "og:title", title],
      ["property", "og:description", description],
      ["property", "og:image", image],
      ["property", "og:image:alt", `Miniatura de ${product.name}`],
      ["property", "og:url", url],
      ["name", "twitter:card", "summary_large_image"],
      ["name", "twitter:title", title],
      ["name", "twitter:description", description],
      ["name", "twitter:image", image],
      ["name", "twitter:image:alt", `Miniatura de ${product.name}`]
    ];
    tags.forEach(([attribute, key, content]) => {
      let meta = document.head.querySelector(`meta[${attribute}="${key}"]`);
      if (!meta) {
        meta = document.createElement("meta");
        meta.setAttribute(attribute, key);
        document.head.append(meta);
      }
      meta.setAttribute("content", content);
    });

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.append(canonical);
    }
    canonical.href = url;
  }

  async function copyProductTiers(product) {
    const text = [
      `${product.name} — capacidades de armazenamento`,
      ...product.tiers.map((tier) => `${tier.name}: ${tier.slots} espaços`)
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      showToast("Especificações copiadas.");
    } catch (error) {
      console.error("Não foi possível copiar as especificações.", error);
      showToast("A área de transferência não está disponível neste navegador.");
    }
  }

  function renderLicense() {
    const mount = document.getElementById("license-document");
    if (!mount) return;
    const sections = site.license.sections.map((section) => `
      <section id="${escapeHtml(section.id)}">
        <p class="eyebrow">${escapeHtml(section.label)}</p><h3>${escapeHtml(section.title)}</h3>
        ${section.text ? `<p>${escapeHtml(section.text)}</p>` : ""}
        ${section.list ? `<ul>${section.list.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : ""}
      </section>
    `).join("");
    mount.innerHTML = `
      <div class="document-heading"><span class="tag">VERSÃO 1.0</span><span>J335-STUDiOS / TERMOS</span></div>
      <h2>${escapeHtml(site.license.title)}</h2><p class="legal-lede">${escapeHtml(site.license.intro)}</p>${sections}
    `;
    const attribution = mount.querySelector("#attribution p:last-child");
    if (attribution) {
      attribution.innerHTML = 'Para solicitar autorização ou esclarecimentos, acesse a página de <a href="/support/">suporte</a>. Este protótipo apresenta o texto inicial da licença para revisão e não constitui aconselhamento jurídico.';
    }
  }

  async function copyLicense() {
    const content = [
      site.license.title,
      site.license.intro,
      ...site.license.sections.flatMap((section) => [
        section.title,
        ...(section.text ? [section.text] : []),
        ...(section.list || [])
      ])
    ].join("\n\n");
    try {
      await navigator.clipboard.writeText(content);
      showToast("Texto da licença copiado.");
    } catch (error) {
      console.error("Não foi possível copiar o texto da licença.", error);
      showToast("A área de transferência está indisponível. Selecione e copie o texto da licença manualmente.");
    }
  }

  function setupLicense() {
    renderLicense();
    document.querySelector("[data-copy-license]")?.addEventListener("click", copyLicense);
  }

  function setupSupportForm() {
    const form = document.getElementById("support-form");
    if (!form) return;
    const note = form.querySelector(".form-note");
    if (note) note.textContent = "Ao continuar, seu aplicativo de e-mail será aberto com a mensagem preenchida. Nada será enviado automaticamente.";
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const formData = new FormData(form);
      const topic = String(formData.get("topic") || "solicitação de suporte");
      const recipient = site.config.links.supportEmail;
      if (!recipient) {
        showToast("O endereço de suporte ainda não está configurado.");
        return;
      }
      const body = [
        `Nome: ${formData.get("name")}`,
        `E-mail para resposta: ${formData.get("email")}`,
        `Assunto: ${topic}`,
        "",
        String(formData.get("message") || "")
      ].join("\n");
      const query = new URLSearchParams({ subject: `[J335-STUDiOS] ${topic}`, body });
      window.location.href = `mailto:${encodeURIComponent(recipient)}?${query}`;
    });
  }

  function init() {
    setupNavigation();
    setupRevealAnimations();
    setupPrices();
    setupCatalog();
    setupProductDetails();
    setupLicense();
    setupSupportForm();
  }

  function setupRevealAnimations() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const elements = document.querySelectorAll(
      ".page-intro, .section-block, .featured-product, .principle-card, .technology-card, .resource-panel, .community-board, .detail-main-column > section, .product-gallery-item"
    );
    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        currentObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12 });
    elements.forEach((element) => {
      element.classList.add("reveal-on-scroll");
      observer.observe(element);
    });
  }

  window.addEventListener("j335:products-updated", () => {
    if (pageId === "product-details") setupProductDetails();
  });
  window.addEventListener("j335:youtube-helper-ready", () => setupProductDetails());
  window.addEventListener("j335:catalog-ready", () => {
    if (pageId === "product-details") setupProductDetails();
  });
  window.setInterval(() => updateRelativeProductTimes(), 60000);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
