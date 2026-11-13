import { useState, useEffect } from "react";
import { X, Check, ChevronDown, GripVertical } from "lucide-react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import MarkerIcon from "./MarkerIcon";
import StatusBadge from "./StatusBadge";
import { useI18n } from "@/lib/i18n";

const STATUS_OPTIONS = [
  { key: "OPTIMAL", color: "bg-emerald-500" },
  { key: "SLIGHTLY_OUTSIDE", color: "bg-amber-500" },
  { key: "NEEDS_ATTENTION", color: "bg-rose-500" },
  { key: "NOT_TESTED", color: "bg-blue-500" }
];

const CATEGORY_OPTIONS = ["All", "Core", "Lipids", "Nutrients", "Other"];
const SORT_OPTIONS = ["priorityHigh", "priorityLow", "nameAsc", "nameDesc", "custom"];
const ALL_STATUSES = STATUS_OPTIONS.map(s => s.key);

export default function FilterMarkers({ open, onClose, onApply, markers, latestByMarker, currentFilters }) {
  const { t } = useI18n();
  const [statuses, setStatuses] = useState(ALL_STATUSES);
  const [categories, setCategories] = useState(["All"]);
  const [sortBy, setSortBy] = useState("priorityHigh");
  const [showMode, setShowMode] = useState("all");
  const [order, setOrder] = useState([]);

  useEffect(() => {
    if (open) {
      setStatuses(currentFilters?.statuses || ALL_STATUSES);
      setCategories(currentFilters?.categories || ["All"]);
      setSortBy(currentFilters?.sortBy || "priorityHigh");
      setShowMode(currentFilters?.showMode || "all");
      setOrder(currentFilters?.order?.length ? currentFilters.order : markers.map(m => m.id));
    }
  }, [open]);

  if (!open) return null;

  const toggleStatus = (key) => {
    setStatuses(prev => prev.includes(key) ? prev.filter(s => s !== key) : [...prev, key]);
  };

  const toggleCategory = (cat) => {
    setCategories(prev => {
      if (cat === "All") return ["All"];
      const withoutAll = prev.filter(c => c !== "All");
      return withoutAll.includes(cat) ? withoutAll.filter(c => c !== cat) : [...withoutAll, cat];
    });
  };

  const reset = () => {
    setStatuses(ALL_STATUSES);
    setCategories(["All"]);
    setSortBy("priorityHigh");
    setShowMode("all");
    setOrder(markers.map(m => m.id));
  };

  const apply = () => {
    onApply({ statuses, categories, sortBy, showMode, order });
    onClose();
  };

  const onDragEnd = (result) => {
    if (!result.destination) return;
    const newOrder = [...order];
    const [moved] = newOrder.splice(result.source.index, 1);
    newOrder.splice(result.destination.index, 0, moved);
    setOrder(newOrder);
    setSortBy("custom");
  };

  const orderedMarkers = order.map(id => markers.find(m => m.id === id)).filter(Boolean);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-[430px] bg-white rounded-t-3xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white px-5 pt-5 pb-3 border-b border-slate-100 z-10">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">{t("filter.title")}</h2>
            <button onClick={onClose} className="p-1 text-slate-400"><X className="w-5 h-5" /></button>
          </div>
          <p className="text-sm text-slate-400 mt-0.5">{t("filter.subtitle")}</p>
        </div>

        <div className="px-5 py-4 space-y-6">
          {/* Status */}
          <section>
            <h3 className="font-bold text-slate-900">{t("filter.status")}</h3>
            <p className="text-sm text-slate-400">{t("filter.statusSub")}</p>
            <div className="grid grid-cols-2 gap-2.5 mt-3">
              {STATUS_OPTIONS.map(s => {
                const selected = statuses.includes(s.key);
                return (
                  <button key={s.key} onClick={() => toggleStatus(s.key)}
                    className={`relative flex items-center gap-2.5 p-3 rounded-xl border-2 transition ${selected ? "border-primary bg-blue-50" : "border-slate-200"}`}>
                    {selected && <Check className="absolute top-2 right-2 w-4 h-4 text-primary" />}
                    <span className={`w-8 h-8 rounded-lg ${s.color} flex items-center justify-center shrink-0`}>
                      <span className="w-3 h-3 bg-white/80 rounded-full" />
                    </span>
                    <span className="text-sm font-medium text-slate-700">{t(`status.${s.key}`)}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Categories */}
          <section>
            <h3 className="font-bold text-slate-900">{t("filter.categories")}</h3>
            <p className="text-sm text-slate-400">{t("filter.categoriesSub")}</p>
            <div className="flex flex-wrap gap-2 mt-3">
              {CATEGORY_OPTIONS.map(cat => {
                const selected = categories.includes(cat);
                const label = cat === "All" ? t("filter.allCategories") : t(`cat.${cat}`);
                return (
                  <button key={cat} onClick={() => toggleCategory(cat)}
                    className={`px-3.5 py-2 rounded-full text-sm font-medium border transition ${selected ? "border-primary bg-blue-50 text-primary" : "border-slate-200 text-slate-500"}`}>
                    {cat === "All" ? label : <span className="text-category-label">{label}</span>}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Sort By */}
          <section>
            <h3 className="font-bold text-slate-900">{t("filter.sortBy")}</h3>
            <p className="text-sm text-slate-400">{t("filter.sortSub")}</p>
            <div className="relative mt-3">
              <select value={sortBy} onChange={e => setSortBy(e.target.value)}
                className="w-full appearance-none px-4 py-3 pr-10 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 bg-white">
                {SORT_OPTIONS.map(s => <option key={s} value={s}>{t(`filter.${s}`)}</option>)}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 pointer-events-none" />
            </div>
          </section>

          {/* Show Markers */}
          <section>
            <h3 className="font-bold text-slate-900">{t("filter.showMarkers")}</h3>
            <p className="text-sm text-slate-400">{t("filter.showSub")}</p>
            <div className="mt-3 space-y-2.5">
              {["all", "selected"].map(mode => (
                <button key={mode} onClick={() => setShowMode(mode)} className="flex items-center gap-3 w-full">
                  <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${showMode === mode ? "border-primary" : "border-slate-300"}`}>
                    {showMode === mode && <span className="w-2.5 h-2.5 rounded-full bg-primary" />}
                  </span>
                  <span className="text-sm font-medium text-slate-700">{t(`filter.${mode === "all" ? "allMarkers" : "mySelected"}`)}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Reorder */}
          <section>
            <h3 className="font-bold text-slate-900">{t("filter.reorder")}</h3>
            <p className="text-sm text-slate-400">{t("filter.reorderSub")}</p>
            <DragDropContext onDragEnd={onDragEnd}>
              <Droppable droppableId="reorder">
                {(provided) => (
                  <div ref={provided.innerRef} {...provided.droppableProps} className="mt-3 space-y-2">
                    {orderedMarkers.map((m, index) => {
                      const status = latestByMarker[m.id]?.status || "NOT_TESTED";
                      return (
                        <Draggable key={m.id} draggableId={m.id} index={index}>
                          {(prov) => (
                            <div ref={prov.innerRef} {...prov.draggableProps} {...prov.dragHandleProps}
                              className="flex items-center gap-3 bg-white border border-slate-100 rounded-xl p-2.5 shadow-sm">
                              <GripVertical className="w-5 h-5 text-slate-300 shrink-0" />
                              <MarkerIcon name={m.name} />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-slate-900 truncate">{m.name}</p>
                              </div>
                              <StatusBadge status={status} />
                            </div>
                          )}
                        </Draggable>
                      );
                    })}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </DragDropContext>
          </section>
        </div>

        <div className="sticky bottom-0 bg-white px-5 py-3 border-t border-slate-100 flex gap-2">
          <button onClick={reset} className="flex-1 py-2.5 rounded-xl border border-slate-200 text-primary font-medium text-sm">{t("filter.reset")}</button>
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-medium text-sm">{t("filter.cancel")}</button>
          <button onClick={apply} className="flex-1 py-2.5 rounded-xl bg-primary text-white font-medium text-sm">{t("filter.apply")}</button>
        </div>
      </div>
    </div>
  );
}