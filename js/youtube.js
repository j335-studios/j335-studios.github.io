export function youtubeVideoId(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:") return "";

    let id = "";
    if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)) {
      id = url.pathname === "/watch"
        ? url.searchParams.get("v") || ""
        : url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1] || "";
    } else if (["youtu.be", "www.youtu.be"].includes(url.hostname)) {
      id = url.pathname.split("/").filter(Boolean)[0] || "";
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : "";
  } catch {
    return "";
  }
}
