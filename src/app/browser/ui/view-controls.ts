import {
  CAMERA_MODES, PROJECTIONS, VIEW_MODES, type CameraMode, type Projection, type ViewMode, type ViewSettings,
} from "../../../game/appearance/view.ts";
import { graphics, QUALITIES, type Quality } from "../render/graphics.ts";
import { choice, entries, when, type Control, type Named } from "./controls.ts";

const VIEWS: Named<ViewMode> = {
  world: { name: "World", title: "The fighters in their clothes and armour" },
  tactical: { name: "Tactical", title: "The bodies as they are simulated" },
};
const CAMERAS: Named<CameraMode> = {
  free: { name: "Free", title: "Turned by a drag" },
  isometric: { name: "Isometric", title: "From above, at a fixed angle" },
  chase: { name: "Chase", title: "From behind the fighter" },
  side: { name: "Side", title: "Level with the fighters, from the side" },
};
const DRAWN: Named<Projection> = {
  orthographic: { name: "Orthographic", title: "Far things as large as near ones" },
  perspective: { name: "Perspective", title: "Far things smaller" },
};
const DRAWN_AT: Named<Quality> = {
  full: { name: "Full", title: "Every pixel of the screen, however slowly" },
  high: { name: "High", title: "At most 1920 × 1080, and less where frames come slowly" },
  reduced: { name: "Reduced", title: "At most 1280 × 720, with coarser shadows" },
};

/** The game's one graphics setting: every screen shows it, and what is chosen on one holds on all. */
export const qualityChoice = (): Control =>
  choice("Quality", entries(QUALITIES, DRAWN_AT), () => graphics.quality, quality => graphics.choose(quality));

/**
 * A view panel reads settings and requests edits; its screen owns their application and persistence.
 * Each screen uses the same choices and presentation; `cameras` are those a screen offers, every one unless it says.
 */
export function viewControls(read: () => ViewSettings, change: (patch: Partial<ViewSettings>) => void,
  cameras: readonly CameraMode[] = CAMERA_MODES): readonly Control[] {
  return [
    choice("View", entries(VIEW_MODES, VIEWS), () => read().view, view => change({ view })),
    ...cameraChoices(read, change, cameras),
    qualityChoice(),
  ];
}

/** The camera's part of a view panel, for a screen that draws its bodies one way. */
export function cameraChoices(read: () => ViewSettings, change: (patch: Partial<ViewSettings>) => void,
  cameras: readonly CameraMode[]): readonly Control[] {
  return [
    choice("Camera", entries(cameras, CAMERAS), () => read().camera, camera => change({ camera })),
    when(() => read().camera === "isometric",
      choice("Projection", entries(PROJECTIONS, DRAWN), () => read().projection, projection => change({ projection }))),
  ];
}
