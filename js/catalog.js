import { connectFirebase, getPublishedProducts } from "./services/firebase.js?v=product-metrics-1";
import { clearSkeleton, setSkeleton } from "./skeleton.js";

const status = document.getElementById("catalog-sync-status");

function finishCatalogLoad(error = false) {
  window.J335.catalogReady = true;
  window.J335.catalogError = error;
  window.dispatchEvent(new Event("j335:catalog-ready"));
}

async function loadCatalog() {
  setSkeleton(status, "inline", 1);
  try {
    const client = await connectFirebase();
    if (!client) {
      clearSkeleton(status);
      if (status) status.textContent = "";
      finishCatalogLoad();
      return;
    }

    const published = await getPublishedProducts(client);
    const products = published.map((product) => {
      const existing = window.J335.products.find((item) => item.id === product.id);
      return {
        ...existing,
        ...product,
        status: "Publicado",
        shortDescription: product.description || "",
        developer: "J335-STUDiOS",
        image: product.imageUrl || product.image || existing?.image || "",
        thumbnail: product.thumbnailUrl || product.coverUrl || product.imageUrl || product.image || "",
        features: Array.isArray(product.features) && product.features.length ? product.features : (existing?.features || []),
        tiers: existing?.tiers || []
      };
    });
    const publishedIds = new Set(products.map((product) => product.id));
    window.J335.products = window.J335.products.filter((product) => !publishedIds.has(product.id));
    window.J335.products.push(...products);
    finishCatalogLoad();
    window.dispatchEvent(new Event("j335:products-updated"));
    clearSkeleton(status);
    if (status) status.textContent = "Catálogo atualizado com os produtos publicados.";
  } catch (error) {
    console.error("Não foi possível sincronizar o catálogo com o Firebase.", error);
    clearSkeleton(status);
    finishCatalogLoad(true);
    if (status) status.textContent = "Não foi possível atualizar o catálogo conectado. Confira a configuração do Firebase e as regras de leitura.";
  }
}

loadCatalog();
