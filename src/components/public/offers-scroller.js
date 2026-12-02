// The offer cards in one row that scrolls sideways (swipe, trackpad or Shift + mouse wheel). Each child is one
// card. The scrollbar is hidden and the cards snap into place.
export function OffersScroller({ children }) {
  return (
    <ul className="-mx-1 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-1 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {children}
    </ul>
  );
}
