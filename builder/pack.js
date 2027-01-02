// A model as text for the way to a page: numbers, packed.
const b64 = (array) => Buffer.from(array.buffer, array.byteOffset, array.byteLength).toString("base64");
export const pack = ({ positions, normals, uvs, looks, index, trees }) => ({ p: b64(positions), n: b64(Int8Array.from(normals, (value) => value * 127)), u: b64(uvs), l: b64(Uint8Array.from(looks)), i: b64(index), ...(trees?.length && { t: b64(trees) }) });
