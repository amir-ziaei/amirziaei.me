/**
 * Marks a Draft so it is never mistaken for a Published Article. Only the
 * dev server has Drafts to mark; production builds leave them out.
 */
export function DraftBadge() {
  return (
    <span className="ml-2 rounded border border-current px-1 align-middle text-xs uppercase">
      Draft
    </span>
  )
}
