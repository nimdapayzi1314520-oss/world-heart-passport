// The hosted development playtest has no inspector or ?demo routes.
// Never opt a production, review or formal-gated artifact into this path.
export const hostedPlaytest = () =>
  import.meta.env.VITE_WHP_PLAYTEST === "1" &&
  import.meta.env.VITE_ASSET_MODE === "development" &&
  !import.meta.env.VITE_DAY1_DEV_ARTIFACT;

export const dayOnePreview = () => hostedPlaytest() ||
  (import.meta.env.DEV && import.meta.env.VITE_LOCAL_DAY1 === "1" &&
    import.meta.env.VITE_ASSET_MODE !== "production" &&
    import.meta.env.VITE_ASSET_MODE !== "review" &&
    !import.meta.env.VITE_DAY1_DEV_ARTIFACT);
