// The ✕ at the right of a pop-up menu or panel, so it can be closed on its own
// without picking anything. Windows (<dialog>) get theirs from DialogCloseButtons.
export function PopoverX({ onClose, className = "" }: { onClose: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClose} aria-label="Cerrar" title="Cerrar" className={`flex h-7 w-7 flex-none items-center justify-center rounded-full text-sm leading-none text-ink-muted transition hover:bg-surface-2 hover:text-ink ${className}`}>
      ✕
    </button>
  );
}
