import { IMAGES, type ImageName } from '../images'

interface PhotoProps {
  name: ImageName
  sizes: string
  /** Vide quand un texte voisin décrit déjà la photo. */
  alt?: string
  priority?: boolean
  className?: string
}

export function Photo({ name, sizes, alt, priority = false, className }: PhotoProps) {
  const image = IMAGES[name]

  return (
    <img
      className={className}
      src={`/images/${name}.webp`}
      srcSet={`/images/${name}-800.webp 800w, /images/${name}.webp ${image.width}w`}
      sizes={sizes}
      width={image.width}
      height={image.height}
      alt={alt ?? image.alt}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
    />
  )
}
