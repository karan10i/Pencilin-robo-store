// Runs before the app. The trial keeps nothing in the browser and asks nothing from the network.

/** Like localStorage, but gone on reload. It also works where a sandbox forbids the real one. */
class MemoryStorage implements Storage {
  private values = new Map<string, string>();
  get length() {
    return this.values.size;
  }
  key = (n: number) => [...this.values.keys()][n] ?? null;
  getItem = (name: string) => this.values.get(name) ?? null;
  setItem = (name: string, value: string) => void this.values.set(name, String(value));
  removeItem = (name: string) => void this.values.delete(name);
  clear = () => this.values.clear();
}

for (const name of ["localStorage", "sessionStorage"]) {
  Object.defineProperty(window, name, { value: new MemoryStorage() });
}

// pdf.js fetches its character maps and fonts. They are inside the page: see vite.config.ts.
const files = new Map<string, string>();

export function keepFile(address: string, base64: string): string {
  files.set(address, base64);
  return address;
}

window.fetch = async (address) => {
  const base64 = files.get(String(address));
  if (base64 === undefined) throw new TypeError("The trial has no network.");
  return new Response(Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0)));
};
