// Bundle browser libraries for the mobile WebView; no runtime script CDN is needed.
const fs = require('node:fs');
const path = require('node:path');
const root = path.dirname(require.resolve('../package.json'));
const read = name => fs.readFileSync(path.join(root, 'node_modules', name), 'utf8');
const js = name => read(name).split('//# sourceMappingURL=')[0];
const out = path.join(root, 'src/assets/map');
fs.mkdirSync(out, {recursive:true});
fs.writeFileSync(path.join(out,'modern-map.json'), JSON.stringify({css:read('maplibre-gl/dist/maplibre-gl.css'),js:js('maplibre-gl/dist/maplibre-gl.js'),adapter:js('@maplibre/maplibre-gl-leaflet/leaflet-maplibre-gl.js')}));
fs.writeFileSync(path.join(out,'MAPLIBRE-LICENSE.txt'),read('maplibre-gl/LICENSE.txt'));
fs.writeFileSync(path.join(out,'MAPLIBRE-LEAFLET-LICENSE.txt'),read('@maplibre/maplibre-gl-leaflet/LICENSE'));
