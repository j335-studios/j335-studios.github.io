import {
  connectFirebase,
  deleteProduct,
  getAdminProducts,
  getAdminReports,
  getAdminSuggestions,
  getAdminThreads,
  markSuggestionReviewed,
  observeAuth,
  saveProduct,
  setReportReviewed,
  setThreadStatus,
  signInWithGoogle,
  signOut,
  userIsAdmin
} from "./services/firebase.js";
import { youtubeVideoId } from "./youtube.js";
import { clearSkeleton, setSkeleton } from "./skeleton.js";

const $ = (selector) => document.querySelector(selector);
const status = $("#admin-status");
const title = $("#admin-auth-title");
const authControls = $("#admin-auth-controls");
const dashboard = $("#admin-dashboard");
const productForm = $("#admin-product-form");
const productList = $("#admin-product-list");
let client;
let currentUser;
let products = [];
let hasLoadedAdminData = false;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function showError(message, error) {
  console.error(message, error);
  status.textContent = `${message} ${error.message || "Tente novamente."}`;
}

function bindTabs() {
  document.querySelectorAll("[data-admin-tab]").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll("[data-admin-tab]").forEach((item) => {
        const active = item === tab;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-selected", String(active));
      });
      document.querySelectorAll(".admin-section").forEach((section) => {
        section.hidden = section.id !== tab.dataset.adminTab;
      });
    });
  });
}

function updateAuthControls(isAdmin) {
  authControls.replaceChildren();
  if (!currentUser) {
    title.textContent = "Conexão protegida";
    dashboard.hidden = true;
    const button = document.createElement("button");
    button.className = "google-button";
    button.type = "button";
    button.innerHTML = '<span class="google-g" aria-hidden="true">G</span> Entrar com Google';
    button.addEventListener("click", async () => {
      try {
        await signInWithGoogle(client);
      } catch (error) {
        showError("Não foi possível entrar com Google.", error);
      }
    });
    authControls.append(button);
    return;
  }

  const identity = document.createElement("span");
  identity.className = "form-note";
  identity.textContent = currentUser.displayName || currentUser.email || "Conta conectada";
  const button = document.createElement("button");
  button.className = "button button-quiet";
  button.type = "button";
  button.textContent = "Sair";
  button.addEventListener("click", async () => {
    try {
      await signOut(client);
    } catch (error) {
      showError("Não foi possível encerrar a sessão.", error);
    }
  });
  authControls.append(identity, button);
  if (!isAdmin) {
    title.textContent = "Acesso administrativo não autorizado";
    status.textContent = "Esta conta não tem a permissão administrativa definida no Firebase.";
    dashboard.hidden = true;
    return;
  }
  title.textContent = "Acesso administrativo autorizado";
  status.textContent = "Sessão protegida pelo Firebase Authentication e pelas regras do Firestore.";
  dashboard.hidden = false;
  loadAdminData();
}

function formValues(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function resetProductForm() {
  productForm.reset();
  $("#product-original-id").value = "";
  $("#product-id").disabled = false;
  $("#product-price").value = "0";
  $("#product-form-heading").textContent = "Cadastrar produto";
  productForm.querySelector(".form-heading .eyebrow").textContent = "NOVO ITEM";
}

function editProduct(product) {
  $("#product-original-id").value = product.id;
  $("#product-name").value = product.name || "";
  $("#product-id").value = product.id;
  $("#product-id").disabled = true;
  $("#product-category").value = product.category || "Utilitários";
  $("#product-status").value = product.status || "rascunho";
  $("#product-image-url").value = product.imageUrl || (product.image?.startsWith("https://") ? product.image : "");
  $("#product-cover-url").value = product.coverUrl || product.imageUrl || "";
  $("#product-thumbnail-url").value = product.thumbnailUrl || "";
  $("#product-gallery-urls").value = Array.isArray(product.galleryUrls) ? product.galleryUrls.join("\n") : "";
  $("#product-package-url").value = product.packageUrl || "";
  $("#product-accent-color").value = product.accentColor || "";
  $("#product-readme-markdown").value = product.readmeMarkdown || "";
  $("#product-version").value = product.version || "";
  $("#product-compatibility").value = product.compatibility || "";
  $("#product-price").value = String(product.price ?? 0);
  $("#product-external-url").value = product.externalUrl || "";
  $("#product-youtube-url").value = product.youtubeUrl || "";
  $("#product-documentation-url").value = product.documentationUrl || "";
  $("#product-description").value = product.description || "";
  $("#product-features").value = Array.isArray(product.features) ? product.features.join("\n") : "";
  $("#product-installation").value = product.installation || "";
  $("#product-changelog").value = product.changelog || "";
  $("#product-form-heading").textContent = "Editar produto";
  productForm.querySelector(".form-heading .eyebrow").textContent = "EDIÇÃO";
  productForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderProducts() {
  productList.innerHTML = products.length ? products.map((product) => `
    <article class="admin-record">
      <div class="admin-record-head"><div><h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.category)} · ${escapeHtml(product.id)}</p></div><span class="record-status">${escapeHtml(product.status)}</span></div>
      <p>${escapeHtml(product.description)}</p>
      <div class="admin-record-actions"><button type="button" data-edit-product="${escapeHtml(product.id)}">Editar</button><button type="button" data-delete-product="${escapeHtml(product.id)}">Excluir</button></div>
    </article>
  `).join("") : '<div class="empty-state">Nenhum produto cadastrado no Firebase.</div>';
}

function renderSuggestions(suggestions) {
  const list = $("#admin-suggestion-list");
  list.innerHTML = suggestions.length ? suggestions.map((item) => `
    <article class="admin-record"><div class="admin-record-head"><div><h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.category)} · ${escapeHtml(item.authorName)}</p></div><span class="record-status">Nova</span></div>
    <p>${escapeHtml(item.reason)}</p>${item.url ? `<p><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">Abrir referência ↗</a></p>` : ""}
    <div class="admin-record-actions"><button type="button" data-review-suggestion="${escapeHtml(item.id)}">Marcar como analisada</button></div></article>
  `).join("") : '<div class="empty-state">Não há sugestões pendentes.</div>';
}

function renderModeration(reports, threads) {
  const threadMap = new Map(threads.map((thread) => [thread.id, thread]));
  const reportList = $("#admin-report-list");
  reportList.innerHTML = reports.length ? `<p class="eyebrow">DENÚNCIAS PENDENTES</p>${reports.map((report) => {
    const reportedThread = threadMap.get(report.threadId);
    return `<article class="admin-record"><div class="admin-record-head"><div><h3>${escapeHtml(reportedThread?.title || "Tópico removido ou indisponível")}</h3><p>Denúncia de usuário ${escapeHtml(report.reporterUid)}</p></div><span class="record-status">Nova</span></div><p>${escapeHtml(report.reason)}</p><div class="admin-record-actions">${reportedThread?.status === "publicado" ? `<button type="button" data-hide-thread="${escapeHtml(reportedThread.id)}">Ocultar tópico</button>` : ""}<button type="button" data-review-report="${escapeHtml(report.id)}">Marcar como analisada</button></div></article>`;
  }).join("")}` : '<div class="empty-state">Não há denúncias pendentes.</div>';

  const threadList = $("#admin-thread-list");
  threadList.innerHTML = threads.length ? `<p class="eyebrow">TÓPICOS RECENTES</p>${threads.map((thread) => `
    <article class="admin-record"><div class="admin-record-head"><div><h3>${escapeHtml(thread.title)}</h3><p>${escapeHtml(thread.authorName)} · ${escapeHtml(thread.category)}</p></div><span class="record-status">${escapeHtml(thread.status)}</span></div>
    ${thread.status === "publicado" ? `<div class="admin-record-actions"><button type="button" data-hide-thread="${escapeHtml(thread.id)}">Ocultar tópico</button></div>` : `<div class="admin-record-actions"><button type="button" data-show-thread="${escapeHtml(thread.id)}">Republicar tópico</button></div>`}</article>
  `).join("")}` : '<div class="empty-state">Não há tópicos cadastrados.</div>';
}

async function loadAdminData() {
  if (!hasLoadedAdminData) {
    setSkeleton(productList, "list", 3);
    setSkeleton($("#admin-suggestion-list"), "list", 2);
    setSkeleton($("#admin-report-list"), "list", 2);
    setSkeleton($("#admin-thread-list"), "list", 2);
    setSkeleton($("#admin-stats"), "stats", 3);
  }
  try {
    [products] = await Promise.all([getAdminProducts(client)]);
    renderProducts();
    const [suggestions, reports, threads] = await Promise.all([
      getAdminSuggestions(client),
      getAdminReports(client),
      getAdminThreads(client)
    ]);
    renderSuggestions(suggestions);
    renderModeration(reports, threads);
    $("#admin-stats").innerHTML = `
      <div class="admin-stat"><strong>${products.filter((product) => product.status === "publicado").length}</strong><span>Produtos publicados</span></div>
      <div class="admin-stat"><strong>${suggestions.length}</strong><span>Sugestões pendentes</span></div>
      <div class="admin-stat"><strong>${reports.length}</strong><span>Denúncias pendentes</span></div>
    `;
    hasLoadedAdminData = true;
    [productList, $("#admin-suggestion-list"), $("#admin-report-list"), $("#admin-thread-list"), $("#admin-stats")]
      .forEach(clearSkeleton);
  } catch (error) {
    [productList, $("#admin-suggestion-list"), $("#admin-report-list"), $("#admin-thread-list"), $("#admin-stats")]
      .forEach(clearSkeleton);
    showError("Não foi possível carregar os dados administrativos.", error);
  }
}

productForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentUser || !productForm.reportValidity()) return;
  const values = formValues(productForm);
  const externalUrl = String(values.externalUrl).trim();
  if (externalUrl && !externalUrl.startsWith("https://")) {
    status.textContent = "O link externo precisa usar HTTPS.";
    $("#product-external-url").focus();
    return;
  }
  const youtubeUrl = String(values.youtubeUrl).trim();
  if (youtubeUrl && !youtubeVideoId(youtubeUrl)) {
    status.textContent = "Informe um link HTTPS válido de um vídeo do YouTube.";
    $("#product-youtube-url").focus();
    return;
  }
  const documentationUrl = String(values.documentationUrl).trim();
  if (documentationUrl && !documentationUrl.startsWith("https://")) {
    status.textContent = "O link de documentação precisa usar HTTPS.";
    $("#product-documentation-url").focus();
    return;
  }
  const imageUrl = String(values.imageUrl).trim();
  if (imageUrl && !imageUrl.startsWith("https://")) {
    status.textContent = "O link da imagem precisa usar HTTPS.";
    $("#product-image-url").focus();
    return;
  }
  for (const [field, fieldId, label] of [
    ["coverUrl", "product-cover-url", "Imagem de capa"],
    ["thumbnailUrl", "product-thumbnail-url", "Miniatura do pacote"],
    ["packageUrl", "product-package-url", "Pacote"]
  ]) {
    const url = String(values[field] || "").trim();
    if (url && !url.startsWith("https://")) {
      status.textContent = `O campo "${label}" precisa usar HTTPS.`;
      document.getElementById(fieldId)?.focus();
      return;
    }
  }
  const galleryUrls = String(values.galleryUrls).split(/\r?\n/).map((url) => url.trim()).filter(Boolean);
  if (galleryUrls.length > 8) {
    status.textContent = "A galeria pode ter no máximo 8 imagens.";
    $("#product-gallery-urls").focus();
    return;
  }
  if (galleryUrls.some((url) => !url.startsWith("https://"))) {
    status.textContent = "Todos os links da galeria precisam usar HTTPS.";
    $("#product-gallery-urls").focus();
    return;
  }
  const accentColor = String(values.accentColor).trim();
  if (accentColor && !/^#[0-9A-Fa-f]{6}$/.test(accentColor)) {
    status.textContent = "Informe a cor no formato hexadecimal, por exemplo #ff2020.";
    $("#product-accent-color").focus();
    return;
  }
  const id = String(values.originalId || values.id || "").trim();
  const features = String(values.features).split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
  if (features.length > 20) {
    status.textContent = "Informe no máximo 20 recursos.";
    $("#product-features").focus();
    return;
  }
  try {
    await saveProduct(client, id, {
      name: String(values.name).trim(),
      category: String(values.category),
      status: String(values.status),
      imageUrl,
      coverUrl: String(values.coverUrl).trim(),
      thumbnailUrl: String(values.thumbnailUrl).trim(),
      galleryUrls,
      packageUrl: String(values.packageUrl).trim(),
      accentColor,
      readmeMarkdown: String(values.readmeMarkdown).trim(),
      version: String(values.version).trim(),
      compatibility: String(values.compatibility).trim() || "A confirmar",
      price: Number(values.price),
      externalUrl,
      youtubeUrl,
      documentationUrl,
      description: String(values.description).trim(),
      features,
      installation: String(values.installation).trim(),
      changelog: String(values.changelog).trim()
    }, currentUser.uid, String(values.originalId || ""));
    resetProductForm();
    status.textContent = "Produto salvo no catálogo do Firebase.";
    await loadAdminData();
  } catch (error) {
    showError("Não foi possível salvar o produto.", error);
  }
});

productList.addEventListener("click", async (event) => {
  const editButton = event.target.closest("[data-edit-product]");
  if (editButton) {
    const product = products.find((item) => item.id === editButton.dataset.editProduct);
    if (product) editProduct(product);
    return;
  }
  const deleteButton = event.target.closest("[data-delete-product]");
  if (!deleteButton || !window.confirm("Excluir este produto do catálogo?")) return;
  try {
    await deleteProduct(client, deleteButton.dataset.deleteProduct);
    status.textContent = "Produto excluído.";
    await loadAdminData();
  } catch (error) {
    showError("Não foi possível excluir o produto.", error);
  }
});

$("#admin-dashboard").addEventListener("click", async (event) => {
  const target = event.target;
  const suggestion = target.closest("[data-review-suggestion]");
  const report = target.closest("[data-review-report]");
  const hideThread = target.closest("[data-hide-thread]");
  const showThread = target.closest("[data-show-thread]");
  try {
    if (suggestion) await markSuggestionReviewed(client, suggestion.dataset.reviewSuggestion);
    else if (report) await setReportReviewed(client, report.dataset.reviewReport);
    else if (hideThread) await setThreadStatus(client, hideThread.dataset.hideThread, "oculto");
    else if (showThread) await setThreadStatus(client, showThread.dataset.showThread, "publicado");
    else return;
    status.textContent = "Alteração administrativa salva.";
    await loadAdminData();
  } catch (error) {
    showError("Não foi possível concluir a ação administrativa.", error);
  }
});

document.querySelector("[data-reset-product]").addEventListener("click", resetProductForm);

bindTabs();

async function initialize() {
  try {
    client = await connectFirebase();
    if (!client) {
      title.textContent = "Firebase não configurado";
      status.textContent = "Preencha a configuração pública do Firebase em js/firebase-config.js para habilitar o painel.";
      authControls.replaceChildren();
      return;
    }
    status.textContent = "Verificando a sessão e a permissão administrativa…";
    observeAuth(client, async (user) => {
      currentUser = user;
      if (!user) {
        updateAuthControls(false);
        status.textContent = "Entre com a conta que recebeu a permissão administrativa.";
        return;
      }
      try {
        updateAuthControls(await userIsAdmin(user));
      } catch (error) {
        showError("Não foi possível verificar a permissão administrativa.", error);
      }
    }, (error) => showError("Não foi possível verificar sua sessão.", error));
  } catch (error) {
    showError("Não foi possível conectar ao Firebase.", error);
  }
}

initialize();
