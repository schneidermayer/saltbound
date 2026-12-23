# Inn Valley Map Data & Credits

Playable area: 2,310 × 1,030 m (local origin at Oberer Stadtplatz, Hall in Tirol: 11.5075° E, 47.28175° N; +X east, +Z south).

- **`public/data/hall.json`** — Street plan & building footprints © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) ([ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)).
- **`public/data/heights.json`** — Eave/ridge heights from [© BEV](https://data.bev.gv.at/) ALS 1 m DSM/DTM ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).
- **`public/data/alps.bin`** — 641 × 641 elevation grid (55 m spacing) from [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (DGM Österreich CC BY 3.0 AT & EU-DEM).

Run `node --test src/valley/world.test.js` to verify walkability, bridges, shrine seals, and arena clearance.
