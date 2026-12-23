// When the running copy of the page was put on the site, and whether the site has a newer one by now.
// Browsers keep files for a while, so right after an update a phone may still run the page of before.
const FILE = new URL("../main.js", import.meta.url);

const dateOf = async (load, cache) => {
  const date = Date.parse((await load(FILE, { cache })).headers.get("last-modified") ?? "");
  return Number.isNaN(date) ? null : date;
};

// force-cache asks the memory of the browser, where the running copy came from; no-store asks the site.
export async function readVersion(load = fetch) {
  const [running, latest] = await Promise.all(["force-cache", "no-store"].map((cache) => dateOf(load, cache).catch(() => null)));
  return { running, latest };
}

export function versionText({ running, latest }, timeZone) {
  if (running === null) return "";
  const date = new Date(running).toLocaleString("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone });
  return `Page of ${date}.${latest > running ? " The site has a newer one: reload, or come back in ten minutes." : ""}`;
}
