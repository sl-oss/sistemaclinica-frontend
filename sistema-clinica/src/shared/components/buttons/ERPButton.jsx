export default function ERPButton({
  children,
  variant = "primary",
  className = "",
  ...props
}) {
  const variants = {
    primary: "bg-slate-950 text-white hover:bg-slate-800",
    cyan: "bg-cyan-500 text-white hover:bg-cyan-600",
    soft: "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
    danger: "bg-rose-500 text-white hover:bg-rose-600",
  };

  return (
    <button
      {...props}
      className={`rounded-2xl px-5 py-3 text-sm font-black shadow-sm transition ${
        variants[variant] || variants.primary
      } ${className}`}
    >
      {children}
    </button>
  );
}
