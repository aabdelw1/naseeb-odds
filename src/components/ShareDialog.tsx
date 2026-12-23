import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { formatCount } from '../lib/format'
import type { CardSearch } from '../lib/shareCard'

interface Props {
  search: CardSearch
  /** Called once the picture has actually gone somewhere. */
  onShared: (method: 'image share sheet' | 'image download') => void
  onShareLink: () => void
  linkCopied: boolean
  onClose: () => void
}

/**
 * The result as a picture, shown before it is sent. The preview is also what makes sharing
 * work: browsers only open the share sheet straight after a tap, so the picture has to be
 * finished before the button for it is pressed.
 */
export function ShareDialog({ search, onShared, onShareLink, linkCopied, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [card, setCard] = useState<{ file: File; url: string } | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [])

  useEffect(() => {
    let gone = false
    let url: string | undefined
    // Nobody pays for the drawing code until they press share.
    import('../lib/shareCard')
      .then(({ renderShareCard }) => renderShareCard(search))
      .then((blob) => {
        if (gone) return
        url = URL.createObjectURL(blob)
        setCard({ file: new File([blob], 'naseeb-odds.png', { type: 'image/png' }), url })
      })
      .catch(() => {
        if (!gone) setFailed(true)
      })
    return () => {
      gone = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [search])

  const canShareImage = card !== null && canShareFile(card.file)

  const download = () => {
    if (!card) return
    const link = document.createElement('a')
    link.href = card.url
    link.download = card.file.name
    link.click()
    onShared('image download')
  }

  const shareImage = async () => {
    if (!card) return
    try {
      // The picture alone: with text or a link beside it, story apps drop out of the sheet.
      await navigator.share({ files: [card.file] })
      onShared('image share sheet')
    } catch (error) {
      // Closing the share sheet isn't a failure; anything else falls back to saving it.
      if (error instanceof DOMException && error.name === 'AbortError') return
      download()
    }
  }

  // In the body rather than beside the button, because the phone count bar hides itself.
  return createPortal(
    <dialog
      className="ask share-dialog"
      ref={dialog}
      aria-labelledby="share-title"
      onClose={onClose}
      // A click that lands on the dialog itself is a click on the backdrop around the card.
      onClick={(event) => {
        if (event.target === dialog.current) onClose()
      }}
    >
      <h2 id="share-title">Share my odds</h2>
      <div className="share-preview">
        {card ? (
          <img src={card.url} alt={`A card showing ${formatCount(search.count)} matches, your filters and the crowd`} />
        ) : (
          <p role="status">
            {failed ? "The image couldn't be made here, but the link still works." : 'Drawing your card…'}
          </p>
        )}
      </div>
      <div className="ask-options">
        {!failed && (
          <button
            type="button"
            className="share-button share-dialog-main"
            disabled={!card}
            onClick={canShareImage ? shareImage : download}
          >
            {canShareImage ? 'Share image' : 'Download image'}
          </button>
        )}
        <div className="share-dialog-more">
          {canShareImage && (
            <button type="button" className="ask-option" onClick={download}>
              Save image
            </button>
          )}
          <button type="button" className="ask-option" onClick={onShareLink}>
            {linkCopied ? 'Link copied!' : typeof navigator.share === 'function' ? 'Share link' : 'Copy link'}
          </button>
        </div>
      </div>
      <button type="button" className="ask-close" aria-label="Close" onClick={onClose}>
        ✕
      </button>
    </dialog>,
    document.body,
  )
}

/** Plenty of browsers can share a link and not a file, so ask about this very file. */
function canShareFile(file: File): boolean {
  return typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })
}
