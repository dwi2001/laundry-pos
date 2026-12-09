import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react'
import { Link, type LinkProps } from 'react-router'
import { waLink } from '../../lib/format'
import { buttonClass, type ButtonStyle as Style } from './styles'

export function Button({ variant, size, className, type = 'button', ...rest }: Style & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={buttonClass({ variant, size, className })} {...rest} />
}

/** Link internal (react-router) yang tampil seperti tombol. */
export function ButtonLink({ variant, size, className, ...rest }: Style & LinkProps) {
  return <Link className={buttonClass({ variant, size, className })} {...rest} />
}

/** Tombol hijau yang membuka chat WhatsApp (wa.me) di tab baru. */
export function WhatsAppButton({
  phone,
  text,
  size,
  className,
  ...rest
}: { phone: string; text?: string } & Omit<Style, 'variant'> & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a
      href={waLink(phone, text)}
      target="_blank"
      rel="noreferrer"
      className={buttonClass({ variant: 'success', size, className })}
      {...rest}
    />
  )
}
