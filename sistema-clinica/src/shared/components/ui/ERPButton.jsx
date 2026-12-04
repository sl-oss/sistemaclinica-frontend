const variants = {
  primary: "bg-cyan-400 text-slate-950 hover:bg-cyan-300 shadow-lg shadow-cyan-500/20",
  secondary: "border border-white/10 bg-white/5 text-white hover:bg-white/10",
  danger: "bg-rose-500 text-white hover:bg-rose-400 shadow-lg shadow-rose-500/20",
  success: "bg-emerald-400 text-slate-950 hover:bg-emerald-300 shadow-lg shadow-emerald-500/20",
  ghost: "text-slate-300 hover:bg-white/10 hover:text-white",
};

export default function ERPButton({ children, variant = "primary", className = "", ...props }) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
