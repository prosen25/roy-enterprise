/** Feature flags (PLAN §2.2). Read from environment variables; phases not built stay off. */
const on = (v: string | undefined) => v === "true" || v === "1";

export const features = {
  get cart() {
    return on(process.env.FEATURE_CART);
  },
  get packBuilder() {
    return on(process.env.FEATURE_PACK_BUILDER);
  },
  get b2b() {
    return on(process.env.FEATURE_B2B);
  },
  get quotes() {
    return on(process.env.FEATURE_QUOTES);
  },
};
