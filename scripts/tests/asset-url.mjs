// In Node, provide the URL string that Vite normally exports for a ?url import.
export async function load(url, context, nextLoad) {
  if (!url.endsWith('?url')) return nextLoad(url, context);
  return { format: 'module', shortCircuit: true, source: `export default ${JSON.stringify(url.slice(0, -4))};` };
}
