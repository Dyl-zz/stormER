import type { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: "default" | "accent" | "quiet";
};

export function Button({ tone = "default", className = "", ...props }: ButtonProps) {
  return <button className={`button button-${tone} ${className}`.trim()} {...props} />;
}
