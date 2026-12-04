/** **What a profile is found by** (`Measured`), a key: its body's model, its skill as the body holds it, and its limb. */
export const profileKey = ({ body, skill, limb }) => `${body} ${skill} [${limb ?? ""}]`;
