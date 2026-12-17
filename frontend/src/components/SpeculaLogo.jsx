export default function SpeculaLogo({ size = 28, arcColor = "#ffffff" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Specula Logo"
    >
      <circle cx="50" cy="50" r="10" fill="#ff0000" />
      <path d="M 50 29 A 21 21 0 0 1 70.7 46.4" stroke={arcColor} strokeWidth="6.5" strokeLinecap="butt" />
      <path d="M 50 71 A 21 21 0 0 1 29.3 53.6" stroke={arcColor} strokeWidth="6.5" strokeLinecap="butt" />
      <path d="M 34 46.4 L 18.2 46.4 A 32 32 0 0 1 81.8 46.4" stroke={arcColor} strokeWidth="6.5" strokeLinecap="butt" strokeLinejoin="miter" />
      <path d="M 66 53.6 L 81.8 53.6 A 32 32 0 0 1 18.2 53.6" stroke={arcColor} strokeWidth="6.5" strokeLinecap="butt" strokeLinejoin="miter" />
      <path d="M 50 7 A 43 43 0 0 1 92.85 46.4" stroke={arcColor} strokeWidth="6.5" strokeLinecap="butt" />
      <path d="M 50 93 A 43 43 0 0 1 7.15 53.6" stroke={arcColor} strokeWidth="6.5" strokeLinecap="butt" />
    </svg>
  );
}
