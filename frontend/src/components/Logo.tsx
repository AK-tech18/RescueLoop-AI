import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  size?: number;
  showText?: boolean;
}

export function RescueLoopLogo({ className, size = 34, showText = true }: LogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="RescueLoop AI Logo"
        className="shrink-0"
      >
        {/* Outer circular rescue loop */}
        <path
          d="M20 4.5C11.4396 4.5 4.5 11.4396 4.5 20C4.5 24.48 6.4 28.51 9.44 31.34"
          stroke="#10B981"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M20 35.5C28.5604 35.5 35.5 28.5604 35.5 20C35.5 15.52 33.6 11.49 30.56 8.66"
          stroke="#B9F568"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        {/* Loop directional arrowheads */}
        <path
          d="M28.2 7.2L31.4 8.5L30.2 11.7"
          stroke="#B9F568"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M11.8 32.8L8.6 31.5L9.8 28.3"
          stroke="#10B981"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Central leaf */}
        <path
          d="M20 11.5C25.2 11.5 28.5 15.4 28.5 20.5C28.5 25.3 24.7 28.5 20 28.5C15.3 28.5 11.5 25.3 11.5 20.5C11.5 15.4 14.8 11.5 20 11.5Z"
          fill="#10B981"
          fillOpacity="0.16"
          stroke="#B9F568"
          strokeWidth="1.6"
        />
        <path
          d="M20 27.5V15.5M20 21.5L24 18M20 23.8L16.2 20.5"
          stroke="#B9F568"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {showText && (
        <div className="leading-tight">
          <span className="font-display text-base font-bold tracking-tight text-[var(--text-primary)]">
            RescueLoop <span className="text-[#B9F568]">AI</span>
          </span>
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Emerald Intelligence
          </p>
        </div>
      )}
    </div>
  );
}
