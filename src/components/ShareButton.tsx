import { useEffect, useRef, useState } from 'react'
import { track } from '../lib/analytics'
import type { CardSearch } from '../lib/shareCard'
import { ShareDialog } from './ShareDialog'

interface Props {
  /** Message sent along with the link to the current search. */
  text: string
  /** Where the button sits, for usage stats. The count bar's is icon-only. */
  placement: 'results' | 'count bar' | 'rarity'
  /** The first time this changes, the button glows to draw the eye. */
  nudgeKey?: unknown
  /** The search to draw as a picture. Without it the button shares the link straight away. */
  card?: CardSearch
}

/**
 * Shares the current search: as a picture or a link where there is a card to draw, otherwise
 * just the link, through the native share sheet on phones and by copying it elsewhere.
 */
export function ShareButton({ text, placement, nudgeKey, card }: Props) {
  const [copied, setCopied] = useState(false)
  const [nudging, setNudging] = useState(false)
  // The search as it stood when the button was pressed; null while the dialog is shut.
  const [sharing, setSharing] = useState<CardSearch | null>(null)
  const initialKey = useRef(nudgeKey)

  // Glow once, the first time the search changes, so people notice they can share their result.
  useEffect(() => {
    if (nudgeKey !== initialKey.current) setNudging(true)
  }, [nudgeKey])

  const shareLink = async () => {
    const url = window.location.href
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Naseeb Odds', text, url })
        track('share', { method: 'share sheet', placement })
        return
      } catch (error) {
        // Closing the share sheet isn't a failure; anything else falls back to copying.
        if (error instanceof DOMException && error.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`)
      track('share', { method: 'copied link', placement })
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard access denied; the link is still in the address bar.
    }
  }

  const compact = placement === 'count bar'
  const label = copied ? 'Link copied!' : 'Share my odds'
  const className = ['share-button', compact && 'share-button--compact', nudging && 'share-button--nudge']
    .filter(Boolean)
    .join(' ')

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={card ? () => setSharing(card) : shareLink}
        aria-label={compact ? label : undefined}
      >
        {copied ? <CheckIcon /> : <ShareIcon />}
        {!compact && <span>{label}</span>}
      </button>
      {sharing && (
        <ShareDialog
          search={sharing}
          onShared={(method) => track('share', { method, placement })}
          onShareLink={shareLink}
          linkCopied={copied}
          onClose={() => setSharing(null)}
        />
      )}
    </>
  )
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12" />
      <path d="M7 8l5-5 5 5" />
      <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}
