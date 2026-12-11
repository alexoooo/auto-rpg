import { bodyRecord } from "../../../../framework/records.ts";
import { balanceCalibration } from "../../../../locomotion/shared/balance/calibration.ts";
import type { DataLoader, DataLoaders } from "../../../../../core/data/store.ts";
import { dataAsset } from "../../../../../core/data/asset.ts";

/**
 * A staged per-body record loader: a body's identity is its row (`bodyRecord`) with the balance
 * calibration its record was measured under (`balanceCalibration`), where its body has one.
 */
function stagedRecords(load: () => Promise<unknown>): DataLoader {
  return Object.assign(load, {
    identity(data: unknown, body: string) {
      const record = bodyRecord(data, body);
      const calibration = balanceCalibration(body);
      return calibration === undefined ? record : { record, calibration };
    },
  });
}

/** The staged rise's per-body records. */
export const STAGED_DATA = {
  "step-up": stagedRecords(() => dataAsset(new URL("../../../../../../assets/skills/recovery/staged/step-up.json", import.meta.url))),
  "sit-back": stagedRecords(() => dataAsset(new URL("../../../../../../assets/skills/recovery/staged/sit-back.json", import.meta.url))),
} satisfies DataLoaders;
