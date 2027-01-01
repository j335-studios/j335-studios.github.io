import { firebaseConfig, firebaseSdkVersion } from "../firebase-config.js";

let clientPromise;

export async function connectFirebase() {
  const configured = ["apiKey", "authDomain", "projectId", "appId"]
    .every((key) => typeof firebaseConfig[key] === "string" && firebaseConfig[key].trim());
  if (!configured) return null;
  if (clientPromise) return clientPromise;

  clientPromise = (async () => {
    const base = `https://www.gstatic.com/firebasejs/${firebaseSdkVersion}`;
    const [appSdk, authSdk, firestoreSdk] = await Promise.all([
      import(`${base}/firebase-app.js`),
      import(`${base}/firebase-auth.js`),
      import(`${base}/firebase-firestore.js`)
    ]);
    const app = appSdk.getApps().find((item) => item.name === "j335-web")
      || appSdk.initializeApp(firebaseConfig, "j335-web");
    return {
      app,
      auth: authSdk.getAuth(app),
      db: firestoreSdk.getFirestore(app),
      authSdk,
      firestoreSdk
    };
  })().catch((error) => {
    clientPromise = undefined;
    throw error;
  });
  return clientPromise;
}

export function signInWithGoogle(client) {
  const provider = new client.authSdk.GoogleAuthProvider();
  return client.authSdk.signInWithPopup(client.auth, provider).catch((error) => {
    if (["auth/popup-blocked", "auth/operation-not-supported-in-this-environment"].includes(error.code)) {
      return client.authSdk.signInWithRedirect(client.auth, provider);
    }
    throw error;
  });
}

export function observeAuth(client, callback, onError) {
  return client.authSdk.onAuthStateChanged(client.auth, callback, onError);
}

export function signOut(client) {
  return client.authSdk.signOut(client.auth);
}

export async function userIsAdmin(user) {
  const token = await user.getIdTokenResult();
  return token.claims.admin === true;
}

export async function getPublishedProducts(client) {
  const sdk = client.firestoreSdk;
  const result = await sdk.getDocs(sdk.query(
    sdk.collection(client.db, "products"),
    sdk.where("status", "==", "publicado")
  ));
  return result.docs.map((snapshot) => ({ id: snapshot.id, ...snapshot.data() }));
}

export async function incrementProductMetric(client, productId, metric) {
  if (!["viewCount", "downloadCount"].includes(metric)) {
    throw new Error("Métrica de produto inválida.");
  }

  const sdk = client.firestoreSdk;
  const productRef = sdk.doc(client.db, "products", productId);
  return sdk.runTransaction(client.db, async (transaction) => {
    const product = await transaction.get(productRef);
    if (!product.exists() || product.data().status !== "publicado") {
      throw new Error("O produto não está disponível para contabilização.");
    }

    const currentCount = product.data()[metric] ?? 0;
    if (!Number.isSafeInteger(currentCount) || currentCount < 0 || currentCount >= 2147483647) {
      throw new Error(`A métrica ${metric} do produto é inválida.`);
    }
    const nextCount = currentCount + 1;
    transaction.update(productRef, { [metric]: nextCount });
    return nextCount;
  });
}

export async function getProductRating(client, productId, userId) {
  if (!userId) throw new Error("É necessário informar a conta para consultar a avaliação.");
  const sdk = client.firestoreSdk;
  const ratingRef = sdk.doc(client.db, "products", productId, "ratings", userId);
  const rating = await sdk.getDoc(ratingRef);
  return rating.exists() ? rating.data().rating : null;
}

export async function submitProductRating(client, user, productId, rating) {
  if (!user?.uid) throw new Error("Entre com uma conta Google para avaliar.");
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error("A avaliação deve ser um número inteiro entre 1 e 5.");
  }

  const sdk = client.firestoreSdk;
  const productRef = sdk.doc(client.db, "products", productId);
  const ratingRef = sdk.doc(client.db, "products", productId, "ratings", user.uid);
  return sdk.runTransaction(client.db, async (transaction) => {
    const product = await transaction.get(productRef);
    const previousRating = await transaction.get(ratingRef);
    if (!product.exists() || product.data().status !== "publicado") {
      throw new Error("O produto não está disponível para avaliação.");
    }

    const productData = product.data();
    const oldRating = previousRating.exists() ? previousRating.data().rating : 0;
    const ratingTotal = productData.ratingTotal ?? 0;
    const ratingCount = productData.ratingCount ?? 0;
    if (!Number.isSafeInteger(ratingTotal) || ratingTotal < 0
      || !Number.isSafeInteger(ratingCount) || ratingCount < 0
      || ratingCount >= 2147483647
      || ratingTotal < ratingCount
      || ratingTotal > ratingCount * 5
      || (previousRating.exists() && (!Number.isInteger(oldRating) || oldRating < 1 || oldRating > 5))) {
      throw new Error("As métricas de avaliação deste produto são inválidas.");
    }
    if (previousRating.exists() && oldRating === rating) {
      return { ratingTotal, ratingCount, userRating: rating };
    }

    transaction.set(ratingRef, {
      rating,
      createdAt: previousRating.exists() ? previousRating.data().createdAt : sdk.serverTimestamp(),
      updatedAt: sdk.serverTimestamp()
    });
    const nextRatingTotal = ratingTotal - oldRating + rating;
    const nextRatingCount = ratingCount + (previousRating.exists() ? 0 : 1);
    transaction.update(productRef, {
      ratingTotal: nextRatingTotal,
      ratingCount: nextRatingCount
    });
    return {
      ratingTotal: nextRatingTotal,
      ratingCount: nextRatingCount,
      userRating: rating
    };
  });
}

export async function getAdminProducts(client) {
  const sdk = client.firestoreSdk;
  const result = await sdk.getDocs(sdk.query(
    sdk.collection(client.db, "products"),
    sdk.orderBy("updatedAt", "desc")
  ));
  return result.docs.map((snapshot) => ({ id: snapshot.id, ...snapshot.data() }));
}

export async function saveProduct(client, id, fields, createdBy, originalId = "") {
  const sdk = client.firestoreSdk;
  const reference = sdk.doc(client.db, "products", id);
  const current = await sdk.getDoc(reference);
  if (originalId && (originalId !== id || !current.exists())) {
    throw new Error("O produto em edição não existe mais. Atualize a lista antes de tentar novamente.");
  }
  if (!originalId && current.exists()) {
    throw new Error("Já existe um produto com esse identificador. Escolha outro ou edite o item existente.");
  }
  await sdk.setDoc(reference, {
    ...fields,
    ...(current.exists() ? {} : {
      createdBy,
      createdAt: sdk.serverTimestamp()
    }),
    updatedAt: sdk.serverTimestamp()
  }, { merge: true });
}

export function deleteProduct(client, id) {
  return client.firestoreSdk.deleteDoc(
    client.firestoreSdk.doc(client.db, "products", id)
  );
}

export async function getCommunityThreads(client) {
  const sdk = client.firestoreSdk;
  const result = await sdk.getDocs(sdk.query(
    sdk.collection(client.db, "threads"),
    sdk.where("status", "==", "publicado"),
    sdk.orderBy("createdAt", "desc"),
    sdk.limit(30)
  ));
  return Promise.all(result.docs.map(async (snapshot) => {
    const replies = await sdk.getDocs(sdk.query(
      sdk.collection(client.db, "threads", snapshot.id, "replies"),
      sdk.orderBy("createdAt", "asc")
    ));
    return {
      id: snapshot.id,
      ...snapshot.data(),
      replies: replies.docs.map((reply) => ({ id: reply.id, ...reply.data() }))
    };
  }));
}

export function createThread(client, user, fields) {
  const sdk = client.firestoreSdk;
  return sdk.addDoc(sdk.collection(client.db, "threads"), {
    ...fields,
    authorUid: user.uid,
    authorName: user.displayName || "Membro da comunidade",
    status: "publicado",
    createdAt: sdk.serverTimestamp()
  });
}

export function createReply(client, user, threadId, body) {
  const sdk = client.firestoreSdk;
  return sdk.addDoc(sdk.collection(client.db, "threads", threadId, "replies"), {
    body,
    authorUid: user.uid,
    authorName: user.displayName || "Membro da comunidade",
    createdAt: sdk.serverTimestamp()
  });
}

export function createSuggestion(client, user, fields) {
  const sdk = client.firestoreSdk;
  return sdk.addDoc(sdk.collection(client.db, "suggestions"), {
    ...fields,
    createdBy: user.uid,
    authorName: user.displayName || "Membro da comunidade",
    status: "novo",
    createdAt: sdk.serverTimestamp()
  });
}

export function createReport(client, user, threadId, reason) {
  const sdk = client.firestoreSdk;
  return sdk.addDoc(sdk.collection(client.db, "reports"), {
    threadId,
    reason,
    reporterUid: user.uid,
    status: "novo",
    createdAt: sdk.serverTimestamp()
  });
}

export async function getAdminSuggestions(client) {
  const sdk = client.firestoreSdk;
  const result = await sdk.getDocs(sdk.query(
    sdk.collection(client.db, "suggestions"),
    sdk.where("status", "==", "novo"),
    sdk.orderBy("createdAt", "desc")
  ));
  return result.docs.map((snapshot) => ({ id: snapshot.id, ...snapshot.data() }));
}

export async function getAdminReports(client) {
  const sdk = client.firestoreSdk;
  const result = await sdk.getDocs(sdk.query(
    sdk.collection(client.db, "reports"),
    sdk.where("status", "==", "novo"),
    sdk.orderBy("createdAt", "desc")
  ));
  return result.docs.map((snapshot) => ({ id: snapshot.id, ...snapshot.data() }));
}

export async function getAdminThreads(client) {
  const sdk = client.firestoreSdk;
  const result = await sdk.getDocs(sdk.query(
    sdk.collection(client.db, "threads"),
    sdk.orderBy("createdAt", "desc"),
    sdk.limit(50)
  ));
  return result.docs.map((snapshot) => ({ id: snapshot.id, ...snapshot.data() }));
}

export function markSuggestionReviewed(client, id) {
  const sdk = client.firestoreSdk;
  return sdk.updateDoc(sdk.doc(client.db, "suggestions", id), { status: "analisado" });
}

export function setThreadStatus(client, id, status) {
  const sdk = client.firestoreSdk;
  return sdk.updateDoc(sdk.doc(client.db, "threads", id), {
    status,
    updatedAt: sdk.serverTimestamp()
  });
}

export function setReportReviewed(client, id) {
  const sdk = client.firestoreSdk;
  return sdk.updateDoc(sdk.doc(client.db, "reports", id), { status: "analisado" });
}
