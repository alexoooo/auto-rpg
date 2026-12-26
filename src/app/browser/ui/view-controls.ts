import {
  CAMERA_MODES, PROJECTIONS, VIEW_MODES, type CameraMode, type Projection, type ViewMode, type ViewSettings,
} from "../../../game/appearance/view.ts";
import { choice, entries, when, type Control, type Named } from "./controls.ts";

const VIEWS: Named<ViewMode> = {
  world: { name: "World" },
  tactical: { name: "Tactical" },
};
const CAMERAS: Named<CameraMode> = {
  free: { name: "Free" },
  isometric: { name: "Isometric" },
  chase: { name: "Chase" },
  side: { name: "Side" },
};
const DRAWN: Named<Projection> = { orthographic: { name: "Orthographic" }, perspective: { name: "Perspective" } };

/**
 * A view panel reads settings and requests edits; its screen owns their application and persistence.
 * Each screen uses the same choices and presentation; `cameras` are those a screen offers, every one unless it says.
 */
export function viewControls(read: () => ViewSettings, change: (patch: Partial<ViewSettings>) => void,
  cameras: readonly CameraMode[] = CAMERA_MODES): readonly Control[] {
  return [
    choice("View", entries(VIEW_MODES, VIEWS), () => read().view, view => change({ view })),
    ...cameraChoices(read, change, cameras),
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
