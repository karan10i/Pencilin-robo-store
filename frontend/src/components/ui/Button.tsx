import type { AnchorHTMLAttributes, ButtonHTMLAttributes, Ref } from "react";
import { Link, type LinkProps } from "react-router";
import { Icon, type IconName } from "./Icon";
import { classes, type Size, type Tone } from "./props";
import "./Button.css";

interface Look {
  tone?: Tone;
  /** solid: with an edge. quiet: only its text or icon until you point at it. link: looks like a link. */
  variant?: "solid" | "quiet" | "link";
  size?: Size;
  /** As wide as its parent. */
  wide?: boolean;
  /** Shown before the text. */
  icon?: IconName;
}

interface RealButton extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** What it says while its work is running. It can't be pressed then. */
  busy?: string | false;
  ref?: Ref<HTMLButtonElement>;
}
type PageLink = LinkProps & { busy?: undefined };
type PlainLink = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; busy?: undefined };

/** A button. With `to` it is a link to a page of this app, with `href` any other link. */
export function Button({
  tone = "plain",
  variant = "solid",
  size = "m",
  wide,
  icon,
  busy,
  className,
  children,
  ...rest
}: Look & (RealButton | PageLink | PlainLink)) {
  const look = classes("button", variant, `tone-${tone}`, `size-${size}`, wide && "wide", className);
  const content = (
    <>
      {icon && <Icon name={icon} />}
      {busy || children}
    </>
  );
  if ("to" in rest) return <Link {...rest} className={look} children={content} />;
  if ("href" in rest) return <a {...rest} className={look} children={content} />;
  return <button type="button" {...rest} disabled={rest.disabled || Boolean(busy)} className={look} children={content} />;
}
