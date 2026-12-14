import { PICTURES, getCategoryPicture } from '../utils/pictures'

/**
 * Renders a crisp, serious photographic or studio-plate picture for any domain concept or scrap category.
 */
export default function DenotationPicture({
  name,
  category,
  iconUrl,
  alt,
  decorative = true,
  className = '',
  style,
}) {
  const asset = category
    ? getCategoryPicture(category, iconUrl)
    : PICTURES[name] || PICTURES.mixed

  return (
    <img
      src={asset.src}
      alt={decorative ? '' : (alt ?? asset.alt)}
      aria-hidden={decorative ? 'true' : undefined}
      loading="lazy"
      decoding="async"
      className={`denotation-pic${className ? ` ${className}` : ''}`}
      style={style}
    />
  )
}
