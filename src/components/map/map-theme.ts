import type { Map as MapLibreMap } from "maplibre-gl";
import type { Theme } from "@/lib/theme";

/**
 * BoldUP's own look for the base map, in both themes. Dark: black land, deeper black water,
 * grey roads, parks with the faintest hint of volt. Light: pale grey land, white roads, soft
 * grey water. Either way the map steps back so that the pins carry the colour. Applied at
 * runtime on top of an OpenMapTiles style (OpenFreeMap "liberty" by default), by source
 * layer, so it survives style updates.
 * Colours here are map paint, read by WebGL: they cannot be CSS variables.
 */
const DARK = {
  land: "#101010",
  residential: "#131313",
  water: "#050505",
  waterLabel: "#6f6f6b",
  park: "#141a0c",
  wood: "#141a0c",
  grass: "#12160d",
  sand: "#161616",
  ice: "#ffffff",
  pitch: "#1a2210",
  school: "#151515",
  hospital: "#151515",
  building: "#1a1a1a",
  buildingEdge: "#232323",
  building3d: "#2c2c2b",
  road: "#2b2b2b",
  roadCasing: "#0a0a0a",
  major: "#404040",
  majorCasing: "#0a0a0a",
  path: "#222222",
  rail: "#262626",
  boundary: "#3a3a3a",
  label: "#d9d9d6",
  labelMinor: "#8a8a85",
  halo: "#000000",
};
type Palette = typeof DARK;

const LIGHT: Palette = {
  land: "#f1f1ee",
  residential: "#edede9",
  water: "#d3d6d4",
  waterLabel: "#73736e",
  park: "#e2ead0",
  wood: "#dde6c9",
  grass: "#e8eddb",
  sand: "#ecebe4",
  ice: "#ffffff",
  pitch: "#d8e4ba",
  school: "#eaeae5",
  hospital: "#eaeae5",
  building: "#e3e3de",
  buildingEdge: "#d6d6d0",
  building3d: "#dcdcd6",
  road: "#ffffff",
  roadCasing: "#dededa",
  major: "#ffffff",
  majorCasing: "#cfcfc9",
  path: "#e0e0db",
  rail: "#d0d0ca",
  boundary: "#bdbdb7",
  label: "#262624",
  labelMinor: "#73736e",
  halo: "#ffffff",
};

/** Paint of what BoldUP draws in the map itself: a coach's area, a town's outline, the chosen place. */
const OVERLAY = {
  dark: { area: "#c2f53f", outline: "#c2f53f", glow: "#c2f53f", mask: "#000000", maskOpacity: 0.62, focus: "#c2f53f", border: "#9a9a96", label: "#f2f2ef", halo: "#000000" },
  light: { area: "#7fae0c", outline: "#5f8700", glow: "#c2f53f", mask: "#ffffff", maskOpacity: 0.68, focus: "#b4ea2c", border: "#6f6f6a", label: "#161615", halo: "#ffffff" },
} as const;
export const mapOverlay = (theme: Theme) => OVERLAY[theme];

type AnyLayer = { id: string; type: string; "source-layer"?: string; paint?: Record<string, unknown> };

/** Repaints every layer of the base map. Can be called again at any time (a change of theme). */
export function applyMapTheme(map: MapLibreMap, theme: Theme) {
  const C = theme === "light" ? LIGHT : DARK;
  const layers = (map.getStyle()?.layers ?? []) as AnyLayer[];
  const paint = (id: string, property: string, value: unknown) => {
    try {
      map.setPaintProperty(id, property, value);
    } catch {
      // a property this layer type does not have: leave the layer as it is
    }
  };
  const hide = (id: string) => {
    try {
      map.setLayoutProperty(id, "visibility", "none");
    } catch {
      // nothing to hide
    }
  };
  const fill = (id: string, color: string, opacity = 1) => {
    paint(id, "fill-pattern", undefined);
    paint(id, "fill-color", color);
    paint(id, "fill-opacity", opacity);
  };

  for (const layer of layers) {
    const { id, type } = layer;
    const source = layer["source-layer"] ?? "";

    if (type === "background") paint(id, "background-color", C.land);
    else if (type === "raster") hide(id);
    else if (type === "fill") {
      if (source === "water") fill(id, C.water);
      else if (source === "park") fill(id, C.park, 0.85);
      else if (source === "landcover") fill(id, /wood|forest/.test(id) ? C.wood : /sand/.test(id) ? C.sand : /ice/.test(id) ? C.ice : C.grass, 0.9);
      else if (source === "landuse")
        fill(id, /pitch|track/.test(id) ? C.pitch : /school/.test(id) ? C.school : /hospital/.test(id) ? C.hospital : /cemetery/.test(id) ? C.grass : C.residential, 0.9);
      else if (source === "building") {
        fill(id, C.building);
        paint(id, "fill-outline-color", C.buildingEdge);
      } else if (source === "aeroway") fill(id, C.residential);
      else if (source === "transportation") hide(id);
    } else if (type === "fill-extrusion") {
      paint(id, "fill-extrusion-color", C.building3d);
      paint(id, "fill-extrusion-opacity", 0.82);
    } else if (type === "line") {
      if (source === "waterway") paint(id, "line-color", C.water);
      else if (source === "park") paint(id, "line-color", C.wood);
      else if (source === "boundary") paint(id, "line-color", C.boundary);
      else if (source === "aeroway") paint(id, "line-color", C.road);
      else if (source === "transportation") {
        const casing = /casing/.test(id);
        const major = /motorway|trunk|primary/.test(id);
        if (/rail|transit/.test(id)) paint(id, "line-color", C.rail);
        else if (/path|pedestrian|track|steps/.test(id) && !casing) paint(id, "line-color", C.path);
        else paint(id, "line-color", casing ? (major ? C.majorCasing : C.roadCasing) : major ? C.major : C.road);
      }
    } else if (type === "symbol") {
      // our own pins are the points of interest: the base map's icons would compete with them
      if ((source === "poi" && !/transit/.test(id)) || source === "aerodrome_label") hide(id);
      else if (source === "transportation" || /shield/.test(id)) hide(id);
      else {
        const water = source === "water_name" || source === "waterway";
        const transit = source === "poi";
        // names in French (the style asks for English ones first)
        map.setLayoutProperty(id, "text-field", ["coalesce", ["get", "name:fr"], ["get", "name"]]);
        // stations keep their name as a quiet landmark, without the coloured pictogram
        if (transit) paint(id, "icon-opacity", 0);
        const minor = transit || source === "transportation_name" || /other|village/.test(id);
        paint(id, "text-color", water ? C.waterLabel : minor ? C.labelMinor : C.label);
        paint(id, "text-halo-color", C.halo);
        paint(id, "text-halo-width", 1.4);
      }
    }
  }
}

/** Names of towns and districts printed by the base map: hidden while BoldUP's own town markers are shown. */
export function showTownLabels(map: MapLibreMap, visible: boolean) {
  for (const layer of (map.getStyle()?.layers ?? []) as AnyLayer[]) {
    if (layer.type !== "symbol" || layer["source-layer"] !== "place") continue;
    try {
      map.setLayoutProperty(layer.id, "visibility", visible ? "visible" : "none");
    } catch {
      // the layer is gone: nothing to show or hide
    }
  }
}

/** Layers holding buildings in relief. */
export const buildingLayers = (map: MapLibreMap): string[] =>
  ((map.getStyle()?.layers ?? []) as AnyLayer[]).filter((layer) => layer.type === "fill-extrusion" && layer["source-layer"] === "building").map((layer) => layer.id);

/** Raises or flattens the buildings (in relief they only exist close up, from zoom 14). */
export function showBuildings(map: MapLibreMap, raised: boolean) {
  for (const layer of (map.getStyle()?.layers ?? []) as AnyLayer[]) {
    if (layer["source-layer"] !== "building") continue;
    if (layer.type === "fill-extrusion") map.setLayoutProperty(layer.id, "visibility", raised ? "visible" : "none");
    // flat footprints take over when nothing is raised
    else if (layer.type === "fill") map.setLayerZoomRange(layer.id, 13, raised ? 14 : 24);
  }
}
