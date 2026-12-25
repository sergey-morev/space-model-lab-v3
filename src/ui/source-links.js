// Writes "Source: ..." under a text. The list holds one source or several: [name, address, name, address, ...].
export function showSources(line, sources) {
  const parts = [sources.length > 2 ? "Sources: " : "Source: "];
  for (let i = 0; i < sources.length; i += 2) {
    const link = line.ownerDocument.createElement("a");
    [link.textContent, link.href, link.target, link.rel] = [sources[i], sources[i + 1], "_blank", "noopener"];
    parts.push(...(i ? ["; ", link] : [link]));
  }
  line.replaceChildren(...parts);
}
