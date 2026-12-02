// The Storefront icon for the menus: a shop with a scalloped awning and a door, filled like the other menu icons.
// The menus pass `weight` for their Phosphor icons; this one is always filled, so it takes that prop and ignores it.
export function StoreIcon({ weight, ...props }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M5 3h14l3 6.5v.5a3.33 3.33 0 0 1-6.67 0 3.33 3.33 0 0 1-6.66 0A3.33 3.33 0 0 1 2 10v-.5z" />
      <path d="M4 14.4h16V20a1 1 0 0 1-1 1h-5.2v-5.2h-3.6V21H5a1 1 0 0 1-1-1z" />
    </svg>
  );
}
