import {
  connectFirebase,
  createReply,
  createReport,
  createSuggestion,
  createThread,
  getCommunityThreads,
  observeAuth,
  signInWithGoogle,
  signOut
} from "./services/firebase.js";
import { clearSkeleton, setSkeleton } from "./skeleton.js";

const $ = (selector) => document.querySelector(selector);
const status = $("#community-status");
const authControls = $("#community-auth-controls");
const feed = $("#community-feed");
const threadForm = $("#thread-form");
const suggestionForm = $("#suggestion-form");
let client;
let currentUser;
let hasLoadedFeed = false;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function showError(message, error) {
  console.error(message, error);
  status.textContent = `${message} ${error.message || "Tente novamente mais tarde."}`;
}

function displayDate(timestamp) {
  if (!timestamp?.toDate) return "Agora";
  return timestamp.toDate().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function updateAuthControls() {
  authControls.replaceChildren();
  if (currentUser) {
    const identity = document.createElement("span");
    identity.className = "form-note";
    identity.textContent = `Conectado como ${currentUser.displayName || currentUser.email || "membro"}.`;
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
  } else {
    const button = document.createElement("button");
    button.className = "google-button";
    button.type = "button";
    button.innerHTML = '<span class="google-g" aria-hidden="true">G</span> Entrar com Google para participar';
    button.addEventListener("click", async () => {
      try {
        await signInWithGoogle(client);
      } catch (error) {
        showError("Não foi possível entrar com Google.", error);
      }
    });
    authControls.append(button);
  }
  threadForm.hidden = !currentUser;
  suggestionForm.hidden = !currentUser;
}

function renderThreads(threads) {
  if (!threads.length) {
    feed.innerHTML = '<div class="empty-state">Ainda não há tópicos publicados. Entre para iniciar a conversa.</div>';
    return;
  }
  feed.innerHTML = threads.map((thread) => `
    <article class="thread-card">
      <div class="thread-meta"><span>${escapeHtml(thread.category || "Comunidade")} · ${escapeHtml(thread.authorName || "Membro")}</span><time>${escapeHtml(displayDate(thread.createdAt))}</time></div>
      <h3>${escapeHtml(thread.title)}</h3><p>${escapeHtml(thread.body)}</p>
      <div class="thread-actions"><span>${thread.replies.length} ${thread.replies.length === 1 ? "resposta" : "respostas"}</span>${currentUser ? `<button type="button" data-report-thread="${escapeHtml(thread.id)}">Denunciar</button>` : "<span>Entre para responder</span>"}</div>
      <div class="thread-replies">${thread.replies.map((reply) => `<div class="thread-reply"><strong>${escapeHtml(reply.authorName || "Membro")} · ${escapeHtml(displayDate(reply.createdAt))}</strong><p>${escapeHtml(reply.body)}</p></div>`).join("")}</div>
      ${currentUser ? `<form class="reply-form" data-reply-form="${escapeHtml(thread.id)}"><label class="sr-only" for="reply-${escapeHtml(thread.id)}">Sua resposta</label><input id="reply-${escapeHtml(thread.id)}" name="body" maxlength="1500" required placeholder="Escreva uma resposta…"><button type="submit">Responder</button></form>` : ""}
    </article>
  `).join("");
}

async function refreshFeed() {
  if (!hasLoadedFeed) setSkeleton(feed, "feed", 3);
  try {
    const threads = await getCommunityThreads(client);
    clearSkeleton(feed);
    hasLoadedFeed = true;
    renderThreads(threads);
  } catch (error) {
    clearSkeleton(feed);
    hasLoadedFeed = true;
    console.error("Não foi possível carregar as discussões.", error);
    feed.innerHTML = '<div class="empty-state">Não foi possível carregar as discussões. Confira as regras de leitura do Firestore e tente novamente.</div>';
    status.textContent = "Erro ao carregar a comunidade. Confira as regras do Firestore.";
  }
}

threadForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentUser || !threadForm.reportValidity()) return;
  const fields = new FormData(threadForm);
  try {
    await createThread(client, currentUser, {
      category: String(fields.get("category")),
      title: String(fields.get("title")).trim(),
      body: String(fields.get("body")).trim()
    });
    threadForm.reset();
    status.textContent = "Tópico publicado.";
    await refreshFeed();
  } catch (error) {
    showError("Não foi possível publicar o tópico.", error);
  }
});

suggestionForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentUser || !suggestionForm.reportValidity()) return;
  const fields = new FormData(suggestionForm);
  try {
    await createSuggestion(client, currentUser, {
      name: String(fields.get("name")).trim(),
      category: String(fields.get("category")),
      url: String(fields.get("url")).trim(),
      reason: String(fields.get("reason")).trim()
    });
    suggestionForm.reset();
    status.textContent = "Sugestão enviada à administração para análise.";
  } catch (error) {
    showError("Não foi possível enviar a sugestão.", error);
  }
});

feed.addEventListener("submit", async (event) => {
  const form = event.target.closest("[data-reply-form]");
  if (!form) return;
  event.preventDefault();
  if (!currentUser || !form.reportValidity()) return;
  const body = String(new FormData(form).get("body")).trim();
  try {
    await createReply(client, currentUser, form.dataset.replyForm, body);
    await refreshFeed();
  } catch (error) {
    showError("Não foi possível publicar a resposta.", error);
  }
});

feed.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-report-thread]");
  if (!button || !currentUser) return;
  const reason = window.prompt("Descreva brevemente por que deseja denunciar este tópico:");
  if (!reason?.trim()) return;
  if (reason.trim().length < 5 || reason.trim().length > 500) {
    status.textContent = "A justificativa deve ter entre 5 e 500 caracteres.";
    return;
  }
  try {
    await createReport(client, currentUser, button.dataset.reportThread, reason.trim());
    status.textContent = "Denúncia enviada para revisão.";
  } catch (error) {
    showError("Não foi possível enviar a denúncia.", error);
  }
});

async function initialize() {
  setSkeleton(feed, "feed", 3);
  status.textContent = "Carregando discussões…";
  try {
    client = await connectFirebase();
    if (!client) {
      clearSkeleton(feed);
      status.textContent = "Comunidade desativada: configure o Firebase em js/firebase-config.js para habilitar login e discussões.";
      feed.innerHTML = '<div class="empty-state">Configure o Firebase para carregar tópicos. A leitura será pública quando a integração estiver ativa.</div>';
      return;
    }
    status.textContent = "Comunidade conectada. A leitura é pública; entre com Google para participar.";
    await refreshFeed();
    observeAuth(client, (user) => {
      currentUser = user;
      updateAuthControls();
      refreshFeed();
    }, (error) => showError("Não foi possível verificar sua sessão.", error));
  } catch (error) {
    clearSkeleton(feed);
    showError("Não foi possível conectar ao Firebase.", error);
  }
}

initialize();
