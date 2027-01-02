// Makes any picture small, in a browser of its own that is always ready.
import puppeteer from "puppeteer-core";
let page;
const open = async () => { const browser = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: "new" }); return browser.newPage(); };
export async function shrink(data, mime, most = 900) {
  const text = await (await (page ??= open())).evaluate(async (text, mime, most) => {
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], { type: mime })), k = Math.min(1, most / Math.max(bitmap.width, bitmap.height)), canvas = new OffscreenCanvas(Math.round(bitmap.width * k), Math.round(bitmap.height * k));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/jpeg", quality: 0.82 })).arrayBuffer()); let out = ""; for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(out);
  }, data.toString("base64"), mime, most);
  return Buffer.from(text, "base64");
}
/** The letters that a text uses, as little pictures of 24 rows: { A: { w, rows: ["0110…"] } }. */
const cut = new Map();
export async function glyphs(text) {
  const wanted = [...new Set([...text, ..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:;!?-+/%&()#@'"])].filter((letter) => letter >= " " && !cut.has(letter)).slice(0, 600);
  if (wanted.length) { const found = await (await (page ??= open())).evaluate((letters) => { const canvas = new OffscreenCanvas(60, 24), g = canvas.getContext("2d", { willReadFrequently: true }); g.textBaseline = "alphabetic"; return letters.map((letter) => { g.font = "bold 21px Helvetica, Arial, 'Apple SD Gothic Neo', 'Noto Sans', sans-serif"; const w = Math.min(48, Math.max(3, Math.ceil(g.measureText(letter).width) + 1)); g.clearRect(0, 0, 60, 24); g.fillStyle = "#fff"; g.fillText(letter, 0.5, 19); const { data } = g.getImageData(0, 0, w, 24); return [letter, { w, rows: Array.from({ length: 24 }, (_, j) => Array.from({ length: w }, (_, i) => (data[(j * w + i) * 4 + 3] > 110 ? "1" : "0")).join("")) }]; }); }, wanted); for (const [letter, picture] of found) cut.set(letter, picture); }
  return Object.fromEntries([...new Set([...text, ..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:;!?-+/%&()#@'"])].filter((letter) => cut.has(letter)).map((letter) => [letter, cut.get(letter)]));
}
export const warmUp = () => (page ??= open());
