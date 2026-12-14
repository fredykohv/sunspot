import { writeFile } from 'node:fs/promises';

// RD New metres. Store a north-up canvas coordinate system relative to Nieuwmarkt.
const east = 121868;
const north = 487285;
const width = 600;
const height = 460;
const buffer = 100;
const bounds = (pad) => [
  east - width / 2 - pad, north - height / 2 - pad,
  east + width / 2 + pad, north + height / 2 + pad,
].join(',');
const round = (n) => Math.round(n * 100) / 100;
const point = ([x, y]) => [round(x - east), round(north - y)];

function rings({ type, coordinates }) {
  if (type !== 'Polygon') throw new Error(`Unexpected geometry: ${type}`);
  return coordinates.map((ring) => ring.slice(0, -1).map(point));
}

async function load(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(90000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const page = await response.json();
  if (!page.features?.length) throw new Error(`No data for ${url}`);
  return page;
}

const query = new URLSearchParams({
  service: 'WFS', version: '2.0.0', request: 'GetFeature', typeNames: 'BAG3D:lod13',
  bbox: bounds(buffer), outputFormat: 'application/json',
  propertyName: 'geom,b3_h_70p,b3_h_maaiveld,identificatie',
});
const roofs = await load(`https://data.3dbag.nl/api/BAG3D/wfs?${query}`);
if (Number(roofs.numberMatched) !== roofs.features.length) throw new Error('Incomplete 3DBAG response');
const buildings = new Set();
const blocks = [];
for (const { properties: p, geometry } of roofs.features) {
  if (!Number.isFinite(p.b3_h_70p) || !Number.isFinite(p.b3_h_maaiveld)) continue;
  const h = round(p.b3_h_70p - p.b3_h_maaiveld);
  if (h <= 0) continue;
  buildings.add(p.identificatie);
  blocks.push({ h, rings: rings(geometry) });
}
if (!blocks.length) throw new Error('No usable heights');

async function topography(layer) {
  const crs = 'http://www.opengis.net/def/crs/EPSG/0/28992';
  const params = new URLSearchParams({ bbox: bounds(0), 'bbox-crs': crs, crs, limit: 1000, f: 'json' });
  let url = `https://api.pdok.nl/kadaster/bgt/ogc/v1/collections/${layer}/items?${params}`;
  const features = [];
  while (url) {
    const page = await load(url);
    for (const { geometry, properties: p } of page.features) {
      if (p.eind_registratie || p.termination_date || p.relatieve_hoogteligging < 0) continue;
      if (layer === 'wegdeel' && !['rijbaan lokale weg', 'fietspad', 'parkeervlak'].includes(p.functie)) continue;
      if (layer === 'vegetatieobject_punt') {
        if (p.plus_type === 'boom') features.push(point(geometry.coordinates));
      } else {
        features.push(rings(geometry));
      }
    }
    url = page.links.find((link) => link.rel === 'next')?.href;
  }
  if (!features.length) throw new Error(`No usable ${layer} features`);
  return features;
}

const data = {
  source: 'Adapted from © 3DBAG by tudelft3d and 3DGI (https://docs.3dbag.nl/en/copyright) and Kadaster BGT (https://api.pdok.nl/kadaster/bgt/ogc/v1), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)',
  width, height, buffer, buildings: buildings.size, omitted: roofs.features.length - blocks.length,
  blocks, water: await topography('waterdeel'), roads: await topography('wegdeel'),
  trees: await topography('vegetatieobject_punt'),
};
console.log(`${data.buildings} buildings, ${blocks.length} roof sections, ${data.omitted} omitted,
${data.water.length} water polygons, ${data.roads.length} roads, ${data.trees.length} trees`);
await writeFile(new URL('../public/nieuwmarkt.json', import.meta.url), JSON.stringify(data) + '\n');
