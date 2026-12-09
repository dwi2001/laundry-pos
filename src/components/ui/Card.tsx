import type { HTMLAttributes } from 'react'
import { cardClass, type CardPadding as Padding } from './styles'

interface Props extends HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'li' | 'article'
  padding?: Padding
}

export function Card({ as: Tag = 'div', padding, className, ...rest }: Props) {
  return <Tag className={cardClass(padding, className)} {...rest} />
}
