import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

export default function ModuleTabs({
  groups = [],
  activeItem,
  onChange,
}) {
  const [openGroup, setOpenGroup] = useState(null);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpenGroup(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const getActiveGroup = () => {
    return groups.find((group) =>
      group.items?.some((item) => item.id === activeItem)
    );
  };

  const activeGroup = getActiveGroup();

  const handleGroupClick = (groupId) => {
    setOpenGroup((current) =>
      current === groupId ? null : groupId
    );
  };

  const handleItemClick = (item) => {
    onChange?.(item.id);
    setOpenGroup(null);
  };

  return (
    <div
      ref={containerRef}
      className="relative z-30 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm"
    >
      <div className="flex flex-wrap items-center gap-2">
        {groups.map((group) => {
          const isOpen = openGroup === group.id;
          const isActive =
            activeGroup?.id === group.id;

          return (
            <div
              key={group.id}
              className="relative"
            >
              <button
                type="button"
                onClick={() =>
                  handleGroupClick(group.id)
                }
                className={[
                  "inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2",
                  "text-sm font-medium transition-colors",
                  "focus:outline-none focus:ring-2 focus:ring-cyan-500/30",
                  isActive
                    ? "bg-cyan-50 text-cyan-700"
                    : "bg-transparent text-slate-700 hover:bg-slate-100",
                ].join(" ")}
              >
                <span>{group.label}</span>

                {isOpen ? (
                  <ChevronUp size={16} />
                ) : (
                  <ChevronDown size={16} />
                )}
              </button>

              {isOpen && (
                <div className="absolute left-0 top-full z-50 mt-2 min-w-[280px] overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                  {group.items?.map((item) => {
                    const selected =
                      item.id === activeItem;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          handleItemClick(item)
                        }
                        className={[
                          "flex w-full flex-col items-start rounded-xl px-4 py-3 text-left",
                          "transition-colors",
                          selected
                            ? "bg-cyan-50 text-cyan-800"
                            : "text-slate-700 hover:bg-slate-50",
                        ].join(" ")}
                      >
                        <span className="text-sm font-semibold">
                          {item.label}
                        </span>

                        {item.description && (
                          <span
                            className={[
                              "mt-1 text-xs",
                              selected
                                ? "text-cyan-600"
                                : "text-slate-500",
                            ].join(" ")}
                          >
                            {item.description}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}