// Bundles the libraries of /anywhere/ into public/anywhere/vendor/, so the page itself needs no build step.
// Usage: npm i --no-save three@0.188 maplibre-gl pmtiles @mapbox/vector-tile pbf earcut esbuild && node scripts/anywhere-vendor.mjs
import { copyFileSync } from "node:fs";
import { build } from "esbuild";

const out = "public/anywhere/vendor";
const bundle = (name, contents) => build({
  stdin: { contents, resolveDir: "." }, outfile: `${out}/${name}`, bundle: true, minify: true, format: "esm", target: "es2022", legalComments: "eof",
});
await bundle("three.js", `
  export { ACESFilmicToneMapping, AgXToneMapping, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, DataTexture, DepthTexture, DynamicDrawUsage, FloatType, HalfFloatType, NearestFilter, NoBlending, OrthographicCamera, CapsuleGeometry, PlaneGeometry, RedFormat, UnsignedByteType, WebGLRenderTarget, DirectionalLight, DoubleSide, Fog, FogExp2, Group,
    IcosahedronGeometry, CylinderGeometry, ConeGeometry, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshDepthMaterial,
    MeshStandardMaterial, NoColorSpace, PCFShadowMap, PCFSoftShadowMap, PMREMGenerator, PerspectiveCamera, PointLight, RGBADepthPacking, Scene, ShaderMaterial, ShadowMaterial, SphereGeometry, Spherical, SRGBColorSpace,
    Texture, Vector2, Vector3, Vector4, WebGLRenderer } from "three";
  export { MapControls } from "three/addons/controls/MapControls.js";
  export { mergeGeometries, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";`);
await bundle("geo.js", `
  export { PMTiles } from "pmtiles";
  export { VectorTile, classifyRings } from "@mapbox/vector-tile";
  export { PbfReader } from "pbf";
  export { default as earcut } from "earcut";`);
for (const file of ["maplibre-gl.css", "maplibre-gl.mjs", "maplibre-gl-worker.mjs"]) copyFileSync(`node_modules/maplibre-gl/dist/${file}`, `${out}/${file}`);
