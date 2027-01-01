import {
  connectFirebase,
  observeAuth,
  signInWithGoogle,
  signOut
} from "./services/firebase.js";
import { clearSkeleton, setSkeleton } from "./skeleton.js";

const panel = document.getElementById("account-panel");
const status = document.getElementById("account-status");

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function showError(message, error) {
  console.error(message, error);
  status.textContent = `${message} ${error.message || "Tente novamente."}`;
}

function renderSignedOut() {
  clearSkeleton(panel);
  panel.innerHTML = `
    <div class="account-profile">
      <div class="avatar-placeholder" aria-hidden="true">?</div>
      <h2>Visitante</h2><p>Entre com Google para autenticar sua conta.</p>
      <button class="google-button" type="button" data-google-signin><span class="google-g" aria-hidden="true">G</span> Entrar com Google</button>
    </div>
    <div class="account-columns">
      <article class="account-card"><p class="eyebrow">COMPRAS</p><h3>Seus produtos</h3><p>Compras e downloads ainda não estão conectados. O login não concede acesso a produtos pagos.</p><a class="text-link" href="products.html">Ver produtos ↗</a></article>
      <article class="account-card"><p class="eyebrow">CONTA</p><h3>Autenticação Firebase</h3><p>Use sua conta Google. O J335-STUDiOS não recebe nem armazena sua senha.</p></article>
    </div>
  `;
}

function renderSignedIn(user) {
  clearSkeleton(panel);
  const name = user.displayName || user.email || "Conta Google";
  const initial = Array.from(name.trim())[0]?.toLocaleUpperCase() || "U";
  const lastSignIn = user.metadata.lastSignInTime
    ? new Date(user.metadata.lastSignInTime).toLocaleString("pt-BR")
    : "Não informado";
  panel.innerHTML = `
    <div class="account-profile">
      <div class="avatar-placeholder" aria-hidden="true">${escapeHtml(initial)}</div>
      <p class="eyebrow">SESSÃO FIREBASE AUTHENTICATION</p>
      <h2>${escapeHtml(name)}</h2><p>${escapeHtml(user.email || "E-mail não disponível")}</p>
      <button class="button button-outline" type="button" data-google-signout>Sair da conta</button>
    </div>
    <div class="account-columns">
      <article class="account-card"><p class="eyebrow">COMPRAS E DOWNLOADS</p><h3>Nenhuma compra verificada</h3><p>Este site ainda não integra pagamentos, licenças ou entrega de arquivos. Entrar não libera downloads.</p><a class="text-link" href="products.html">Ver catálogo ↗</a></article>
      <article class="account-card"><p class="eyebrow">SESSÃO</p><h3>Conta autenticada</h3><p>Último acesso: ${escapeHtml(lastSignIn)}</p></article>
    </div>
  `;
}

async function initialize() {
  setSkeleton(panel, "profile");
  status.textContent = "Carregando sua sessão…";
  try {
    const client = await connectFirebase();
    if (!client) {
      clearSkeleton(panel);
      status.textContent = "Firebase não configurado. Confira js/firebase-config.js para habilitar o login.";
      panel.innerHTML = '<div class="empty-state">O login Google ficará disponível após configurar o Firebase Authentication.</div>';
      return;
    }

    status.textContent = "Conectando ao Firebase Authentication…";
    panel.addEventListener("click", async (event) => {
      const signInButton = event.target.closest("[data-google-signin]");
      const signOutButton = event.target.closest("[data-google-signout]");
      try {
        if (signInButton) {
          await signInWithGoogle(client);
        } else if (signOutButton) {
          await signOut(client);
        }
      } catch (error) {
        showError(signInButton ? "Não foi possível entrar com Google." : "Não foi possível sair da conta.", error);
      }
    });

    observeAuth(client, (user) => {
      if (user) {
        status.textContent = "Login realizado pelo Firebase Authentication.";
        renderSignedIn(user);
      } else {
        status.textContent = "Você não está conectado.";
        renderSignedOut();
      }
    }, (error) => showError("Não foi possível verificar sua sessão.", error));
  } catch (error) {
    clearSkeleton(panel);
    showError("Não foi possível conectar ao Firebase Authentication.", error);
    panel.innerHTML = '<div class="empty-state">Confira a configuração e os domínios autorizados do Firebase.</div>';
  }
}

initialize();
